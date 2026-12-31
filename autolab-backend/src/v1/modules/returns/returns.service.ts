import { StockMovementType } from "@prisma/client";
import { randomUUID } from "node:crypto";
import {
  adjustProductStockDelta,
  findOrderByIdOrNumber,
  listProducts,
  listPurchases,
  listReturnedOrdersRaw,
  syncOrderReturnState,
  updatePurchaseStatusInStore,
} from "../core/core.service";

export type CustomerReturnStatus =
  | "RETURNED"
  | "PARTIAL_RETURN"
  | "PENDING"
  | "REJECTED";

export type RefundMethod =
  | "CASH"
  | "BANK"
  | "BKASH"
  | "NAGAD"
  | "DUE_ADJUSTMENT";

export type StockAdjustmentType =
  | "SUPPLIER_RETURN"
  | "DAMAGE"
  | "STOCK_ADD"
  | "STOCK_DEDUCT"
  | "AUDIT_CORRECTION";

export interface ReturnLineItem {
  productId: string;
  title: string;
  sku?: string;
  orderedQty: number;
  returnQty: number;
  unitPrice: number;
  buyingPrice: number;
  total: number;
  restoreStock: boolean;
}

export interface ReturnProcessorInfo {
  name: string;
  role: string;
  email: string;
}

export interface CustomerReturnRecord {
  _id: string;
  returnNo: string;
  orderId: string;
  orderNumber: string;
  branchId: string;
  customerName: string;
  customerPhone: string;
  channel: string;
  sourceLabel: string;
  processedByName: string;
  processedByRole: string;
  processedByEmail: string;
  orderCreatedBy: string;
  reason: string;
  reasonCode: string;
  status: CustomerReturnStatus;
  items: ReturnLineItem[];
  returnedItemCount: number;
  originalOrderAmount: number;
  returnAmount: number;
  refundMethod: RefundMethod;
  stockRestored: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierReturnRecord {
  _id: string;
  returnNo: string;
  type: StockAdjustmentType;
  branchId: string;
  purchaseId?: string;
  invoiceNo?: string;
  supplierName: string;
  supplierPhone: string;
  productId: string;
  productTitle: string;
  productSku: string;
  quantity: number;
  stockDelta: number;
  previousStock: number;
  newStock: number;
  unitCost: number;
  totalValue: number;
  reason: string;
  processedByName: string;
  processedByRole: string;
  processedByEmail: string;
  status: "COMPLETED" | "PENDING" | "CANCELLED";
  notes: string;
  createdAt: string;
  updatedAt: string;
}

const REASON_LABELS: Record<string, string> = {
  DEFECTIVE: "ত্রুটিপূর্ণ পণ্য (Defective product)",
  WRONG_ITEM: "ভুল পণ্য পাঠানো (Wrong item sent)",
  DAMAGED: "ক্ষতিগ্রস্ত প্যাকেজ (Damaged in transit)",
  CHANGED_MIND: "গ্রাহকের সিদ্ধান্ত পরিবর্তন (Changed mind)",
  NOT_FITTING: "মডেল মিলছে না (Fitment mismatch)",
  EXPIRED: "মেয়াদোত্তীর্ণ / পুরাতন (Expired / Old batch)",
  STOCK_MISMATCH: "স্টক গণনায় অমিল (Stock audit mismatch)",
  OTHER: "অন্যান্য (Other reason)",
};

const CHANNEL_SOURCE_LABELS: Record<string, string> = {
  pos: "Shop Counter / Local Sale",
  retail: "Shop Counter / Local Sale",
  website: "Website Online Order",
  apps: "Mobile App Order",
  dealer: "B2B Dealer Order",
  wholesale: "Wholesale Counter Sale",
};

const DEFAULT_PROCESSOR: ReturnProcessorInfo = {
  name: "Super Admin",
  role: "Super Admin",
  email: "admin@autolab.com.bd",
};

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

function isSameLocalDay(iso: string, refDate = new Date()): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return (
    d.getFullYear() === refDate.getFullYear() &&
    d.getMonth() === refDate.getMonth() &&
    d.getDate() === refDate.getDate()
  );
}

function isWithinDateRange(
  iso: string,
  dateFilter?: string,
  startDate?: string,
  endDate?: string
): boolean {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return true;

  if (startDate || endDate) {
    if (startDate) {
      const s = new Date(startDate);
      s.setHours(0, 0, 0, 0);
      if (dt < s) return false;
    }
    if (endDate) {
      const e = new Date(endDate);
      e.setHours(23, 59, 59, 999);
      if (dt > e) return false;
    }
    return true;
  }

  if (!dateFilter || dateFilter === "all") return true;

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  if (dateFilter === "today") {
    return dt >= startOfToday;
  }
  if (dateFilter === "yesterday") {
    const startOfYesterday = new Date(startOfToday);
    startOfYesterday.setDate(startOfYesterday.getDate() - 1);
    return dt >= startOfYesterday && dt < startOfToday;
  }
  if (dateFilter === "7d") {
    const start = new Date(startOfToday);
    start.setDate(start.getDate() - 6);
    return dt >= start;
  }
  if (dateFilter === "30d") {
    const start = new Date(startOfToday);
    start.setDate(start.getDate() - 29);
    return dt >= start;
  }
  return true;
}

function roundMoney(v: number): number {
  return Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
}

const CUSTOMER_RETURN_NOTE_PREFIX = "[RMA_META]:";

function serializeReturnNote(meta: {
  returnNo: string;
  reasonCode: string;
  reason: string;
  refundMethod: RefundMethod;
  processedByName: string;
  processedByRole: string;
  processedByEmail: string;
  notes: string;
}): string {
  return `${CUSTOMER_RETURN_NOTE_PREFIX}${JSON.stringify(meta)}`;
}

function parseReturnNote(notes: string): {
  returnNo?: string;
  reasonCode?: string;
  reason?: string;
  refundMethod?: RefundMethod;
  processedByName?: string;
  processedByRole?: string;
  processedByEmail?: string;
  notes?: string;
} | null {
  if (!notes) return null;
  const idx = notes.indexOf(CUSTOMER_RETURN_NOTE_PREFIX);
  if (idx === -1) return null;
  try {
    return JSON.parse(notes.slice(idx + CUSTOMER_RETURN_NOTE_PREFIX.length));
  } catch {
    return null;
  }
}

const customerReturnsMem: CustomerReturnRecord[] = [
  {
    _id: "rma-cust-1005",
    returnNo: "RMA-2026-1005",
    orderId: "ord-1005",
    orderNumber: "POS-1005",
    branchId: "branch-jashore",
    customerName: "Rashedul Karim",
    customerPhone: "01677889900",
    channel: "retail",
    sourceLabel: "Shop Counter / Local Sale",
    processedByName: "Super Admin",
    processedByRole: "Super Admin",
    processedByEmail: "admin@autolab.com.bd",
    orderCreatedBy: "Super Admin (Super Admin)",
    reasonCode: "DEFECTIVE",
    reason: REASON_LABELS.DEFECTIVE,
    status: "RETURNED",
    items: [
      {
        productId: "prd-1",
        title: "LOCK KIT SET TVS METRO NEW.M (SELF)",
        sku: "N8211780",
        orderedQty: 2,
        returnQty: 2,
        unitPrice: 1650,
        buyingPrice: 1388,
        total: 3300,
        restoreStock: true,
      },
    ],
    returnedItemCount: 2,
    originalOrderAmount: 3300,
    returnAmount: 3300,
    refundMethod: "CASH",
    stockRestored: true,
    notes: "Returned at counter; lock key cylinder stiff. Full cash refund issued and stock restored for inspection.",
    createdAt: daysAgoIso(14),
    updatedAt: daysAgoIso(14),
  },
];

const supplierReturnsMem: SupplierReturnRecord[] = [
  {
    _id: "rma-sup-201",
    returnNo: "PRN-2026-201",
    type: "SUPPLIER_RETURN",
    branchId: "branch-jashore",
    purchaseId: "pur-101",
    invoiceNo: "PUR-2026-01",
    supplierName: "TVS Genuine Parts BD",
    supplierPhone: "01710002211",
    productId: "prd-2",
    productTitle: "DISC BRAKE PAD SHOE (FRONT) TVS RTR",
    productSku: "N9111300",
    quantity: 4,
    stockDelta: -4,
    previousStock: 122,
    newStock: 118,
    unitCost: 430,
    totalValue: 1720,
    reason: REASON_LABELS.DEFECTIVE,
    processedByName: "Super Admin",
    processedByRole: "Super Admin",
    processedByEmail: "admin@autolab.com.bd",
    status: "COMPLETED",
    notes: "4 pairs had factory coating defect; returned to supplier for credit note.",
    createdAt: daysAgoIso(3),
    updatedAt: daysAgoIso(3),
  },
  {
    _id: "rma-sup-202",
    returnNo: "ADJ-2026-202",
    type: "DAMAGE",
    branchId: "branch-dhaka",
    supplierName: "Internal Warehouse Audit",
    supplierPhone: "",
    productId: "prd-3",
    productTitle: "BALL RACHER (SMALL) TVS METRO/RTR",
    productSku: "N4320300",
    quantity: 2,
    stockDelta: -2,
    previousStock: 5,
    newStock: 3,
    unitCost: 573.6,
    totalValue: 1147.2,
    reason: REASON_LABELS.DAMAGED,
    processedByName: "Tanvir Ahmed",
    processedByRole: "Branch Manager",
    processedByEmail: "tanvir@autolab.com.bd",
    status: "COMPLETED",
    notes: "Water damage discovered during shelf inspection at Mirpur Hub.",
    createdAt: daysAgoIso(6),
    updatedAt: daysAgoIso(6),
  },
];

async function getMergedCustomerReturns(): Promise<CustomerReturnRecord[]> {
  const returnedOrders = await listReturnedOrdersRaw();
  const knownOrderIds = new Set(customerReturnsMem.map((r) => r.orderId));
  const merged: CustomerReturnRecord[] = [...customerReturnsMem];

  for (const ord of returnedOrders) {
    if (knownOrderIds.has(ord._id)) continue;
    const meta = parseReturnNote(ord.notes || "");
    const itemCount = ord.items.reduce((sum, i) => sum + i.qty, 0);
    merged.push({
      _id: `rma-ord-${ord._id}`,
      returnNo: meta?.returnNo || `RMA-${ord.orderNumber}`,
      orderId: ord._id,
      orderNumber: ord.orderNumber,
      branchId: ord.branchId,
      customerName: ord.customerName,
      customerPhone: ord.customerPhone,
      channel: ord.channel,
      sourceLabel: CHANNEL_SOURCE_LABELS[ord.channel] || "Shop Counter / Local Sale",
      processedByName: meta?.processedByName || DEFAULT_PROCESSOR.name,
      processedByRole: meta?.processedByRole || DEFAULT_PROCESSOR.role,
      processedByEmail: meta?.processedByEmail || DEFAULT_PROCESSOR.email,
      orderCreatedBy: "Super Admin (Super Admin)",
      reasonCode: meta?.reasonCode || "DEFECTIVE",
      reason: meta?.reason || REASON_LABELS.DEFECTIVE,
      status: "RETURNED",
      items: ord.items.map((i) => ({
        productId: i.productId,
        title: i.title,
        orderedQty: i.qty,
        returnQty: i.qty,
        unitPrice: i.unitPrice,
        buyingPrice: i.buyingPrice,
        total: i.total,
        restoreStock: true,
      })),
      returnedItemCount: itemCount,
      originalOrderAmount: ord.totalAmount,
      returnAmount: ord.totalAmount,
      refundMethod: meta?.refundMethod || "CASH",
      stockRestored: true,
      notes: meta?.notes || "Marked returned from Sales & Orders",
      createdAt: ord.createdAt,
      updatedAt: ord.createdAt,
    });
  }

  return merged.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function getReturnsOverview(params: {
  branchId?: string;
  dateFilter?: string;
  startDate?: string;
  endDate?: string;
  q?: string;
}) {
  const { branchId = "all", dateFilter = "all", startDate, endDate, q } = params;
  const search = (q || "").trim().toLowerCase();

  const [allCustomerReturnsMerged] = await Promise.all([
    getMergedCustomerReturns(),
  ]);

  const branchCustomerReturns = allCustomerReturnsMerged.filter(
    (r) => !branchId || branchId === "all" || r.branchId === branchId
  );
  const branchSupplierReturns = supplierReturnsMem
    .filter((r) => !branchId || branchId === "all" || r.branchId === branchId)
    .sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

  const filterCustomer = (r: CustomerReturnRecord) => {
    if (!isWithinDateRange(r.createdAt, dateFilter, startDate, endDate)) {
      return false;
    }
    if (!search) return true;
    return (
      r.orderNumber.toLowerCase().includes(search) ||
      r.orderId.toLowerCase().includes(search) ||
      r.returnNo.toLowerCase().includes(search) ||
      r.customerName.toLowerCase().includes(search) ||
      r.customerPhone.toLowerCase().includes(search) ||
      r.processedByName.toLowerCase().includes(search) ||
      r.processedByEmail.toLowerCase().includes(search) ||
      r.reason.toLowerCase().includes(search) ||
      r.items.some((i) => i.title.toLowerCase().includes(search))
    );
  };

  const filterSupplier = (r: SupplierReturnRecord) => {
    if (!isWithinDateRange(r.createdAt, dateFilter, startDate, endDate)) {
      return false;
    }
    if (!search) return true;
    return (
      r.returnNo.toLowerCase().includes(search) ||
      (r.invoiceNo || "").toLowerCase().includes(search) ||
      r.supplierName.toLowerCase().includes(search) ||
      r.supplierPhone.toLowerCase().includes(search) ||
      r.productTitle.toLowerCase().includes(search) ||
      r.productSku.toLowerCase().includes(search) ||
      r.processedByName.toLowerCase().includes(search) ||
      r.reason.toLowerCase().includes(search)
    );
  };

  const customerReturns = branchCustomerReturns.filter(filterCustomer);
  const supplierReturns = branchSupplierReturns.filter(filterSupplier);

  return {
    counts: {
      customerReturns: branchCustomerReturns.length,
      supplierReturns: branchSupplierReturns.length,
    },
    customerKpis: {
      totalReturnedOrders: customerReturns.length,
      totalReturnValue: roundMoney(
        customerReturns.reduce((s, r) => s + r.returnAmount, 0)
      ),
      todaysReturns: branchCustomerReturns.filter((r) =>
        isSameLocalDay(r.createdAt)
      ).length,
    },
    supplierKpis: {
      totalAdjustments: supplierReturns.length,
      totalAdjustmentValue: roundMoney(
        supplierReturns.reduce((s, r) => s + r.totalValue, 0)
      ),
      todaysAdjustments: branchSupplierReturns.filter((r) =>
        isSameLocalDay(r.createdAt)
      ).length,
    },
    customerReturns,
    supplierReturns,
  };
}

export async function createCustomerReturn(input: {
  orderId: string;
  reasonCode?: string;
  reason?: string;
  refundMethod?: RefundMethod;
  notes?: string;
  restoreStock?: boolean;
  items?: Array<{
    productId: string;
    returnQty: number;
    restoreStock?: boolean;
  }>;
  returnAmount?: number;
  processor?: ReturnProcessorInfo;
}): Promise<CustomerReturnRecord> {
  const order = await findOrderByIdOrNumber(input.orderId);
  if (!order) {
    throw new Error("Order not found. Please select a valid order.");
  }

  // Prevent duplicate full return on an already-returned order
  const existingRecord = customerReturnsMem.find((r) => r.orderId === order._id);
  if (existingRecord && existingRecord.status === "RETURNED") {
    throw new Error(
      `Order ${order.orderNumber} already has a completed return (${existingRecord.returnNo}). You can edit it instead.`
    );
  }

  const defaultRestore = input.restoreStock !== false;
  const hasExplicitItems = Array.isArray(input.items) && input.items.length > 0;
  const itemOverrides = new Map(
    (input.items || []).map((i) => [i.productId, i])
  );

  const returnItems: ReturnLineItem[] = [];
  let totalOrderedQty = 0;
  let totalReturnQty = 0;

  for (const line of order.items) {
    totalOrderedQty += line.qty;
    const ov = itemOverrides.get(line.productId);
    const reqQty = hasExplicitItems
      ? ov
        ? Math.max(0, Math.min(line.qty, Math.trunc(ov.returnQty)))
        : 0
      : line.qty;
    if (reqQty <= 0) continue;
    totalReturnQty += reqQty;
    const restore = ov?.restoreStock ?? defaultRestore;
    returnItems.push({
      productId: line.productId,
      title: line.title,
      orderedQty: line.qty,
      returnQty: reqQty,
      unitPrice: line.unitPrice,
      buyingPrice: line.buyingPrice,
      total: roundMoney(line.unitPrice * reqQty),
      restoreStock: restore,
    });
  }

  if (returnItems.length === 0) {
    throw new Error("Please select at least one item with quantity greater than 0.");
  }

  const isFullReturn = totalReturnQty >= totalOrderedQty;
  const computedReturnAmount = roundMoney(
    returnItems.reduce((sum, i) => sum + i.total, 0)
  );
  // Pro-rate order discount for full/partial return unless explicit override passed
  const discountRatio =
    order.subtotal > 0 ? order.totalAmount / order.subtotal : 1;
  const defaultRefund = isFullReturn
    ? order.totalAmount
    : roundMoney(computedReturnAmount * discountRatio);
  const returnAmount =
    typeof input.returnAmount === "number" && Number.isFinite(input.returnAmount)
      ? roundMoney(Math.max(0, Math.min(order.totalAmount, input.returnAmount)))
      : defaultRefund;

  const reasonCode = input.reasonCode || "DEFECTIVE";
  const reason =
    input.reason?.trim() || REASON_LABELS[reasonCode] || REASON_LABELS.DEFECTIVE;
  const refundMethod: RefundMethod = input.refundMethod || "CASH";
  const processor = input.processor || DEFAULT_PROCESSOR;
  const returnNo = `RMA-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;

  // Restore inventory stock for items flagged with restoreStock (skip if order was already marked RETURNED)
  const shouldAdjustStock = order.status !== "RETURNED";
  let anyRestored = false;
  if (shouldAdjustStock) {
    for (const item of returnItems) {
      if (!item.restoreStock || !item.productId) continue;
      await adjustProductStockDelta(item.productId, item.returnQty, {
        type: StockMovementType.RETURN,
        referenceType: "ORDER",
        referenceId: order._id,
        branchId: order.branchId,
        note: `${returnNo} — Customer return for ${order.orderNumber} (${reasonCode})`,
      });
      anyRestored = true;
    }
  } else {
    anyRestored = returnItems.some((i) => i.restoreStock);
  }

  // Update order status & financials in DB / memory
  const serializedNotes = serializeReturnNote({
    returnNo,
    reasonCode,
    reason,
    refundMethod,
    processedByName: processor.name,
    processedByRole: processor.role,
    processedByEmail: processor.email,
    notes: input.notes?.trim() || "",
  });

  if (isFullReturn) {
    await syncOrderReturnState(order._id, {
      status: "RETURNED",
      dueAmount: 0,
      paidAmount: 0,
      profit: 0,
      notes: serializedNotes,
    });
  } else {
    const nextDue =
      refundMethod === "DUE_ADJUSTMENT"
        ? roundMoney(Math.max(0, order.dueAmount - returnAmount))
        : order.dueAmount;
    const costReturned = returnItems.reduce(
      (s, i) => s + i.buyingPrice * i.returnQty,
      0
    );
    const nextProfit = roundMoney(
      Math.max(0, order.profit - (returnAmount - costReturned))
    );
    await syncOrderReturnState(order._id, {
      dueAmount: nextDue,
      profit: nextProfit,
      notes: serializedNotes,
    });
  }

  const now = new Date().toISOString();
  const record: CustomerReturnRecord = {
    _id: `rma-cust-${randomUUID().slice(0, 8)}`,
    returnNo,
    orderId: order._id,
    orderNumber: order.orderNumber,
    branchId: order.branchId,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    channel: order.channel,
    sourceLabel:
      CHANNEL_SOURCE_LABELS[order.channel] || "Shop Counter / Local Sale",
    processedByName: processor.name,
    processedByRole: processor.role,
    processedByEmail: processor.email,
    orderCreatedBy: `${processor.name} (${processor.role})`,
    reasonCode,
    reason,
    status: isFullReturn ? "RETURNED" : "PARTIAL_RETURN",
    items: returnItems,
    returnedItemCount: totalReturnQty,
    originalOrderAmount: order.totalAmount,
    returnAmount,
    refundMethod,
    stockRestored: anyRestored,
    notes: input.notes?.trim() || "",
    createdAt: now,
    updatedAt: now,
  };

  customerReturnsMem.unshift(record);
  return record;
}

export async function updateCustomerReturn(
  id: string,
  patch: {
    reasonCode?: string;
    reason?: string;
    status?: CustomerReturnStatus;
    refundMethod?: RefundMethod;
    returnAmount?: number;
    notes?: string;
    processedByName?: string;
    processedByRole?: string;
    processedByEmail?: string;
  }
): Promise<CustomerReturnRecord | null> {
  // Check if record is synthesized from a returned order (id starts with "rma-ord-")
  let idx = customerReturnsMem.findIndex((r) => r._id === id);
  if (idx === -1 && id.startsWith("rma-ord-")) {
    const merged = await getMergedCustomerReturns();
    const synth = merged.find((r) => r._id === id);
    if (!synth) return null;
    customerReturnsMem.unshift(synth);
    idx = 0;
  }
  if (idx === -1) return null;

  const existing = customerReturnsMem[idx];
  const nextReasonCode = patch.reasonCode ?? existing.reasonCode;
  const nextReason =
    patch.reason?.trim() ||
    (patch.reasonCode ? REASON_LABELS[patch.reasonCode] : undefined) ||
    existing.reason;
  const nextStatus = patch.status ?? existing.status;
  const nextRefundMethod = patch.refundMethod ?? existing.refundMethod;
  const nextReturnAmount =
    typeof patch.returnAmount === "number" && Number.isFinite(patch.returnAmount)
      ? roundMoney(Math.max(0, Math.min(existing.originalOrderAmount, patch.returnAmount)))
      : existing.returnAmount;
  const nextNotes = patch.notes !== undefined ? patch.notes.trim() : existing.notes;
  const nextProcessorName = patch.processedByName?.trim() || existing.processedByName;
  const nextProcessorRole = patch.processedByRole?.trim() || existing.processedByRole;
  const nextProcessorEmail = patch.processedByEmail?.trim() || existing.processedByEmail;

  const updated: CustomerReturnRecord = {
    ...existing,
    reasonCode: nextReasonCode,
    reason: nextReason,
    status: nextStatus,
    refundMethod: nextRefundMethod,
    returnAmount: nextReturnAmount,
    notes: nextNotes,
    processedByName: nextProcessorName,
    processedByRole: nextProcessorRole,
    processedByEmail: nextProcessorEmail,
    updatedAt: new Date().toISOString(),
  };

  customerReturnsMem[idx] = updated;

  await syncOrderReturnState(existing.orderId, {
    status: nextStatus === "REJECTED" ? "COMPLETED" : nextStatus === "RETURNED" ? "RETURNED" : undefined,
    notes: serializeReturnNote({
      returnNo: updated.returnNo,
      reasonCode: updated.reasonCode,
      reason: updated.reason,
      refundMethod: updated.refundMethod,
      processedByName: updated.processedByName,
      processedByRole: updated.processedByRole,
      processedByEmail: updated.processedByEmail,
      notes: updated.notes,
    }),
  });

  return updated;
}

export async function deleteCustomerReturn(
  id: string,
  revertOrderAndStock = true
): Promise<{ deleted: boolean } | null> {
  const idx = customerReturnsMem.findIndex((r) => r._id === id);
  if (idx === -1) return null;
  const [removed] = customerReturnsMem.splice(idx, 1);

  if (revertOrderAndStock) {
    if (removed.stockRestored) {
      for (const item of removed.items) {
        if (!item.restoreStock || !item.productId) continue;
        await adjustProductStockDelta(item.productId, -item.returnQty, {
          type: StockMovementType.ADJUSTMENT,
          referenceType: "ORDER",
          referenceId: removed.orderId,
          branchId: removed.branchId,
          note: `Reverted return ${removed.returnNo}`,
          allowNegative: true,
        });
      }
    }
    await syncOrderReturnState(removed.orderId, {
      status: "COMPLETED",
      notes: "",
    });
  }

  return { deleted: true };
}

function getStockDelta(type: StockAdjustmentType, quantity: number): number {
  const qty = Math.max(1, Math.trunc(quantity));
  if (type === "STOCK_ADD") return qty;
  return -qty;
}

export async function createSupplierReturn(input: {
  type: StockAdjustmentType;
  branchId?: string;
  purchaseId?: string;
  supplierName?: string;
  supplierPhone?: string;
  productId: string;
  quantity: number;
  unitCost?: number;
  reasonCode?: string;
  reason?: string;
  notes?: string;
  markPurchaseCancelled?: boolean;
  processor?: ReturnProcessorInfo;
}): Promise<SupplierReturnRecord> {
  const qty = Math.max(1, Math.trunc(Number(input.quantity) || 0));
  if (!input.productId) {
    throw new Error("Please select a product.");
  }

  const [purchases, products] = await Promise.all([
    listPurchases(),
    listProducts(),
  ]);
  const linkedPurchase = input.purchaseId
    ? purchases.find((p) => p._id === input.purchaseId)
    : undefined;
  const targetProduct = products.find((p) => p._id === input.productId);
  if (!targetProduct) {
    throw new Error("Selected product was not found.");
  }

  const delta = getStockDelta(input.type, qty);
  const movementType =
    input.type === "DAMAGE"
      ? StockMovementType.DAMAGE
      : StockMovementType.ADJUSTMENT;

  const prefix =
    input.type === "SUPPLIER_RETURN"
      ? "PRN"
      : input.type === "DAMAGE"
        ? "DMG"
        : "ADJ";
  const returnNo = `${prefix}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;
  const reasonCode = input.reasonCode || (input.type === "DAMAGE" ? "DAMAGED" : input.type === "SUPPLIER_RETURN" ? "DEFECTIVE" : "STOCK_MISMATCH");
  const reason =
    input.reason?.trim() || REASON_LABELS[reasonCode] || REASON_LABELS.STOCK_MISMATCH;

  const adjusted = await adjustProductStockDelta(targetProduct._id, delta, {
    type: movementType,
    referenceType: input.purchaseId ? "PURCHASE" : "MANUAL",
    referenceId: input.purchaseId || returnNo,
    branchId: input.branchId || linkedPurchase?.branchId || targetProduct.branchId,
    note: `${returnNo} — ${input.type}: ${reason}`,
  });

  if (!adjusted) {
    throw new Error("Could not update stock for the selected product.");
  }

  if (input.markPurchaseCancelled && linkedPurchase) {
    await updatePurchaseStatusInStore(linkedPurchase._id, "CANCELLED");
  }

  const unitCost = roundMoney(
    typeof input.unitCost === "number" && input.unitCost >= 0
      ? input.unitCost
      : linkedPurchase?.unitCost ?? targetProduct.buyingPrice
  );
  const processor = input.processor || DEFAULT_PROCESSOR;
  const now = new Date().toISOString();

  const record: SupplierReturnRecord = {
    _id: `rma-sup-${randomUUID().slice(0, 8)}`,
    returnNo,
    type: input.type,
    branchId: input.branchId || linkedPurchase?.branchId || targetProduct.branchId,
    purchaseId: linkedPurchase?._id,
    invoiceNo: linkedPurchase?.invoiceNo,
    supplierName:
      input.supplierName?.trim() ||
      linkedPurchase?.supplierName ||
      (input.type === "SUPPLIER_RETURN"
        ? "Unknown Supplier"
        : "Internal Warehouse Audit"),
    supplierPhone: input.supplierPhone?.trim() || linkedPurchase?.supplierPhone || "",
    productId: adjusted.productId,
    productTitle: adjusted.title,
    productSku: adjusted.sku,
    quantity: qty,
    stockDelta: delta,
    previousStock: adjusted.previousStock,
    newStock: adjusted.newStock,
    unitCost,
    totalValue: roundMoney(unitCost * qty),
    reason,
    processedByName: processor.name,
    processedByRole: processor.role,
    processedByEmail: processor.email,
    status: "COMPLETED",
    notes: input.notes?.trim() || "",
    createdAt: now,
    updatedAt: now,
  };

  supplierReturnsMem.unshift(record);
  return record;
}

export async function updateSupplierReturn(
  id: string,
  patch: {
    supplierName?: string;
    supplierPhone?: string;
    reason?: string;
    status?: SupplierReturnRecord["status"];
    notes?: string;
    unitCost?: number;
  }
): Promise<SupplierReturnRecord | null> {
  const idx = supplierReturnsMem.findIndex((r) => r._id === id);
  if (idx === -1) return null;
  const existing = supplierReturnsMem[idx];
  const nextUnitCost =
    typeof patch.unitCost === "number" && Number.isFinite(patch.unitCost)
      ? roundMoney(Math.max(0, patch.unitCost))
      : existing.unitCost;

  const updated: SupplierReturnRecord = {
    ...existing,
    supplierName: patch.supplierName?.trim() || existing.supplierName,
    supplierPhone:
      patch.supplierPhone !== undefined
        ? patch.supplierPhone.trim()
        : existing.supplierPhone,
    reason: patch.reason?.trim() || existing.reason,
    status: patch.status ?? existing.status,
    notes: patch.notes !== undefined ? patch.notes.trim() : existing.notes,
    unitCost: nextUnitCost,
    totalValue: roundMoney(nextUnitCost * existing.quantity),
    updatedAt: new Date().toISOString(),
  };

  supplierReturnsMem[idx] = updated;
  return updated;
}

export async function deleteSupplierReturn(
  id: string,
  reverseStock = true
): Promise<{ deleted: boolean } | null> {
  const idx = supplierReturnsMem.findIndex((r) => r._id === id);
  if (idx === -1) return null;
  const [removed] = supplierReturnsMem.splice(idx, 1);

  if (reverseStock && removed.stockDelta !== 0 && removed.productId) {
    await adjustProductStockDelta(removed.productId, -removed.stockDelta, {
      type: StockMovementType.ADJUSTMENT,
      referenceType: "MANUAL",
      referenceId: removed.returnNo,
      branchId: removed.branchId,
      note: `Reversed adjustment ${removed.returnNo}`,
      allowNegative: true,
    });
  }

  return { deleted: true };
}
