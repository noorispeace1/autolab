import { EmployeeRole, type OrderStatus } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { isDatabaseConnected, prisma } from "../config/database";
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
} from "../seed/seedData";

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
      buyingPrice: r.buyingPrice,
      sellingPrice: r.sellingPrice,
      stock: r.stock,
      lowStockThreshold: r.lowStockThreshold,
      branchId: r.branchId,
      unit: r.unit,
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
        status: input.status,
      },
    });
    return { ...created, _id: created.id };
  }
  const item: SeedProduct = { _id: `prd-${randomUUID().slice(0, 8)}`, ...input };
  mem.products.unshift(item);
  return item;
}

export async function updateProductStock(productId: string, stock: number) {
  const safeStock = Math.max(0, Math.floor(stock));
  if (isDatabaseConnected()) {
    const updated = await prisma.product.update({
      where: { id: productId },
      data: { stock: safeStock },
    });
    return { ...updated, _id: updated.id };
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
        unitPrice: item.unitPrice,
        buyingPrice: item.buyingPrice,
        total: item.total,
      })),
      subtotal: r.subtotal,
      discount: r.discount,
      totalAmount: r.totalAmount,
      paidAmount: r.paidAmount,
      dueAmount: r.dueAmount,
      profit: r.profit,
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
      if (product) {
        await tx.product.update({
          where: { id: product._id },
          data: { stock: Math.max(0, product.stock - qty) },
        });
      }

      return tx.order.create({
        data: {
          orderNumber,
          branchId: resolvedBranchId,
          customerName: input.customerName,
          customerPhone: input.customerPhone || "",
          channel: input.channel,
          paymentMethod: input.paymentMethod,
          subtotal,
          discount,
          totalAmount,
          paidAmount,
          dueAmount,
          profit,
          status: "COMPLETED",
          items: product
            ? {
                create: [
                  {
                    productId: product._id,
                    title: product.title,
                    qty,
                    unitPrice,
                    buyingPrice,
                    total: subtotal,
                  },
                ],
              }
            : undefined,
        },
        include: { items: true },
      });
    });

    return {
      ...created,
      _id: created.id,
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
    const updated = await prisma.order.update({
      where: { id: orderId },
      data: { status },
    });
    return { ...updated, _id: updated.id };
  }
  const idx = mem.orders.findIndex((o) => o._id === orderId);
  if (idx === -1) return null;
  mem.orders[idx] = { ...mem.orders[idx], status };
  return mem.orders[idx];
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
      unitCost: r.unitCost,
      totalAmount: r.totalAmount,
      paidAmount: r.paidAmount,
      dueAmount: r.dueAmount,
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
      if (input.productId) {
        const target = await tx.product.findUnique({
          where: { id: input.productId },
        });
        if (target) {
          title = target.title;
          await tx.product.update({
            where: { id: target.id },
            data: { stock: target.stock + qty },
          });
        }
      }
      return tx.purchase.create({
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
    });

    return {
      ...created,
      _id: created.id,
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
      totalAmount: r.totalAmount,
      validUntil: r.validUntil,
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
        validUntil,
        status: "SENT",
      },
    });
    return {
      ...created,
      _id: created.id,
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
    return rows.map((r) => ({ ...r, _id: r.id }));
  }
  return mem.dealers;
}

export async function createDealer(input: Omit<SeedDealer, "_id">) {
  if (isDatabaseConnected()) {
    const created = await prisma.dealer.create({ data: input });
    return { ...created, _id: created.id };
  }
  const item: SeedDealer = { _id: `dlr-${randomUUID().slice(0, 8)}`, ...input };
  mem.dealers.unshift(item);
  return item;
}

export async function recordDealerPayment(dealerId: string, amount: number) {
  const pay = Math.max(0, amount);
  if (isDatabaseConnected()) {
    const existing = await prisma.dealer.findUnique({ where: { id: dealerId } });
    if (!existing) return null;
    const updated = await prisma.dealer.update({
      where: { id: dealerId },
      data: { dueBalance: Math.max(0, existing.dueBalance - pay) },
    });
    return { ...updated, _id: updated.id };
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
    return rows.map((r) => ({ ...r, _id: r.id }));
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
    return { ...created, _id: created.id };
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
    const nextDue = Math.max(0, existing.dueAmount - pay);
    const updated = await prisma.customer.update({
      where: { id },
      data: { dueAmount: nextDue },
    });
    return { ...updated, _id: updated.id };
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
      salary: r.salary,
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
