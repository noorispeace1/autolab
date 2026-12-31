import {
  EmployeeRole,
  StockMovementType,
  type OrderStatus,
  type PaymentMethod,
  type Prisma,
} from "@prisma/client";
import { randomUUID } from "node:crypto";
import { isDatabaseConnected, prisma } from "../../../config/database";

function toNum(value: Prisma.Decimal | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  return typeof value === "number" ? value : Number(value);
}

function toDateOnly(value: Date | string): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
}
import {
  INITIAL_BRANCHES,
  INITIAL_CUSTOMERS,
  INITIAL_DEALERS,
  INITIAL_EMPLOYEES,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_PURCHASES,
  INITIAL_QUOTATIONS,
  type SeedBranch,
  type SeedCustomer,
  type SeedDealer,
  type SeedEmployee,
  type SeedOrder,
  type SeedProduct,
  type SeedPurchase,
  type SeedQuotation,
} from "../../../seed/seedData";

const ROLE_TO_PRISMA: Record<SeedEmployee["role"], EmployeeRole> = {
  "Super Admin": EmployeeRole.SUPER_ADMIN,
  "Branch Manager": EmployeeRole.BRANCH_MANAGER,
  "Sales Executive": EmployeeRole.SALES_EXECUTIVE,
  Accountant: EmployeeRole.ACCOUNTANT,
  "Store Keeper": EmployeeRole.STORE_KEEPER,
};

const PRISMA_TO_ROLE: Record<EmployeeRole, SeedEmployee["role"]> = {
  SUPER_ADMIN: "Super Admin",
  BRANCH_MANAGER: "Branch Manager",
  SALES_EXECUTIVE: "Sales Executive",
  ACCOUNTANT: "Accountant",
  STORE_KEEPER: "Store Keeper",
};

// Memory fallback strictly when PostgreSQL server is not yet running/configured
const mem = {
  branches: [...INITIAL_BRANCHES] as SeedBranch[],
  products: [...INITIAL_PRODUCTS] as SeedProduct[],
  orders: [...INITIAL_ORDERS] as SeedOrder[],
  purchases: [...INITIAL_PURCHASES] as SeedPurchase[],
  quotations: [...INITIAL_QUOTATIONS] as SeedQuotation[],
  dealers: [...INITIAL_DEALERS] as SeedDealer[],
  customers: [...INITIAL_CUSTOMERS] as SeedCustomer[],
  employees: [...INITIAL_EMPLOYEES] as SeedEmployee[],
};

function getRangeWindow(range: string, startDate?: string, endDate?: string) {
  const now = new Date();
  const end = endDate ? new Date(endDate) : now;
  end.setHours(23, 59, 59, 999);

  let start = new Date(now);
  if (range === "today") {
    start.setHours(0, 0, 0, 0);
  } else if (range === "7d") {
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
  } else if (range === "year") {
    start = new Date(now.getFullYear(), 0, 1);
  } else if (range === "custom" && startDate) {
    start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
  } else {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  return { start, end };
}

function formatDayLabel(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export async function listBranches(): Promise<SeedBranch[]> {
  if (isDatabaseConnected()) {
    const rows = await prisma.branch.findMany({ orderBy: { createdAt: "asc" } });
    return rows.map((r) => ({
      _id: r.id,
      name: r.name,
      code: r.code,
      address: r.address,
      phone: r.phone,
      managerName: r.managerName,
      isActive: r.isActive,
    }));
  }
  return mem.branches;
}

export async function createBranch(input: Omit<SeedBranch, "_id">) {
  if (isDatabaseConnected()) {
    const created = await prisma.branch.create({ data: input });
    return { ...created, _id: created.id };
  }
  const item: SeedBranch = { _id: `branch-${randomUUID().slice(0, 8)}`, ...input };
  mem.branches.push(item);
  return item;
}

export async function listProducts(
  branchId?: string,
  search?: string
): Promise<SeedProduct[]> {
  if (isDatabaseConnected()) {
    const rows = await prisma.product.findMany({
      where: {
        ...(branchId && branchId !== "all" ? { branchId } : {}),
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: "insensitive" } },
                { sku: { contains: search, mode: "insensitive" } },
                { brand: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => ({
      _id: r.id,
      title: r.title,
      sku: r.sku,
      brand: r.brand,
      category: r.category,
      buyingPrice: toNum(r.buyingPrice),
      sellingPrice: toNum(r.sellingPrice),
      stock: r.stock,
      lowStockThreshold: r.lowStockThreshold,
      branchId: r.branchId,
      unit: r.unit,
      image: r.image || "",
      status: r.status,
    }));
  }

  return mem.products.filter((p) => {
    if (branchId && branchId !== "all" && p.branchId !== branchId) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
      );
    }
    return true;
  });
}

export async function createProduct(input: Omit<SeedProduct, "_id">) {
  if (isDatabaseConnected()) {
    const created = await prisma.product.create({
      data: {
        title: input.title,
        sku: input.sku.toUpperCase(),
        brand: input.brand,
        category: input.category,
        buyingPrice: input.buyingPrice,
        sellingPrice: input.sellingPrice,
        stock: input.stock,
        lowStockThreshold: input.lowStockThreshold,
        branchId: input.branchId,
        unit: input.unit,
        image: typeof input.image === "string" ? input.image.trim() : "",
        status: input.status,
      },
    });
    return {
      ...created,
      _id: created.id,
      image: created.image || "",
      buyingPrice: toNum(created.buyingPrice),
      sellingPrice: toNum(created.sellingPrice),
    };
  }
  const item: SeedProduct = {
    _id: `prd-${randomUUID().slice(0, 8)}`,
    ...input,
    image: typeof input.image === "string" ? input.image.trim() : "",
  };
  mem.products.unshift(item);
  return item;
}

export async function updateProductImage(productId: string, image: string) {
  const safeImage = typeof image === "string" ? image.trim() : "";
  if (isDatabaseConnected()) {
    const existing = await prisma.product.findUnique({ where: { id: productId } });
    if (!existing) return null;
    const updated = await prisma.product.update({
      where: { id: productId },
      data: { image: safeImage },
    });
    return {
      ...updated,
      _id: updated.id,
      image: updated.image || "",
      buyingPrice: toNum(updated.buyingPrice),
      sellingPrice: toNum(updated.sellingPrice),
    };
  }
  const idx = mem.products.findIndex((p) => p._id === productId);
  if (idx === -1) return null;
  mem.products[idx] = { ...mem.products[idx], image: safeImage };
  return mem.products[idx];
}

export async function updateProduct(
  productId: string,
  input: Partial<Omit<SeedProduct, "_id">>
) {
  if (isDatabaseConnected()) {
    const existing = await prisma.product.findUnique({ where: { id: productId } });
    if (!existing) return null;
    const updated = await prisma.product.update({
      where: { id: productId },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.sku !== undefined ? { sku: input.sku.trim().toUpperCase() } : {}),
        ...(input.brand !== undefined ? { brand: input.brand.trim() || "Generic" } : {}),
        ...(input.category !== undefined
          ? { category: input.category.trim() || "Uncategorized" }
          : {}),
        ...(input.buyingPrice !== undefined
          ? { buyingPrice: Math.max(0, Number(input.buyingPrice)) }
          : {}),
        ...(input.sellingPrice !== undefined
          ? { sellingPrice: Math.max(0, Number(input.sellingPrice)) }
          : {}),
        ...(input.stock !== undefined
          ? { stock: Math.max(0, Math.floor(Number(input.stock))) }
          : {}),
        ...(input.lowStockThreshold !== undefined
          ? { lowStockThreshold: Math.max(0, Math.floor(Number(input.lowStockThreshold))) }
          : {}),
        ...(input.unit !== undefined ? { unit: input.unit.trim() || "Pcs" } : {}),
        ...(input.image !== undefined ? { image: input.image.trim() } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
    });
    return {
      ...updated,
      _id: updated.id,
      image: updated.image || "",
      buyingPrice: toNum(updated.buyingPrice),
      sellingPrice: toNum(updated.sellingPrice),
    };
  }
  const idx = mem.products.findIndex((p) => p._id === productId);
  if (idx === -1) return null;
  mem.products[idx] = {
    ...mem.products[idx],
    ...(input.title !== undefined ? { title: input.title.trim() } : {}),
    ...(input.sku !== undefined ? { sku: input.sku.trim().toUpperCase() } : {}),
    ...(input.brand !== undefined ? { brand: input.brand.trim() || "Generic" } : {}),
    ...(input.category !== undefined
      ? { category: input.category.trim() || "Uncategorized" }
      : {}),
    ...(input.buyingPrice !== undefined
      ? { buyingPrice: Math.max(0, Number(input.buyingPrice)) }
      : {}),
    ...(input.sellingPrice !== undefined
      ? { sellingPrice: Math.max(0, Number(input.sellingPrice)) }
      : {}),
    ...(input.stock !== undefined
      ? { stock: Math.max(0, Math.floor(Number(input.stock))) }
      : {}),
    ...(input.lowStockThreshold !== undefined
      ? { lowStockThreshold: Math.max(0, Math.floor(Number(input.lowStockThreshold))) }
      : {}),
    ...(input.unit !== undefined ? { unit: input.unit.trim() || "Pcs" } : {}),
    ...(input.image !== undefined ? { image: input.image.trim() } : {}),
    ...(input.status !== undefined ? { status: input.status } : {}),
  };
  return mem.products[idx];
}

export async function deleteProduct(productId: string): Promise<
  | { status: "deleted"; id: string }
  | { status: "not_found" }
  | { status: "conflict"; message: string }
> {
  if (isDatabaseConnected()) {
    const existing = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        title: true,
        _count: {
          select: {
            orderItems: true,
            quotationItems: true,
            purchases: true,
            stockMovements: true,
          },
        },
      },
    });
    if (!existing) return { status: "not_found" };

    const refs = existing._count;
    const totalRefs =
      refs.orderItems +
      refs.quotationItems +
      refs.purchases +
      refs.stockMovements;
    if (totalRefs > 0) {
      return {
        status: "conflict",
        message: `"${existing.title}" cannot be deleted because it is linked to existing orders, quotations, purchases, or stock movements. Set its status to Inactive instead.`,
      };
    }

    await prisma.product.delete({ where: { id: productId } });
    return { status: "deleted", id: productId };
  }

  const idx = mem.products.findIndex((p) => p._id === productId);
  if (idx === -1) return { status: "not_found" };
  mem.products.splice(idx, 1);
  return { status: "deleted", id: productId };
}

export async function updateProductStock(productId: string, stock: number) {
  const safeStock = Math.max(0, Math.floor(stock));
  if (isDatabaseConnected()) {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({ where: { id: productId } });
      if (!existing) return null;

      const product = await tx.product.update({
        where: { id: productId },
        data: { stock: safeStock },
      });

      const delta = safeStock - existing.stock;
      if (delta !== 0) {
        await tx.stockMovement.create({
          data: {
            productId: product.id,
            branchId: product.branchId,
            type: StockMovementType.ADJUSTMENT,
            quantity: delta,
            previousStock: existing.stock,
            newStock: safeStock,
            referenceType: "MANUAL",
            note: "Manual stock level adjustment",
          },
        });
      }

      return product;
    });
    if (!updated) return null;
    return {
      ...updated,
      _id: updated.id,
      buyingPrice: toNum(updated.buyingPrice),
      sellingPrice: toNum(updated.sellingPrice),
    };
  }
  const idx = mem.products.findIndex((p) => p._id === productId);
  if (idx === -1) return null;
  mem.products[idx] = { ...mem.products[idx], stock: safeStock };
  return mem.products[idx];
}

export async function listOrders(
  branchId?: string,
  status?: string,
  search?: string
): Promise<SeedOrder[]> {
  if (isDatabaseConnected()) {
    const rows = await prisma.order.findMany({
      where: {
        ...(branchId && branchId !== "all" ? { branchId } : {}),
        ...(status && status !== "ALL" ? { status: status as OrderStatus } : {}),
        ...(search
          ? {
              OR: [
                { orderNumber: { contains: search, mode: "insensitive" } },
                { customerName: { contains: search, mode: "insensitive" } },
                { customerPhone: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: { items: true },
      orderBy: { createdAt: "desc" },
    });

    return rows.map((r) => ({
      _id: r.id,
      orderNumber: r.orderNumber,
      branchId: r.branchId,
      customerName: r.customerName,
      customerPhone: r.customerPhone,
      channel: r.channel,
      paymentMethod: r.paymentMethod,
      items: r.items.map((item) => ({
        productId: item.productId || "",
        title: item.title,
        qty: item.qty,
        unitPrice: toNum(item.unitPrice),
        buyingPrice: toNum(item.buyingPrice),
        total: toNum(item.total),
      })),
      subtotal: toNum(r.subtotal),
      discount: toNum(r.discount),
      totalAmount: toNum(r.totalAmount),
      paidAmount: toNum(r.paidAmount),
      dueAmount: toNum(r.dueAmount),
      profit: toNum(r.profit),
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  return mem.orders.filter((o) => {
    if (branchId && branchId !== "all" && o.branchId !== branchId) return false;
    if (status && status !== "ALL" && o.status !== status) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q)
      );
    }
    return true;
  });
}

export async function createOrder(input: {
  branchId: string;
  customerName: string;
  customerPhone: string;
  channel: SeedOrder["channel"];
  paymentMethod: SeedOrder["paymentMethod"];
  productId: string;
  qty: number;
  discount?: number;
  paidAmount?: number;
}) {
  const products = await listProducts();
  const product = products.find((p) => p._id === input.productId) ?? products[0];
  const qty = Math.max(1, input.qty || 1);
  const unitPrice = product ? product.sellingPrice : 0;
  const buyingPrice = product ? product.buyingPrice : 0;
  const subtotal = Math.round(unitPrice * qty * 100) / 100;
  const discount = Math.max(0, Math.min(subtotal, input.discount || 0));
  const totalAmount = Math.round((subtotal - discount) * 100) / 100;
  const paidAmount =
    input.paymentMethod === "DUE"
      ? Math.max(0, Math.min(totalAmount, input.paidAmount ?? 0))
      : Math.max(0, Math.min(totalAmount, input.paidAmount ?? totalAmount));
  const dueAmount = Math.round((totalAmount - paidAmount) * 100) / 100;
  const profit = Math.round((totalAmount - buyingPrice * qty) * 100) / 100;
  const orderNumber = `${input.channel.toUpperCase().slice(0, 3)}-${Math.floor(1000 + Math.random() * 9000)}`;

  if (isDatabaseConnected()) {
    const branches = await listBranches();
    const resolvedBranchId =
      branches.find((b) => b._id === input.branchId)?._id || branches[0]?._id;

    const created = await prisma.$transaction(async (tx) => {
      const target = input.productId
        ? await tx.product.findUnique({ where: { id: input.productId } })
        : await tx.product.findFirst({ orderBy: { createdAt: "desc" } });

      const itemUnitPrice = target ? toNum(target.sellingPrice) : 0;
      const itemBuyingPrice = target ? toNum(target.buyingPrice) : 0;
      const itemSubtotal = Math.round(itemUnitPrice * qty * 100) / 100;
      const itemDiscount = Math.max(0, Math.min(itemSubtotal, input.discount || 0));
      const itemTotalAmount = Math.round((itemSubtotal - itemDiscount) * 100) / 100;
      const itemPaidAmount =
        input.paymentMethod === "DUE"
          ? Math.max(0, Math.min(itemTotalAmount, input.paidAmount ?? 0))
          : Math.max(0, Math.min(itemTotalAmount, input.paidAmount ?? itemTotalAmount));
      const itemDueAmount = Math.round((itemTotalAmount - itemPaidAmount) * 100) / 100;
      const itemProfit = Math.round((itemTotalAmount - itemBuyingPrice * qty) * 100) / 100;

      const phone = input.customerPhone || "";
      const matchedCustomer = phone
        ? await tx.customer.findFirst({ where: { phone } })
        : null;
      const matchedDealer =
        phone && (input.channel === "dealer" || input.channel === "wholesale")
          ? await tx.dealer.findFirst({ where: { phone } })
          : null;

      const order = await tx.order.create({
        data: {
          orderNumber,
          branchId: resolvedBranchId,
          customerId: matchedCustomer?.id || null,
          dealerId: matchedDealer?.id || null,
          customerName: input.customerName,
          customerPhone: phone,
          channel: input.channel,
          paymentMethod: input.paymentMethod,
          subtotal: itemSubtotal,
          discount: itemDiscount,
          totalAmount: itemTotalAmount,
          paidAmount: itemPaidAmount,
          dueAmount: itemDueAmount,
          profit: itemProfit,
          status: "COMPLETED",
          items: target
            ? {
                create: [
                  {
                    productId: target.id,
                    title: target.title,
                    qty,
                    unitPrice: itemUnitPrice,
                    buyingPrice: itemBuyingPrice,
                    total: itemSubtotal,
                  },
                ],
              }
            : undefined,
        },
        include: { items: true },
      });

      if (target) {
        const newStock = Math.max(0, target.stock - qty);
        await tx.product.update({
          where: { id: target.id },
          data: { stock: newStock },
        });
        await tx.stockMovement.create({
          data: {
            productId: target.id,
            branchId: resolvedBranchId,
            type: StockMovementType.SALE,
            quantity: newStock - target.stock,
            previousStock: target.stock,
            newStock,
            referenceType: "ORDER",
            referenceId: order.id,
            note: `Order ${order.orderNumber}`,
          },
        });
      }

      return order;
    });

    return {
      ...created,
      _id: created.id,
      subtotal: toNum(created.subtotal),
      discount: toNum(created.discount),
      totalAmount: toNum(created.totalAmount),
      paidAmount: toNum(created.paidAmount),
      dueAmount: toNum(created.dueAmount),
      profit: toNum(created.profit),
      items: created.items.map((item) => ({
        productId: item.productId || "",
        title: item.title,
        qty: item.qty,
        unitPrice: toNum(item.unitPrice),
        buyingPrice: toNum(item.buyingPrice),
        total: toNum(item.total),
      })),
      createdAt: created.createdAt.toISOString(),
    };
  }

  if (product) {
    await updateProductStock(product._id, Math.max(0, product.stock - qty));
  }

  const record: SeedOrder = {
    _id: `ord-${randomUUID().slice(0, 8)}`,
    orderNumber,
    branchId: input.branchId || "branch-jashore",
    customerName: input.customerName,
    customerPhone: input.customerPhone || "",
    channel: input.channel,
    paymentMethod: input.paymentMethod,
    items: product
      ? [
          {
            productId: product._id,
            title: product.title,
            qty,
            unitPrice,
            buyingPrice,
            total: subtotal,
          },
        ]
      : [],
    subtotal,
    discount,
    totalAmount,
    paidAmount,
    dueAmount,
    profit,
    status: "COMPLETED",
    createdAt: new Date().toISOString(),
  };
  mem.orders.unshift(record);
  return record;
}

export async function updateOrderStatus(
  orderId: string,
  status: SeedOrder["status"]
) {
  if (isDatabaseConnected()) {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!existing) return null;

      const order = await tx.order.update({
        where: { id: orderId },
        data: { status },
      });

      const wasActive =
        existing.status !== "RETURNED" && existing.status !== "CANCELLED";
      const isRestockStatus = status === "RETURNED" || status === "CANCELLED";

      if (wasActive && isRestockStatus) {
        for (const item of existing.items) {
          if (!item.productId) continue;
          const prod = await tx.product.findUnique({
            where: { id: item.productId },
          });
          if (!prod) continue;
          const newStock = prod.stock + item.qty;
          await tx.product.update({
            where: { id: prod.id },
            data: { stock: newStock },
          });
          await tx.stockMovement.create({
            data: {
              productId: prod.id,
              branchId: existing.branchId,
              type:
                status === "RETURNED"
                  ? StockMovementType.RETURN
                  : StockMovementType.CANCEL_RESTOCK,
              quantity: item.qty,
              previousStock: prod.stock,
              newStock,
              referenceType: "ORDER",
              referenceId: existing.id,
              note: `Order ${existing.orderNumber} marked ${status}`,
            },
          });
        }
      }

      return order;
    });

    if (!updated) return null;
    return {
      ...updated,
      _id: updated.id,
      subtotal: toNum(updated.subtotal),
      discount: toNum(updated.discount),
      totalAmount: toNum(updated.totalAmount),
      paidAmount: toNum(updated.paidAmount),
      dueAmount: toNum(updated.dueAmount),
      profit: toNum(updated.profit),
    };
  }
  const idx = mem.orders.findIndex((o) => o._id === orderId);
  if (idx === -1) return null;
  const existing = mem.orders[idx];
  const wasActive =
    existing.status !== "RETURNED" && existing.status !== "CANCELLED";
  const isRestockStatus = status === "RETURNED" || status === "CANCELLED";
  if (wasActive && isRestockStatus) {
    for (const item of existing.items) {
      if (!item.productId) continue;
      const pIdx = mem.products.findIndex((p) => p._id === item.productId);
      if (pIdx !== -1) {
        mem.products[pIdx] = {
          ...mem.products[pIdx],
          stock: mem.products[pIdx].stock + item.qty,
        };
      }
    }
  }
  mem.orders[idx] = { ...existing, status };
  return mem.orders[idx];
}

export async function recordOrderPayment(
  orderId: string,
  amount: number,
  paymentMethod?: PaymentMethod
) {
  const safeAmount = Math.max(0, Number(amount || 0));
  if (safeAmount <= 0) return null;

  if (isDatabaseConnected()) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!existing) return null;

      const currentDue = toNum(existing.dueAmount);
      const applied = Math.min(safeAmount, currentDue > 0 ? currentDue : safeAmount);
      const newPaid = toNum(existing.paidAmount) + applied;
      const newDue = Math.max(0, toNum(existing.totalAmount) - newPaid);
      const nextStatus =
        newDue <= 0 &&
        (existing.status === "PENDING" || existing.status === "PROCESSING")
          ? "COMPLETED"
          : existing.status;

      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
          paidAmount: newPaid,
          dueAmount: newDue,
          status: nextStatus,
          ...(paymentMethod ? { paymentMethod } : {}),
        },
        include: { items: true },
      });

      return {
        _id: updated.id,
        orderNumber: updated.orderNumber,
        branchId: updated.branchId,
        customerName: updated.customerName,
        customerPhone: updated.customerPhone,
        channel: updated.channel,
        paymentMethod: updated.paymentMethod,
        items: updated.items.map((item) => ({
          productId: item.productId,
          title: item.title,
          qty: item.qty,
          unitPrice: toNum(item.unitPrice),
          buyingPrice: toNum(item.buyingPrice),
          total: toNum(item.total),
        })),
        subtotal: toNum(updated.subtotal),
        discount: toNum(updated.discount),
        totalAmount: toNum(updated.totalAmount),
        paidAmount: toNum(updated.paidAmount),
        dueAmount: toNum(updated.dueAmount),
        profit: toNum(updated.profit),
        status: updated.status,
        createdAt: updated.createdAt.toISOString(),
      };
    });
  }

  const idx = mem.orders.findIndex((o) => o._id === orderId);
  if (idx === -1) return null;
  const order = mem.orders[idx];
  const applied = Math.min(safeAmount, order.dueAmount > 0 ? order.dueAmount : safeAmount);
  const newPaid = order.paidAmount + applied;
  const newDue = Math.max(0, order.totalAmount - newPaid);
  const nextStatus =
    newDue <= 0 && (order.status === "PENDING" || order.status === "PROCESSING")
      ? "COMPLETED"
      : order.status;
  mem.orders[idx] = {
    ...order,
    paidAmount: newPaid,
    dueAmount: newDue,
    status: nextStatus,
    ...(paymentMethod ? { paymentMethod } : {}),
  };
  return mem.orders[idx];
}

export async function findOrderByIdOrNumber(
  idOrNumber: string
): Promise<SeedOrder | null> {
  const normalized = idOrNumber.trim();
  if (!normalized) return null;
  if (isDatabaseConnected()) {
    const row = await prisma.order.findFirst({
      where: {
        OR: [{ id: normalized }, { orderNumber: normalized }],
      },
      include: { items: true },
    });
    if (!row) return null;
    return {
      _id: row.id,
      orderNumber: row.orderNumber,
      branchId: row.branchId,
      customerName: row.customerName,
      customerPhone: row.customerPhone,
      channel: row.channel,
      paymentMethod: row.paymentMethod,
      items: row.items.map((item) => ({
        productId: item.productId || "",
        title: item.title,
        qty: item.qty,
        unitPrice: toNum(item.unitPrice),
        buyingPrice: toNum(item.buyingPrice),
        total: toNum(item.total),
      })),
      subtotal: toNum(row.subtotal),
      discount: toNum(row.discount),
      totalAmount: toNum(row.totalAmount),
      paidAmount: toNum(row.paidAmount),
      dueAmount: toNum(row.dueAmount),
      profit: toNum(row.profit),
      status: row.status,
      createdAt: row.createdAt.toISOString(),
    };
  }
  return (
    mem.orders.find(
      (o) =>
        o._id === normalized ||
        o.orderNumber.toLowerCase() === normalized.toLowerCase()
    ) ?? null
  );
}

export async function getOrderNotes(orderId: string): Promise<string> {
  if (isDatabaseConnected()) {
    const row = await prisma.order.findUnique({
      where: { id: orderId },
      select: { notes: true },
    });
    return row?.notes ?? "";
  }
  return "";
}

export async function listReturnedOrdersRaw(): Promise<
  Array<SeedOrder & { notes: string }>
> {
  if (isDatabaseConnected()) {
    const rows = await prisma.order.findMany({
      where: { status: "RETURNED" },
      include: { items: true },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map((r) => ({
      _id: r.id,
      orderNumber: r.orderNumber,
      branchId: r.branchId,
      customerName: r.customerName,
      customerPhone: r.customerPhone,
      channel: r.channel,
      paymentMethod: r.paymentMethod,
      items: r.items.map((item) => ({
        productId: item.productId || "",
        title: item.title,
        qty: item.qty,
        unitPrice: toNum(item.unitPrice),
        buyingPrice: toNum(item.buyingPrice),
        total: toNum(item.total),
      })),
      subtotal: toNum(r.subtotal),
      discount: toNum(r.discount),
      totalAmount: toNum(r.totalAmount),
      paidAmount: toNum(r.paidAmount),
      dueAmount: toNum(r.dueAmount),
      profit: toNum(r.profit),
      status: r.status,
      notes: r.notes || "",
      createdAt: r.createdAt.toISOString(),
    }));
  }
  return mem.orders
    .filter((o) => o.status === "RETURNED")
    .map((o) => ({ ...o, notes: "" }));
}

export async function syncOrderReturnState(
  orderId: string,
  patch: {
    status?: SeedOrder["status"];
    dueAmount?: number;
    paidAmount?: number;
    profit?: number;
    notes?: string;
  }
): Promise<SeedOrder | null> {
  if (isDatabaseConnected()) {
    const updated = await prisma.order.update({
      where: { id: orderId },
      data: {
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.dueAmount !== undefined ? { dueAmount: patch.dueAmount } : {}),
        ...(patch.paidAmount !== undefined ? { paidAmount: patch.paidAmount } : {}),
        ...(patch.profit !== undefined ? { profit: patch.profit } : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
      },
      include: { items: true },
    });
    return {
      _id: updated.id,
      orderNumber: updated.orderNumber,
      branchId: updated.branchId,
      customerName: updated.customerName,
      customerPhone: updated.customerPhone,
      channel: updated.channel,
      paymentMethod: updated.paymentMethod,
      items: updated.items.map((item) => ({
        productId: item.productId || "",
        title: item.title,
        qty: item.qty,
        unitPrice: toNum(item.unitPrice),
        buyingPrice: toNum(item.buyingPrice),
        total: toNum(item.total),
      })),
      subtotal: toNum(updated.subtotal),
      discount: toNum(updated.discount),
      totalAmount: toNum(updated.totalAmount),
      paidAmount: toNum(updated.paidAmount),
      dueAmount: toNum(updated.dueAmount),
      profit: toNum(updated.profit),
      status: updated.status,
      createdAt: updated.createdAt.toISOString(),
    };
  }
  const idx = mem.orders.findIndex((o) => o._id === orderId);
  if (idx === -1) return null;
  mem.orders[idx] = {
    ...mem.orders[idx],
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    ...(patch.dueAmount !== undefined ? { dueAmount: patch.dueAmount } : {}),
    ...(patch.paidAmount !== undefined ? { paidAmount: patch.paidAmount } : {}),
    ...(patch.profit !== undefined ? { profit: patch.profit } : {}),
  };
  return mem.orders[idx];
}

export async function adjustProductStockDelta(
  productId: string,
  delta: number,
  options?: {
    type?: StockMovementType;
    referenceType?: string;
    referenceId?: string;
    note?: string;
    branchId?: string;
    allowNegative?: boolean;
  }
): Promise<{
  productId: string;
  title: string;
  sku: string;
  branchId: string;
  buyingPrice: number;
  previousStock: number;
  newStock: number;
} | null> {
  const safeDelta = Math.trunc(delta);
  if (isDatabaseConnected()) {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({ where: { id: productId } });
      if (!existing) return null;
      const candidate = existing.stock + safeDelta;
      if (!options?.allowNegative && candidate < 0) {
        throw new Error(
          `Insufficient stock for ${existing.title}. Available: ${existing.stock}, requested deduction: ${Math.abs(safeDelta)}`
        );
      }
      const newStock = Math.max(0, candidate);
      await tx.product.update({
        where: { id: existing.id },
        data: { stock: newStock },
      });
      if (newStock !== existing.stock) {
        await tx.stockMovement.create({
          data: {
            productId: existing.id,
            branchId: options?.branchId || existing.branchId,
            type: options?.type ?? StockMovementType.ADJUSTMENT,
            quantity: newStock - existing.stock,
            previousStock: existing.stock,
            newStock,
            referenceType: options?.referenceType || "RETURN",
            referenceId: options?.referenceId || null,
            note: options?.note || "Stock adjustment via Returns & RMA",
          },
        });
      }
      return {
        productId: existing.id,
        title: existing.title,
        sku: existing.sku,
        branchId: existing.branchId,
        buyingPrice: toNum(existing.buyingPrice),
        previousStock: existing.stock,
        newStock,
      };
    });
    return result;
  }

  const idx = mem.products.findIndex((p) => p._id === productId);
  if (idx === -1) return null;
  const existing = mem.products[idx];
  const candidate = existing.stock + safeDelta;
  if (!options?.allowNegative && candidate < 0) {
    throw new Error(
      `Insufficient stock for ${existing.title}. Available: ${existing.stock}, requested deduction: ${Math.abs(safeDelta)}`
    );
  }
  const newStock = Math.max(0, candidate);
  mem.products[idx] = { ...existing, stock: newStock };
  return {
    productId: existing._id,
    title: existing.title,
    sku: existing.sku,
    branchId: existing.branchId,
    buyingPrice: existing.buyingPrice,
    previousStock: existing.stock,
    newStock,
  };
}

export async function updatePurchaseStatusInStore(
  purchaseId: string,
  status: SeedPurchase["status"]
): Promise<SeedPurchase | null> {
  if (isDatabaseConnected()) {
    const existing = await prisma.purchase.findUnique({ where: { id: purchaseId } });
    if (!existing) return null;
    const updated = await prisma.purchase.update({
      where: { id: purchaseId },
      data: { status },
    });
    return {
      _id: updated.id,
      invoiceNo: updated.invoiceNo,
      branchId: updated.branchId,
      supplierName: updated.supplierName,
      supplierPhone: updated.supplierPhone,
      productId: updated.productId || undefined,
      productTitle: updated.productTitle,
      quantity: updated.quantity,
      unitCost: toNum(updated.unitCost),
      totalAmount: toNum(updated.totalAmount),
      paidAmount: toNum(updated.paidAmount),
      dueAmount: toNum(updated.dueAmount),
      status: updated.status,
      createdAt: updated.createdAt.toISOString(),
    };
  }
  const idx = mem.purchases.findIndex((p) => p._id === purchaseId);
  if (idx === -1) return null;
  mem.purchases[idx] = { ...mem.purchases[idx], status };
  return mem.purchases[idx];
}

export async function listPurchases(branchId?: string): Promise<SeedPurchase[]> {
  if (isDatabaseConnected()) {
    const rows = await prisma.purchase.findMany({
      where: branchId && branchId !== "all" ? { branchId } : undefined,
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => ({
      _id: r.id,
      invoiceNo: r.invoiceNo,
      branchId: r.branchId,
      supplierName: r.supplierName,
      supplierPhone: r.supplierPhone,
      productId: r.productId || undefined,
      productTitle: r.productTitle,
      quantity: r.quantity,
      unitCost: toNum(r.unitCost),
      totalAmount: toNum(r.totalAmount),
      paidAmount: toNum(r.paidAmount),
      dueAmount: toNum(r.dueAmount),
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    }));
  }
  return mem.purchases.filter(
    (p) => !branchId || branchId === "all" || p.branchId === branchId
  );
}

export async function createPurchase(input: {
  branchId: string;
  supplierName: string;
  supplierPhone?: string;
  productId?: string;
  productTitle?: string;
  quantity: number;
  unitCost: number;
  paidAmount?: number;
}) {
  const qty = Math.max(1, input.quantity);
  const totalAmount = Math.round(qty * input.unitCost * 100) / 100;
  const paidAmount = Math.min(totalAmount, Math.max(0, input.paidAmount ?? totalAmount));
  const dueAmount = Math.round((totalAmount - paidAmount) * 100) / 100;
  const invoiceNo = `PUR-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;

  if (isDatabaseConnected()) {
    const branches = await listBranches();
    const resolvedBranchId =
      branches.find((b) => b._id === input.branchId)?._id || branches[0]?._id;

    const created = await prisma.$transaction(async (tx) => {
      let title = input.productTitle || "Inventory Restock";
      let targetPrevStock: number | null = null;
      let targetProductId: string | null = null;

      if (input.productId) {
        const target = await tx.product.findUnique({
          where: { id: input.productId },
        });
        if (target) {
          title = target.title;
          targetPrevStock = target.stock;
          targetProductId = target.id;
          await tx.product.update({
            where: { id: target.id },
            data: { stock: target.stock + qty },
          });
        }
      }

      const purchase = await tx.purchase.create({
        data: {
          invoiceNo,
          branchId: resolvedBranchId,
          supplierName: input.supplierName,
          supplierPhone: input.supplierPhone || "",
          productId: input.productId || null,
          productTitle: title,
          quantity: qty,
          unitCost: input.unitCost,
          totalAmount,
          paidAmount,
          dueAmount,
          status: "RECEIVED",
        },
      });

      if (targetProductId !== null && targetPrevStock !== null) {
        await tx.stockMovement.create({
          data: {
            productId: targetProductId,
            branchId: resolvedBranchId,
            type: StockMovementType.PURCHASE,
            quantity: qty,
            previousStock: targetPrevStock,
            newStock: targetPrevStock + qty,
            referenceType: "PURCHASE",
            referenceId: purchase.id,
            note: `Purchase ${purchase.invoiceNo}`,
          },
        });
      }

      return purchase;
    });

    return {
      ...created,
      _id: created.id,
      unitCost: toNum(created.unitCost),
      totalAmount: toNum(created.totalAmount),
      paidAmount: toNum(created.paidAmount),
      dueAmount: toNum(created.dueAmount),
      createdAt: created.createdAt.toISOString(),
    };
  }

  let productTitle = input.productTitle || "Inventory Restock";
  if (input.productId) {
    const products = await listProducts();
    const target = products.find((p) => p._id === input.productId);
    if (target) {
      await updateProductStock(target._id, target.stock + qty);
      productTitle = target.title;
    }
  }

  const item: SeedPurchase = {
    _id: `pur-${randomUUID().slice(0, 8)}`,
    invoiceNo,
    branchId: input.branchId || "branch-jashore",
    supplierName: input.supplierName,
    supplierPhone: input.supplierPhone || "",
    productId: input.productId,
    productTitle,
    quantity: qty,
    unitCost: input.unitCost,
    totalAmount,
    paidAmount,
    dueAmount,
    status: "RECEIVED",
    createdAt: new Date().toISOString(),
  };
  mem.purchases.unshift(item);
  return item;
}

export async function listQuotations(
  branchId?: string
): Promise<SeedQuotation[]> {
  if (isDatabaseConnected()) {
    const rows = await prisma.quotation.findMany({
      where: branchId && branchId !== "all" ? { branchId } : undefined,
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => ({
      _id: r.id,
      quoteNo: r.quoteNo,
      branchId: r.branchId,
      customerName: r.customerName,
      customerPhone: r.customerPhone,
      itemsSummary: r.itemsSummary,
      totalAmount: toNum(r.totalAmount),
      validUntil: toDateOnly(r.validUntil),
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    }));
  }
  return mem.quotations.filter(
    (q) => !branchId || branchId === "all" || q.branchId === branchId
  );
}

export async function createQuotation(input: {
  branchId: string;
  customerName: string;
  customerPhone?: string;
  itemsSummary: string;
  totalAmount: number;
  validUntil?: string;
}) {
  const quoteNo = `QTN-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;
  const validUntil =
    input.validUntil ||
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);

  if (isDatabaseConnected()) {
    const branches = await listBranches();
    const resolvedBranchId =
      branches.find((b) => b._id === input.branchId)?._id || branches[0]?._id;
    const created = await prisma.quotation.create({
      data: {
        quoteNo,
        branchId: resolvedBranchId,
        customerName: input.customerName,
        customerPhone: input.customerPhone || "",
        itemsSummary: input.itemsSummary,
        totalAmount: input.totalAmount,
        validUntil: new Date(validUntil),
        status: "SENT",
      },
    });
    return {
      ...created,
      _id: created.id,
      totalAmount: toNum(created.totalAmount),
      validUntil: toDateOnly(created.validUntil),
      createdAt: created.createdAt.toISOString(),
    };
  }
  const item: SeedQuotation = {
    _id: `quo-${randomUUID().slice(0, 8)}`,
    quoteNo,
    branchId: input.branchId || "branch-jashore",
    customerName: input.customerName,
    customerPhone: input.customerPhone || "",
    itemsSummary: input.itemsSummary,
    totalAmount: input.totalAmount,
    validUntil,
    status: "SENT",
    createdAt: new Date().toISOString(),
  };
  mem.quotations.unshift(item);
  return item;
}

export async function listDealers(): Promise<SeedDealer[]> {
  if (isDatabaseConnected()) {
    const rows = await prisma.dealer.findMany({ orderBy: { createdAt: "desc" } });
    return rows.map((r) => ({
      ...r,
      _id: r.id,
      creditLimit: toNum(r.creditLimit),
      dueBalance: toNum(r.dueBalance),
      totalPurchases: toNum(r.totalPurchases),
      discountPercent: toNum(r.discountPercent),
    }));
  }
  return mem.dealers;
}

export async function createDealer(input: Omit<SeedDealer, "_id">) {
  if (isDatabaseConnected()) {
    const created = await prisma.dealer.create({ data: input });
    return {
      ...created,
      _id: created.id,
      creditLimit: toNum(created.creditLimit),
      dueBalance: toNum(created.dueBalance),
      totalPurchases: toNum(created.totalPurchases),
      discountPercent: toNum(created.discountPercent),
    };
  }
  const item: SeedDealer = { _id: `dlr-${randomUUID().slice(0, 8)}`, ...input };
  mem.dealers.unshift(item);
  return item;
}

export async function recordDealerPayment(
  dealerId: string,
  amount: number,
  options?: {
    branchId?: string;
    paymentMethod?: PaymentMethod;
    referenceNo?: string;
    note?: string;
  }
) {
  const pay = Math.max(0, amount);
  if (isDatabaseConnected()) {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.dealer.findUnique({ where: { id: dealerId } });
      if (!existing) return null;

      const currentDue = toNum(existing.dueBalance);
      const nextDue = Math.max(0, Math.round((currentDue - pay) * 100) / 100);

      const dealer = await tx.dealer.update({
        where: { id: dealerId },
        data: { dueBalance: nextDue },
      });

      if (pay > 0) {
        await tx.dealerPayment.create({
          data: {
            dealerId: dealer.id,
            branchId: options?.branchId || null,
            amount: pay,
            paymentMethod: options?.paymentMethod || "CASH",
            referenceNo: options?.referenceNo || "",
            note: options?.note || "Dealer due payment",
          },
        });
      }

      return dealer;
    });
    if (!updated) return null;
    return {
      ...updated,
      _id: updated.id,
      creditLimit: toNum(updated.creditLimit),
      dueBalance: toNum(updated.dueBalance),
      totalPurchases: toNum(updated.totalPurchases),
      discountPercent: toNum(updated.discountPercent),
    };
  }
  const idx = mem.dealers.findIndex((d) => d._id === dealerId);
  if (idx === -1) return null;
  mem.dealers[idx] = {
    ...mem.dealers[idx],
    dueBalance: Math.max(0, mem.dealers[idx].dueBalance - pay),
  };
  return mem.dealers[idx];
}

export async function listCustomers(
  type?: string,
  search?: string
): Promise<SeedCustomer[]> {
  if (isDatabaseConnected()) {
    const rows = await prisma.customer.findMany({
      where: {
        ...(type && type !== "all"
          ? { type: type as SeedCustomer["type"] }
          : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                { phone: { contains: search, mode: "insensitive" } },
                { email: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => ({
      ...r,
      _id: r.id,
      totalSpent: toNum(r.totalSpent),
      dueAmount: toNum(r.dueAmount),
    }));
  }

  return mem.customers.filter((c) => {
    if (type && type !== "all" && c.type !== type) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      );
    }
    return true;
  });
}

export async function createCustomer(input: Omit<SeedCustomer, "_id">) {
  if (isDatabaseConnected()) {
    const created = await prisma.customer.create({ data: input });
    return {
      ...created,
      _id: created.id,
      totalSpent: toNum(created.totalSpent),
      dueAmount: toNum(created.dueAmount),
    };
  }
  const item: SeedCustomer = {
    _id: `cus-${randomUUID().slice(0, 8)}`,
    ...input,
  };
  mem.customers.unshift(item);
  return item;
}

export async function recordCustomerPayment(id: string, amount: number) {
  const pay = Math.max(0, Number(amount || 0));
  if (isDatabaseConnected()) {
    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) return null;
    const nextDue = Math.max(0, Math.round((toNum(existing.dueAmount) - pay) * 100) / 100);
    const updated = await prisma.customer.update({
      where: { id },
      data: { dueAmount: nextDue },
    });
    return {
      ...updated,
      _id: updated.id,
      totalSpent: toNum(updated.totalSpent),
      dueAmount: toNum(updated.dueAmount),
    };
  }
  const idx = mem.customers.findIndex((c) => c._id === id);
  if (idx === -1) return null;
  mem.customers[idx] = {
    ...mem.customers[idx],
    dueAmount: Math.max(0, mem.customers[idx].dueAmount - pay),
  };
  return mem.customers[idx];
}

export async function listEmployees(
  branchId?: string
): Promise<SeedEmployee[]> {
  if (isDatabaseConnected()) {
    const rows = await prisma.employee.findMany({
      where: branchId && branchId !== "all" ? { branchId } : undefined,
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => ({
      _id: r.id,
      name: r.name,
      email: r.email,
      phone: r.phone,
      role: PRISMA_TO_ROLE[r.role],
      branchId: r.branchId,
      salary: toNum(r.salary),
      isActive: r.isActive,
    }));
  }
  return mem.employees.filter(
    (e) => !branchId || branchId === "all" || e.branchId === branchId
  );
}

export async function createEmployee(input: Omit<SeedEmployee, "_id">) {
  if (isDatabaseConnected()) {
    const branches = await listBranches();
    const resolvedBranchId =
      branches.find((b) => b._id === input.branchId)?._id || branches[0]?._id;
    const created = await prisma.employee.create({
      data: {
        name: input.name,
        email: input.email,
        phone: input.phone,
        role: ROLE_TO_PRISMA[input.role],
        branchId: resolvedBranchId,
        salary: input.salary,
        isActive: input.isActive,
      },
    });
    return {
      ...created,
      _id: created.id,
      salary: toNum(created.salary),
      role: PRISMA_TO_ROLE[created.role],
    };
  }
  const item: SeedEmployee = {
    _id: `emp-${randomUUID().slice(0, 8)}`,
    ...input,
  };
  mem.employees.unshift(item);
  return item;
}

export async function getDashboardOverview(params: {
  branchId?: string;
  range?: string;
  startDate?: string;
  endDate?: string;
}) {
  const { branchId = "all", range = "month", startDate, endDate } = params;
  const { start, end } = getRangeWindow(range, startDate, endDate);

  const [
    branches,
    products,
    allOrders,
    allPurchases,
    quotations,
    dealers,
    customers,
    employees,
  ] = await Promise.all([
    listBranches(),
    listProducts(branchId),
    listOrders(branchId),
    listPurchases(branchId),
    listQuotations(branchId),
    listDealers(),
    listCustomers(),
    listEmployees(branchId),
  ]);

  const ordersInRange = allOrders.filter((o) => {
    const dt = new Date(o.createdAt);
    return dt >= start && dt <= end && o.status !== "CANCELLED";
  });

  const purchasesInRange = allPurchases.filter((p) => {
    const dt = new Date(p.createdAt);
    return dt >= start && dt <= end && p.status !== "CANCELLED";
  });

  const validSalesOrders = ordersInRange.filter((o) => o.status !== "RETURNED");

  const totalSales = validSalesOrders.reduce((s, o) => s + o.totalAmount, 0);
  const totalPurchase = purchasesInRange.reduce((s, p) => s + p.totalAmount, 0);
  const totalProfit = validSalesOrders.reduce((s, o) => s + o.profit, 0);
  const totalPaid = validSalesOrders.reduce((s, o) => s + o.paidAmount, 0);
  const customerDue = validSalesOrders.reduce((s, o) => s + o.dueAmount, 0);
  const dueInvoices = validSalesOrders.filter((o) => o.dueAmount > 0).length;

  const stockValuation = products.reduce(
    (sum, p) => sum + p.buyingPrice * p.stock,
    0
  );
  const totalStockPieces = products.reduce((sum, p) => sum + p.stock, 0);
  const lowStockCount = products.filter(
    (p) => p.stock <= p.lowStockThreshold
  ).length;

  const buckets = new Map<
    string,
    { label: string; sales: number; purchase: number; profit: number }
  >();

  const daysCount =
    range === "today" ? 1 : range === "7d" ? 7 : range === "year" ? 12 : 10;

  if (range === "year") {
    const year = new Date().getFullYear();
    for (let m = 0; m < 12; m++) {
      const d = new Date(year, m, 1);
      const key = `${year}-${String(m + 1).padStart(2, "0")}`;
      buckets.set(key, {
        label: d.toLocaleDateString("en-US", { month: "short" }),
        sales: 0,
        purchase: 0,
        profit: 0,
      });
    }
    validSalesOrders.forEach((o) => {
      const d = new Date(o.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const b = buckets.get(key);
      if (b) {
        b.sales += o.totalAmount;
        b.profit += o.profit;
      }
    });
    purchasesInRange.forEach((p) => {
      const d = new Date(p.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const b = buckets.get(key);
      if (b) b.purchase += p.totalAmount;
    });
  } else {
    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(end);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      buckets.set(key, {
        label: formatDayLabel(d),
        sales: 0,
        purchase: 0,
        profit: 0,
      });
    }
    validSalesOrders.forEach((o) => {
      const key = new Date(o.createdAt).toISOString().slice(0, 10);
      const b = buckets.get(key);
      if (b) {
        b.sales += o.totalAmount;
        b.profit += o.profit;
      }
    });
    purchasesInRange.forEach((p) => {
      const key = new Date(p.createdAt).toISOString().slice(0, 10);
      const b = buckets.get(key);
      if (b) b.purchase += p.totalAmount;
    });
  }

  return {
    database: isDatabaseConnected() ? "postgresql" : "memory-fallback",
    branchId,
    range,
    kpis: {
      totalSales: Math.round(totalSales * 100) / 100,
      ordersCompleted: validSalesOrders.length,
      salesGrowthPercent: validSalesOrders.length > 0 ? 12 : 0,
      totalPurchase: Math.round(totalPurchase * 100) / 100,
      purchasesInvoiced: purchasesInRange.length,
      purchaseGrowthPercent: purchasesInRange.length > 0 ? 6 : 0,
      totalProfit: Math.round(totalProfit * 100) / 100,
      profitMarginPercent:
        totalSales > 0 ? Math.round((totalProfit / totalSales) * 100) : 0,
      profitGrowthPercent: totalProfit > 0 ? 9 : 0,
      customerDue: Math.round(customerDue * 100) / 100,
      outstandingInvoices: dueInvoices,
      totalPaid: Math.round(totalPaid * 100) / 100,
      stockValuation: Math.round(stockValuation * 100) / 100,
      productCount: products.length,
      totalStockPieces,
      lowStockCount,
    },
    counts: {
      quotations: quotations.length,
      returns: allOrders.filter((o) => o.status === "RETURNED").length,
      dealers: dealers.length,
      customers: customers.length,
      employees: employees.length,
      branches: branches.length,
    },
    chartSeries: Array.from(buckets.values()),
    branches,
    recentOrders: allOrders.slice(0, 6),
    lowStockProducts: products
      .filter((p) => p.stock <= p.lowStockThreshold)
      .slice(0, 5),
  };
}
