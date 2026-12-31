import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import type { Request, Response } from "express";
import { env } from "../../../config/env";
import { isDatabaseConnected } from "../../../config/database";
import { addNotification } from "../notifications/notification.service";
import {
  createBranch,
  createCustomer,
  createDealer,
  createEmployee,
  createOrder,
  createProduct,
  createPurchase,
  createQuotation,
  deleteProduct,
  getDashboardOverview,
  listBranches,
  listCustomers,
  listDealers,
  listEmployees,
  listOrders,
  listProducts,
  listPurchases,
  listQuotations,
  recordCustomerPayment,
  recordDealerPayment,
  recordOrderPayment,
  updateOrderStatus,
  updateProduct,
  updateProductImage,
  updateProductStock,
} from "./core.service";

export async function healthCheck(_req: Request, res: Response) {
  res.json({
    ok: true,
    service: "autolab-backend",
    database: isDatabaseConnected() ? "connected" : "memory-fallback",
    timestamp: new Date().toISOString(),
  });
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function adminLoginHandler(req: Request, res: Response) {
  const email = String(req.body?.email ?? "")
    .trim()
    .toLowerCase();
  const password = String(req.body?.password ?? "");

  if (!env.admin.password) {
    res.status(500).json({
      ok: false,
      message: "ADMIN_PASSWORD is not configured in .env",
    });
    return;
  }

  const emailMatches = safeEqual(email, env.admin.email);
  const passwordMatches = safeEqual(password, env.admin.password);

  if (!emailMatches || !passwordMatches) {
    res.status(401).json({
      ok: false,
      message: "Invalid admin email or password",
    });
    return;
  }

  const adminUser = {
    id: "super-admin",
    name: env.admin.name,
    email: env.admin.email,
    role: "Super Admin",
  };

  const token = jwt.sign(adminUser, env.jwtSecret, { expiresIn: "7d" });

  res.json({
    ok: true,
    data: {
      token,
      user: adminUser,
    },
  });
}

export async function adminMeHandler(req: Request, res: Response) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!token) {
    res.status(401).json({ ok: false, message: "Missing bearer token" });
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    res.json({ ok: true, data: decoded });
  } catch {
    res.status(401).json({ ok: false, message: "Invalid or expired token" });
  }
}

export async function getDashboard(req: Request, res: Response) {
  const { branchId, range, startDate, endDate } = req.query;
  const overview = await getDashboardOverview({
    branchId: typeof branchId === "string" ? branchId : "all",
    range: typeof range === "string" ? range : "month",
    startDate: typeof startDate === "string" ? startDate : undefined,
    endDate: typeof endDate === "string" ? endDate : undefined,
  });
  res.json({ ok: true, data: overview });
}

export async function getOrdersHandler(req: Request, res: Response) {
  const { branchId, status, q } = req.query;
  const data = await listOrders(
    typeof branchId === "string" ? branchId : undefined,
    typeof status === "string" ? status : undefined,
    typeof q === "string" ? q : undefined
  );
  res.json({ ok: true, data });
}

export async function createOrderHandler(req: Request, res: Response) {
  const created = await createOrder(req.body);
  addNotification({
    type: "ORDER",
    audience: "ADMIN",
    title: `New Order #${created.orderNumber}`,
    message: `${created.customerName} placed an order of ৳${Number(created.totalAmount || 0).toLocaleString("en-BD")} (${created.channel.toUpperCase()}).`,
    linkSection: "orders",
    linkHref: "/admin",
  });
  res.status(201).json({ ok: true, data: created });
}

export async function updateOrderStatusHandler(req: Request, res: Response) {
  const orderId = String(req.params.id);
  const { status } = req.body;
  const updated = await updateOrderStatus(orderId, status);
  if (!updated) {
    res.status(404).json({ ok: false, message: "Order not found" });
    return;
  }
  res.json({ ok: true, data: updated });
}

export async function payOrderHandler(req: Request, res: Response) {
  const orderId = String(req.params.id);
  const amount = Number(req.body?.amount || 0);
  if (!Number.isFinite(amount) || amount <= 0) {
    res.status(400).json({ ok: false, message: "Payment amount must be greater than 0" });
    return;
  }
  const updated = await recordOrderPayment(orderId, amount, req.body?.paymentMethod);
  if (!updated) {
    res.status(404).json({ ok: false, message: "Order not found" });
    return;
  }
  addNotification({
    type: "SETTLEMENT",
    audience: "ADMIN",
    title: `Order Payment Received`,
    message: `৳${amount.toLocaleString("en-BD")} collected for order #${updated.orderNumber}.`,
    linkSection: "orders",
    linkHref: "/admin",
  });
  res.json({ ok: true, data: updated });
}

export async function getQuotationsHandler(req: Request, res: Response) {
  const { branchId } = req.query;
  const data = await listQuotations(
    typeof branchId === "string" ? branchId : undefined
  );
  res.json({ ok: true, data });
}

export async function createQuotationHandler(req: Request, res: Response) {
  const created = await createQuotation(req.body);
  res.status(201).json({ ok: true, data: created });
}

export async function getDealersHandler(_req: Request, res: Response) {
  const data = await listDealers();
  res.json({ ok: true, data });
}

export async function createDealerHandler(req: Request, res: Response) {
  const created = await createDealer(req.body);
  res.status(201).json({ ok: true, data: created });
}

export async function payDealerHandler(req: Request, res: Response) {
  const dealerId = String(req.params.id);
  const updated = await recordDealerPayment(dealerId, Number(req.body?.amount || 0));
  if (!updated) {
    res.status(404).json({ ok: false, message: "Dealer not found" });
    return;
  }
  res.json({ ok: true, data: updated });
}

export async function getCustomersHandler(req: Request, res: Response) {
  const { type, q } = req.query;
  const data = await listCustomers(
    typeof type === "string" ? type : undefined,
    typeof q === "string" ? q : undefined
  );
  res.json({ ok: true, data });
}

export async function createCustomerHandler(req: Request, res: Response) {
  const created = await createCustomer(req.body);
  addNotification({
    type: "CUSTOMER",
    audience: "ADMIN",
    title: `New Customer Registered`,
    message: `${created.name} (${created.phone || created.email || created.type}) joined AutoLab.`,
    linkSection: "customers-all",
    linkHref: "/admin",
  });
  res.status(201).json({ ok: true, data: created });
}

export async function payCustomerHandler(req: Request, res: Response) {
  const customerId = String(req.params.id);
  const updated = await recordCustomerPayment(
    customerId,
    Number(req.body?.amount || 0)
  );
  if (!updated) {
    res.status(404).json({ ok: false, message: "Customer not found" });
    return;
  }
  addNotification({
    type: "SETTLEMENT",
    audience: "ADMIN",
    title: `Customer Due Collected`,
    message: `Collected ৳${Number(req.body?.amount || 0).toLocaleString("en-BD")} from ${updated.name}.`,
    linkSection: "customers-all",
    linkHref: "/admin",
  });
  if (updated.email) {
    addNotification({
      type: "SETTLEMENT",
      audience: "USER",
      targetEmail: updated.email,
      title: `Payment Confirmed`,
      message: `We received your payment of ৳${Number(req.body?.amount || 0).toLocaleString("en-BD")}. Remaining due: ৳${Number(updated.dueAmount || 0).toLocaleString("en-BD")}.`,
      linkHref: "/user/dashboard",
    });
  }
  res.json({ ok: true, data: updated });
}

export async function getProductsHandler(req: Request, res: Response) {
  const { branchId, q } = req.query;
  const data = await listProducts(
    typeof branchId === "string" ? branchId : undefined,
    typeof q === "string" ? q : undefined
  );
  res.json({ ok: true, data });
}

export async function createProductHandler(req: Request, res: Response) {
  const created = await createProduct(req.body);
  // Broadcast new product notification to BOTH Admins and all Customers!
  addNotification({
    type: "PRODUCT",
    audience: "ALL",
    title: `New Product Added: ${created.title}`,
    message: `${created.brand || "AutoLab"} • Price ৳${Number(created.sellingPrice || 0).toLocaleString("en-BD")} • Now available in stock (${created.stock} pcs).`,
    linkSection: "products",
    linkHref: "/#featured",
  });
  res.status(201).json({ ok: true, data: created });
}

export async function updateStockHandler(req: Request, res: Response) {
  const productId = String(req.params.id);
  const updated = await updateProductStock(productId, Number(req.body?.stock ?? 0));
  if (!updated) {
    res.status(404).json({ ok: false, message: "Product not found" });
    return;
  }
  res.json({ ok: true, data: updated });
}

const VALID_IMAGE_PREFIX =
  /^(https?:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i;

export async function updateProductImageHandler(req: Request, res: Response) {
  const productId = String(req.params.id);
  const rawImage = req.body?.image;
  if (typeof rawImage !== "string") {
    res.status(400).json({ ok: false, message: "Invalid image payload" });
    return;
  }
  const image = rawImage.trim();
  if (image !== "" && !VALID_IMAGE_PREFIX.test(image)) {
    res.status(400).json({
      ok: false,
      message: "Image must be a valid HTTP(S) URL or base64 image data URI",
    });
    return;
  }
  if (image.length > 3_500_000) {
    res.status(413).json({
      ok: false,
      message: "Image payload is too large. Please upload a smaller image.",
    });
    return;
  }
  const updated = await updateProductImage(productId, image);
  if (!updated) {
    res.status(404).json({ ok: false, message: "Product not found" });
    return;
  }
  res.json({ ok: true, data: updated });
}

export async function updateProductHandler(req: Request, res: Response) {
  const productId = String(req.params.id);
  const updated = await updateProduct(productId, req.body ?? {});
  if (!updated) {
    res.status(404).json({ ok: false, message: "Product not found" });
    return;
  }
  res.json({ ok: true, data: updated });
}

export async function deleteProductHandler(req: Request, res: Response) {
  const productId = String(req.params.id);
  const result = await deleteProduct(productId);
  if (result.status === "not_found") {
    res.status(404).json({ ok: false, message: "Product not found" });
    return;
  }
  if (result.status === "conflict") {
    res.status(409).json({ ok: false, message: result.message });
    return;
  }
  res.json({ ok: true, data: { deleted: true, id: result.id } });
}

export async function getPurchasesHandler(req: Request, res: Response) {
  const { branchId } = req.query;
  const data = await listPurchases(
    typeof branchId === "string" ? branchId : undefined
  );
  res.json({ ok: true, data });
}

export async function createPurchaseHandler(req: Request, res: Response) {
  const created = await createPurchase(req.body);
  res.status(201).json({ ok: true, data: created });
}

export async function getBranchesHandler(_req: Request, res: Response) {
  const data = await listBranches();
  res.json({ ok: true, data });
}

export async function createBranchHandler(req: Request, res: Response) {
  const created = await createBranch(req.body);
  res.status(201).json({ ok: true, data: created });
}

export async function getEmployeesHandler(req: Request, res: Response) {
  const { branchId } = req.query;
  const data = await listEmployees(
    typeof branchId === "string" ? branchId : undefined
  );
  res.json({ ok: true, data });
}

export async function createEmployeeHandler(req: Request, res: Response) {
  const created = await createEmployee(req.body);
  res.status(201).json({ ok: true, data: created });
}
