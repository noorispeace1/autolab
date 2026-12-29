"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Box,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  DollarSign,
  Eye,
  Minus,
  PackageX,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingCart,
  SquarePen,
  Trash2,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { adminApi } from "@/lib/admin-api";
import type {
  AdminBranch,
  AdminOrder,
  AdminProduct,
  AdminPurchase,
  CustomerReturnRecord,
  CustomerReturnStatus,
  RefundMethod,
  StockAdjustmentType,
  SupplierReturnRecord,
} from "@/types/admin";

interface OrderReturnsViewProps {
  branchId: string;
  branches: AdminBranch[];
  onBack: () => void;
  onDataChanged: () => void;
}

type ReturnTab = "customer" | "supplier";
type QuickDateFilter = "all" | "today" | "yesterday" | "7d" | "30d";

const QUICK_DATE_PILLS: Array<{ key: QuickDateFilter; label: string }> = [
  { key: "all", label: "All Returns (সব)" },
  { key: "today", label: "Today (আজ)" },
  { key: "yesterday", label: "Yesterday (গতকাল)" },
  { key: "7d", label: "Last 7 Days (৭ দিন)" },
  { key: "30d", label: "Last 30 Days (৩০ দিন)" },
];

const REASON_OPTIONS: Array<{ code: string; label: string }> = [
  { code: "DEFECTIVE", label: "ত্রুটিপূর্ণ পণ্য (Defective product)" },
  { code: "WRONG_ITEM", label: "ভুল পণ্য পাঠানো (Wrong item sent)" },
  { code: "DAMAGED", label: "ক্ষতিগ্রস্ত প্যাকেজ (Damaged in transit)" },
  { code: "NOT_FITTING", label: "মডেল মিলছে না (Fitment mismatch)" },
  { code: "CHANGED_MIND", label: "গ্রাহকের সিদ্ধান্ত পরিবর্তন (Changed mind)" },
  { code: "EXPIRED", label: "মেয়াদোত্তীর্ণ / পুরাতন (Expired / Old batch)" },
  { code: "STOCK_MISMATCH", label: "স্টক গণনায় অমিল (Stock audit mismatch)" },
  { code: "OTHER", label: "অন্যান্য (Other reason)" },
];

const REFUND_METHODS: Array<{ value: RefundMethod; label: string }> = [
  { value: "CASH", label: "Cash Refund (নগদ ফেরত)" },
  { value: "BKASH", label: "bKash (বিকাশ)" },
  { value: "NAGAD", label: "Nagad (নগদ মোবাইল)" },
  { value: "BANK", label: "Bank Transfer (ব্যাংক)" },
  { value: "DUE_ADJUSTMENT", label: "Due Adjustment (বকেয়া সমন্বয়)" },
];

const ADJUSTMENT_TYPES: Array<{
  value: StockAdjustmentType;
  label: string;
  direction: "in" | "out";
  badgeClass: string;
}> = [
  {
    value: "SUPPLIER_RETURN",
    label: "Supplier Return (সাপ্লায়ার ফেরত)",
    direction: "out",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  {
    value: "DAMAGE",
    label: "Damage / Wastage (ক্ষতিগ্রস্ত)",
    direction: "out",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
  {
    value: "STOCK_DEDUCT",
    label: "Stock Deduct (স্টক কর্তন)",
    direction: "out",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  {
    value: "STOCK_ADD",
    label: "Stock Add (স্টক যোগ)",
    direction: "in",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    value: "AUDIT_CORRECTION",
    label: "Audit Correction (অডিট সমন্বয়)",
    direction: "out",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
];

const CUSTOMER_STATUS_META: Record<
  CustomerReturnStatus,
  { label: string; badgeClass: string }
> = {
  RETURNED: {
    label: "RETURNED (সম্পূর্ণ ফেরত)",
    badgeClass: "bg-orange-50 text-orange-700 border-orange-200",
  },
  PARTIAL_RETURN: {
    label: "PARTIAL (আংশিক ফেরত)",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  PENDING: {
    label: "PENDING (অপেক্ষমাণ)",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  REJECTED: {
    label: "REJECTED (বাতিল)",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

const fmtBDT = (v: number) =>
  `৳${Number(v || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

const fmtTimestamp = (iso: string) => {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

function printVoucherHtml(title: string, htmlBody: string) {
  const w = window.open("", "_blank", "width=820,height=680");
  if (!w) {
    toast.error("Popup blocked. Please allow popups to print return slips.");
    return;
  }
  w.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    * { box-sizing: border-box; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; }
    body { margin: 0; padding: 28px; color: #0f172a; background: #fff; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #ea580c; padding-bottom: 16px; margin-bottom: 20px; }
    .brand h1 { margin: 0; font-size: 22px; color: #dc2626; letter-spacing: -0.5px; }
    .brand p { margin: 4px 0 0; font-size: 12px; color: #64748b; }
    .meta { text-align: right; font-size: 12px; color: #334155; }
    .meta strong { font-size: 14px; color: #0f172a; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 20px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; font-size: 12px; }
    .box h4 { margin: 0 0 6px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.6px; color: #64748b; }
    .box p { margin: 2px 0; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 12px; }
    th { background: #f1f5f9; text-align: left; padding: 9px 10px; border: 1px solid #e2e8f0; font-size: 11px; text-transform: uppercase; color: #475569; }
    td { padding: 9px 10px; border: 1px solid #e2e8f0; }
    .text-right { text-align: right; }
    .totals { margin-left: auto; width: 290px; font-size: 13px; }
    .totals .row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px dashed #e2e8f0; }
    .totals .grand { font-size: 16px; font-weight: 800; color: #ea580c; border-bottom: 2px solid #ea580c; padding: 8px 0; }
    .reason { margin: 16px 0; padding: 10px 14px; background: #fff7ed; border: 1px solid #fed7aa; border-radius: 8px; font-size: 12px; }
    .signatures { display: flex; justify-content: space-between; margin-top: 52px; font-size: 12px; color: #475569; }
    .sig { width: 200px; text-align: center; border-top: 1px solid #94a3b8; padding-top: 6px; }
    @media print { body { padding: 12px; } }
  </style>
</head>
<body>
  ${htmlBody}
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`);
  w.document.close();
}

export function OrderReturnsView({
  branchId,
  branches,
  onBack,
  onDataChanged,
}: OrderReturnsViewProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<ReturnTab>("customer");
  const [dateFilter, setDateFilter] = useState<QuickDateFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Dialog states
  const [createCustomerOpen, setCreateCustomerOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] =
    useState<CustomerReturnRecord | null>(null);
  const [viewingCustomerSlip, setViewingCustomerSlip] =
    useState<CustomerReturnRecord | null>(null);

  const [createSupplierOpen, setCreateSupplierOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] =
    useState<SupplierReturnRecord | null>(null);
  const [viewingSupplierSlip, setViewingSupplierSlip] =
    useState<SupplierReturnRecord | null>(null);

  // Queries
  const returnsQuery = useQuery({
    queryKey: [
      "admin",
      "returns",
      branchId,
      dateFilter,
      startDate,
      endDate,
      searchQuery,
    ],
    queryFn: () =>
      adminApi.getReturnsOverview({
        branchId,
        dateFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        q: searchQuery.trim() || undefined,
      }),
  });

  const ordersQuery = useQuery({
    queryKey: ["admin", "orders", branchId, "ALL"],
    queryFn: () => adminApi.getOrders(branchId, "ALL"),
    enabled: createCustomerOpen,
  });

  const productsQuery = useQuery({
    queryKey: ["admin", "products", branchId],
    queryFn: () => adminApi.getProducts(branchId),
    enabled: createSupplierOpen,
  });

  const purchasesQuery = useQuery({
    queryKey: ["admin", "purchases", branchId],
    queryFn: () => adminApi.getPurchases(branchId),
    enabled: createSupplierOpen,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "returns"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "purchases"] });
    onDataChanged();
  };

  // --- Create Customer Return Form State ---
  const [orderSearch, setOrderSearch] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [itemReturnQtys, setItemReturnQtys] = useState<Record<string, number>>(
    {}
  );
  const [itemRestoreFlags, setItemRestoreFlags] = useState<
    Record<string, boolean>
  >({});
  const [custReasonCode, setCustReasonCode] = useState("DEFECTIVE");
  const [custCustomReason, setCustCustomReason] = useState("");
  const [custRefundMethod, setCustRefundMethod] =
    useState<RefundMethod>("CASH");
  const [custReturnAmountOverride, setCustReturnAmountOverride] = useState("");
  const [custNotes, setCustNotes] = useState("");

  const eligibleOrders = useMemo(() => {
    const all = ordersQuery.data ?? [];
    const q = orderSearch.trim().toLowerCase();
    return all.filter((o) => {
      if (o.status === "CANCELLED" || o.status === "RETURNED") return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q)
      );
    });
  }, [ordersQuery.data, orderSearch]);

  const selectedOrder: AdminOrder | null = useMemo(() => {
    return (
      (ordersQuery.data ?? []).find((o) => o._id === selectedOrderId) ?? null
    );
  }, [ordersQuery.data, selectedOrderId]);

  const handleSelectOrder = (ord: AdminOrder) => {
    setSelectedOrderId(ord._id);
    const qtys: Record<string, number> = {};
    const restores: Record<string, boolean> = {};
    ord.items.forEach((item) => {
      qtys[item.productId] = item.qty;
      restores[item.productId] = true;
    });
    setItemReturnQtys(qtys);
    setItemRestoreFlags(restores);
    setCustReturnAmountOverride("");
  };

  const customerReturnCalc = useMemo(() => {
    if (!selectedOrder) {
      return {
        orderedQty: 0,
        returningQty: 0,
        restoreQty: 0,
        isFull: false,
        computedRefund: 0,
      };
    }
    let orderedQty = 0;
    let returningQty = 0;
    let restoreQty = 0;
    let lineSum = 0;
    for (const item of selectedOrder.items) {
      orderedQty += item.qty;
      const rq = Math.max(
        0,
        Math.min(item.qty, itemReturnQtys[item.productId] ?? 0)
      );
      returningQty += rq;
      if (itemRestoreFlags[item.productId] !== false) {
        restoreQty += rq;
      }
      lineSum += rq * item.unitPrice;
    }
    const isFull = returningQty >= orderedQty && orderedQty > 0;
    const discountRatio =
      selectedOrder.subtotal > 0
        ? selectedOrder.totalAmount / selectedOrder.subtotal
        : 1;
    const computedRefund = isFull
      ? selectedOrder.totalAmount
      : Math.round(lineSum * discountRatio * 100) / 100;
    return { orderedQty, returningQty, restoreQty, isFull, computedRefund };
  }, [selectedOrder, itemReturnQtys, itemRestoreFlags]);

  const resetCreateCustomerForm = () => {
    setOrderSearch("");
    setSelectedOrderId("");
    setItemReturnQtys({});
    setItemRestoreFlags({});
    setCustReasonCode("DEFECTIVE");
    setCustCustomReason("");
    setCustRefundMethod("CASH");
    setCustReturnAmountOverride("");
    setCustNotes("");
  };

  // --- Edit Customer Return Form State ---
  const [editCustReasonCode, setEditCustReasonCode] = useState("DEFECTIVE");
  const [editCustReason, setEditCustReason] = useState("");
  const [editCustStatus, setEditCustStatus] =
    useState<CustomerReturnStatus>("RETURNED");
  const [editCustRefundMethod, setEditCustRefundMethod] =
    useState<RefundMethod>("CASH");
  const [editCustAmount, setEditCustAmount] = useState("");
  const [editCustNotes, setEditCustNotes] = useState("");

  const openEditCustomer = (rec: CustomerReturnRecord) => {
    setEditingCustomer(rec);
    setEditCustReasonCode(rec.reasonCode || "DEFECTIVE");
    setEditCustReason(rec.reason || "");
    setEditCustStatus(rec.status);
    setEditCustRefundMethod(rec.refundMethod);
    setEditCustAmount(String(rec.returnAmount));
    setEditCustNotes(rec.notes || "");
  };

  // --- Create Supplier Return / Stock Adjustment Form State ---
  const [supType, setSupType] =
    useState<StockAdjustmentType>("SUPPLIER_RETURN");
  const [supPurchaseId, setSupPurchaseId] = useState("");
  const [supProductId, setSupProductId] = useState("");
  const [supSupplierName, setSupSupplierName] = useState("");
  const [supSupplierPhone, setSupSupplierPhone] = useState("");
  const [supQty, setSupQty] = useState("1");
  const [supUnitCost, setSupUnitCost] = useState("");
  const [supReasonCode, setSupReasonCode] = useState("DEFECTIVE");
  const [supCustomReason, setSupCustomReason] = useState("");
  const [supNotes, setSupNotes] = useState("");
  const [supMarkCancelled, setSupMarkCancelled] = useState(false);

  const selectedProduct: AdminProduct | null = useMemo(() => {
    return (
      (productsQuery.data ?? []).find((p) => p._id === supProductId) ?? null
    );
  }, [productsQuery.data, supProductId]);

  const supStockPreview = useMemo(() => {
    const qty = Math.max(0, Math.trunc(Number(supQty) || 0));
    const current = selectedProduct?.stock ?? 0;
    const isAdd = supType === "STOCK_ADD";
    const delta = isAdd ? qty : -qty;
    const next = current + delta;
    const insufficient = !isAdd && qty > current;
    const unitCost = Number(supUnitCost || selectedProduct?.buyingPrice || 0);
    return {
      qty,
      current,
      delta,
      next,
      insufficient,
      totalValue: Math.round(unitCost * qty * 100) / 100,
    };
  }, [supQty, supType, selectedProduct, supUnitCost]);

  const handleSelectPurchase = (purchaseId: string) => {
    setSupPurchaseId(purchaseId);
    const pur: AdminPurchase | undefined = (purchasesQuery.data ?? []).find(
      (p) => p._id === purchaseId
    );
    if (!pur) return;
    setSupSupplierName(pur.supplierName);
    setSupSupplierPhone(pur.supplierPhone || "");
    if (pur.productId) {
      setSupProductId(pur.productId);
    }
    setSupUnitCost(String(pur.unitCost));
    setSupQty(String(Math.min(1, pur.quantity)));
  };

  const resetCreateSupplierForm = () => {
    setSupType("SUPPLIER_RETURN");
    setSupPurchaseId("");
    setSupProductId("");
    setSupSupplierName("");
    setSupSupplierPhone("");
    setSupQty("1");
    setSupUnitCost("");
    setSupReasonCode("DEFECTIVE");
    setSupCustomReason("");
    setSupNotes("");
    setSupMarkCancelled(false);
  };

  // --- Edit Supplier Return Form State ---
  const [editSupSupplierName, setEditSupSupplierName] = useState("");
  const [editSupSupplierPhone, setEditSupSupplierPhone] = useState("");
  const [editSupReason, setEditSupReason] = useState("");
  const [editSupStatus, setEditSupStatus] =
    useState<SupplierReturnRecord["status"]>("COMPLETED");
  const [editSupUnitCost, setEditSupUnitCost] = useState("");
  const [editSupNotes, setEditSupNotes] = useState("");

  const openEditSupplier = (rec: SupplierReturnRecord) => {
    setEditingSupplier(rec);
    setEditSupSupplierName(rec.supplierName);
    setEditSupSupplierPhone(rec.supplierPhone || "");
    setEditSupReason(rec.reason);
    setEditSupStatus(rec.status);
    setEditSupUnitCost(String(rec.unitCost));
    setEditSupNotes(rec.notes || "");
  };

  // --- Mutations ---
  const createCustomerMutation = useMutation({
    mutationFn: () => {
      if (!selectedOrder) throw new Error("Please select an order to return.");
      const items = selectedOrder.items
        .map((item) => ({
          productId: item.productId,
          returnQty: Math.max(
            0,
            Math.min(item.qty, itemReturnQtys[item.productId] ?? 0)
          ),
          restoreStock: itemRestoreFlags[item.productId] !== false,
        }))
        .filter((i) => i.returnQty > 0);
      if (items.length === 0) {
        throw new Error("Select at least one item with return quantity > 0.");
      }
      const overrideVal =
        custReturnAmountOverride.trim() !== ""
          ? Number(custReturnAmountOverride)
          : undefined;
      return adminApi.createCustomerReturn({
        orderId: selectedOrder._id,
        reasonCode: custReasonCode,
        reason:
          custReasonCode === "OTHER" && custCustomReason.trim()
            ? custCustomReason.trim()
            : REASON_OPTIONS.find((r) => r.code === custReasonCode)?.label,
        refundMethod: custRefundMethod,
        notes: custNotes.trim(),
        returnAmount:
          overrideVal !== undefined && Number.isFinite(overrideVal)
            ? overrideVal
            : undefined,
        items,
      });
    },
    onSuccess: (created) => {
      toast.success(
        `Return ${created.returnNo} created for ${created.orderNumber}!`
      );
      setCreateCustomerOpen(false);
      resetCreateCustomerForm();
      invalidateAll();
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const updateCustomerMutation = useMutation({
    mutationFn: () => {
      if (!editingCustomer) throw new Error("No return selected");
      return adminApi.updateCustomerReturn(editingCustomer._id, {
        reasonCode: editCustReasonCode,
        reason:
          editCustReason.trim() ||
          REASON_OPTIONS.find((r) => r.code === editCustReasonCode)?.label,
        status: editCustStatus,
        refundMethod: editCustRefundMethod,
        returnAmount: Number(editCustAmount),
        notes: editCustNotes,
      });
    },
    onSuccess: () => {
      toast.success("Return record updated successfully.");
      setEditingCustomer(null);
      invalidateAll();
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const deleteCustomerMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteCustomerReturn(id, true),
    onSuccess: () => {
      toast.success("Return reverted and order/stock restored.");
      setEditingCustomer(null);
      invalidateAll();
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const createSupplierMutation = useMutation({
    mutationFn: () => {
      if (!supProductId) throw new Error("Please select a product.");
      if (supStockPreview.qty <= 0) {
        throw new Error("Quantity must be at least 1.");
      }
      if (supStockPreview.insufficient) {
        throw new Error(
          `Insufficient stock! Available: ${supStockPreview.current}, requested: ${supStockPreview.qty}.`
        );
      }
      return adminApi.createSupplierReturn({
        type: supType,
        branchId:
          branchId !== "all"
            ? branchId
            : selectedProduct?.branchId || branches[0]?._id,
        purchaseId: supPurchaseId || undefined,
        supplierName: supSupplierName.trim() || undefined,
        supplierPhone: supSupplierPhone.trim() || undefined,
        productId: supProductId,
        quantity: supStockPreview.qty,
        unitCost:
          supUnitCost.trim() !== "" ? Number(supUnitCost) : undefined,
        reasonCode: supReasonCode,
        reason:
          supReasonCode === "OTHER" && supCustomReason.trim()
            ? supCustomReason.trim()
            : REASON_OPTIONS.find((r) => r.code === supReasonCode)?.label,
        notes: supNotes.trim(),
        markPurchaseCancelled: supMarkCancelled,
      });
    },
    onSuccess: (created) => {
      toast.success(
        `${created.returnNo} saved! Stock updated: ${created.previousStock} → ${created.newStock}`
      );
      setCreateSupplierOpen(false);
      resetCreateSupplierForm();
      invalidateAll();
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const updateSupplierMutation = useMutation({
    mutationFn: () => {
      if (!editingSupplier) throw new Error("No record selected");
      return adminApi.updateSupplierReturn(editingSupplier._id, {
        supplierName: editSupSupplierName,
        supplierPhone: editSupSupplierPhone,
        reason: editSupReason,
        status: editSupStatus,
        unitCost: Number(editSupUnitCost),
        notes: editSupNotes,
      });
    },
    onSuccess: () => {
      toast.success("Supplier return / adjustment updated.");
      setEditingSupplier(null);
      invalidateAll();
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const deleteSupplierMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteSupplierReturn(id, true),
    onSuccess: () => {
      toast.success("Adjustment deleted and stock reversed.");
      setEditingSupplier(null);
      invalidateAll();
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(text);
      toast.success(`Copied ${text}`);
      setTimeout(() => setCopiedId((prev) => (prev === text ? null : prev)), 1500);
    } catch {
      toast.error("Unable to copy to clipboard");
    }
  };

  const handlePrintCustomerSlip = (rec: CustomerReturnRecord) => {
    const branchName =
      branches.find((b) => b._id === rec.branchId)?.name || "AutoLab Main Branch";
    const rows = rec.items
      .map(
        (item, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${item.title}</td>
        <td class="text-right">${item.orderedQty}</td>
        <td class="text-right"><strong>${item.returnQty}</strong></td>
        <td class="text-right">${fmtBDT(item.unitPrice)}</td>
        <td class="text-right">${item.restoreStock ? "Restored" : "No Restock"}</td>
        <td class="text-right"><strong>${fmtBDT(item.total)}</strong></td>
      </tr>`
      )
      .join("");

    printVoucherHtml(
      `Return Slip - ${rec.returnNo}`,
      `
      <div class="header">
        <div class="brand">
          <h1>AUTOLAB</h1>
          <p>${branchName} • Customer Return & RMA Voucher</p>
        </div>
        <div class="meta">
          <div>Return No: <strong>${rec.returnNo}</strong></div>
          <div>Order ID: <strong>#${rec.orderNumber}</strong></div>
          <div>Date: ${fmtTimestamp(rec.createdAt)}</div>
          <div>Status: <strong>${rec.status}</strong></div>
        </div>
      </div>
      <div class="grid">
        <div class="box">
          <h4>Customer Information (গ্রাহকের তথ্য)</h4>
          <p><strong>${rec.customerName}</strong></p>
          <p>Phone: ${rec.customerPhone || "N/A"}</p>
          <p>Channel: ${rec.sourceLabel}</p>
        </div>
        <div class="box">
          <h4>Processed By (রিটার্ন গ্রহণ করেছেন)</h4>
          <p><strong>${rec.processedByName}</strong> (${rec.processedByRole})</p>
          <p>Email: ${rec.processedByEmail}</p>
          <p>Order Created By: ${rec.orderCreatedBy}</p>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Product Title</th>
            <th class="text-right">Ordered</th>
            <th class="text-right">Returned</th>
            <th class="text-right">Unit Price</th>
            <th class="text-right">Inventory</th>
            <th class="text-right">Total</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="reason">
        <strong>Return Reason (রিটার্নের কারণ):</strong> ${rec.reason}<br/>
        <strong>Refund Method:</strong> ${rec.refundMethod}
        ${rec.notes ? `<br/><strong>Notes:</strong> ${rec.notes}` : ""}
      </div>
      <div class="totals">
        <div class="row"><span>Original Order Value</span><span>${fmtBDT(rec.originalOrderAmount)}</span></div>
        <div class="row"><span>Total Items Returned</span><span>${rec.returnedItemCount} Pcs</span></div>
        <div class="row grand"><span>Total Refund Value</span><span>${fmtBDT(rec.returnAmount)}</span></div>
      </div>
      <div class="signatures">
        <div class="sig">Customer Signature</div>
        <div class="sig">Authorized By (${rec.processedByName})</div>
      </div>
      `
    );
  };

  const handlePrintSupplierSlip = (rec: SupplierReturnRecord) => {
    const branchName =
      branches.find((b) => b._id === rec.branchId)?.name || "AutoLab Main Branch";
    printVoucherHtml(
      `Stock Adjustment Voucher - ${rec.returnNo}`,
      `
      <div class="header">
        <div class="brand">
          <h1>AUTOLAB</h1>
          <p>${branchName} • Supplier Return & Stock Adjustment Voucher</p>
        </div>
        <div class="meta">
          <div>Voucher No: <strong>${rec.returnNo}</strong></div>
          <div>Type: <strong>${rec.type.replace("_", " ")}</strong></div>
          <div>Date: ${fmtTimestamp(rec.createdAt)}</div>
          <div>Status: <strong>${rec.status}</strong></div>
        </div>
      </div>
      <div class="grid">
        <div class="box">
          <h4>Supplier / Source</h4>
          <p><strong>${rec.supplierName}</strong></p>
          <p>Phone: ${rec.supplierPhone || "N/A"}</p>
          ${rec.invoiceNo ? `<p>Invoice Ref: <strong>${rec.invoiceNo}</strong></p>` : ""}
        </div>
        <div class="box">
          <h4>Processed By</h4>
          <p><strong>${rec.processedByName}</strong> (${rec.processedByRole})</p>
          <p>Email: ${rec.processedByEmail}</p>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Product</th>
            <th>SKU</th>
            <th class="text-right">Qty</th>
            <th class="text-right">Prev Stock</th>
            <th class="text-right">New Stock</th>
            <th class="text-right">Unit Cost</th>
            <th class="text-right">Value</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>${rec.productTitle}</strong></td>
            <td>${rec.productSku}</td>
            <td class="text-right">${rec.stockDelta > 0 ? `+${rec.stockDelta}` : rec.stockDelta}</td>
            <td class="text-right">${rec.previousStock}</td>
            <td class="text-right"><strong>${rec.newStock}</strong></td>
            <td class="text-right">${fmtBDT(rec.unitCost)}</td>
            <td class="text-right"><strong>${fmtBDT(rec.totalValue)}</strong></td>
          </tr>
        </tbody>
      </table>
      <div class="reason">
        <strong>Reason:</strong> ${rec.reason}
        ${rec.notes ? `<br/><strong>Notes:</strong> ${rec.notes}` : ""}
      </div>
      <div class="signatures">
        <div class="sig">Supplier / Storekeeper</div>
        <div class="sig">Authorized By (${rec.processedByName})</div>
      </div>
      `
    );
  };

  const data = returnsQuery.data;
  const customerReturns = data?.customerReturns ?? [];
  const supplierReturns = data?.supplierReturns ?? [];
  const counts = data?.counts ?? { customerReturns: 0, supplierReturns: 0 };
  const hasFilters =
    dateFilter !== "all" ||
    searchQuery.trim() !== "" ||
    startDate !== "" ||
    endDate !== "";

  const clearFilters = () => {
    setDateFilter("all");
    setSearchQuery("");
    setStartDate("");
    setEndDate("");
  };

  const kpiCards =
    activeTab === "customer"
      ? [
          {
            label: "TOTAL RETURNED ORDERS",
            value: String(data?.customerKpis.totalReturnedOrders ?? 0),
            subtitle: "সবগুলো রেকর্ডকৃত রিটার্ন অর্ডার",
            icon: <PackageX className="w-5 h-5 text-orange-600" />,
            iconWrap: "bg-orange-50 border-orange-200",
          },
          {
            label: "TOTAL RETURN VALUE",
            value: fmtBDT(data?.customerKpis.totalReturnValue ?? 0),
            subtitle: "মোট রিফান্ড / রিটার্ন মূল্য",
            icon: <DollarSign className="w-5 h-5 text-amber-600" />,
            iconWrap: "bg-amber-50 border-amber-200",
            labelClass: "text-amber-600",
          },
          {
            label: "TODAY'S RETURNS",
            value: String(data?.customerKpis.todaysReturns ?? 0),
            subtitle: "আজকের প্রক্রিয়াকৃত রিটার্ন",
            icon: <Clock className="w-5 h-5 text-rose-600" />,
            iconWrap: "bg-rose-50 border-rose-200",
            labelClass: "text-rose-600",
          },
        ]
      : [
          {
            label: "SUPPLIER RETURNS & ADJUSTS",
            value: String(data?.supplierKpis.totalAdjustments ?? 0),
            subtitle: "সবগুলো ক্রয় ফেরত ও স্টক সমন্বয়",
            icon: <Building2 className="w-5 h-5 text-indigo-600" />,
            iconWrap: "bg-indigo-50 border-indigo-200",
          },
          {
            label: "TOTAL ADJUSTMENT VALUE",
            value: fmtBDT(data?.supplierKpis.totalAdjustmentValue ?? 0),
            subtitle: "মোট ফেরত / স্টক সমন্বয় মূল্য",
            icon: <DollarSign className="w-5 h-5 text-amber-600" />,
            iconWrap: "bg-amber-50 border-amber-200",
            labelClass: "text-amber-600",
          },
          {
            label: "TODAY'S ADJUSTMENTS",
            value: String(data?.supplierKpis.todaysAdjustments ?? 0),
            subtitle: "আজকের স্টক সমন্বয় রেকর্ড",
            icon: <Clock className="w-5 h-5 text-rose-600" />,
            iconWrap: "bg-rose-50 border-rose-200",
            labelClass: "text-rose-600",
          },
        ];

  if (createCustomerOpen) {
    const finalRefundAmount =
      custReturnAmountOverride.trim() !== ""
        ? Math.max(0, Number(custReturnAmountOverride) || 0)
        : customerReturnCalc.computedRefund;

    const selectedItems = selectedOrder
      ? selectedOrder.items
          .map((item) => ({
            ...item,
            rQty: itemReturnQtys[item.productId] ?? 0,
            restore: itemRestoreFlags[item.productId] !== false,
          }))
          .filter((item) => item.rQty > 0)
      : [];

    const activeRefundTab: "CASH" | "DUE_ADJUSTMENT" | "REPLACEMENT" =
      custRefundMethod === "DUE_ADJUSTMENT"
        ? "DUE_ADJUSTMENT"
        : custReturnAmountOverride === "0" && selectedItems.length > 0
          ? "REPLACEMENT"
          : "CASH";

    const orderDateLabel = (iso: string) => {
      const dt = new Date(iso);
      if (Number.isNaN(dt.getTime())) return iso;
      return dt.toLocaleDateString("en-US", {
        month: "numeric",
        day: "numeric",
        year: "numeric",
      });
    };

    const statusBadgeClass = (status: AdminOrder["status"]) => {
      if (status === "RETURNED")
        return "bg-rose-50 text-rose-600 border-rose-200";
      if (status === "COMPLETED")
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      if (status === "PROCESSING")
        return "bg-blue-50 text-blue-700 border-blue-200";
      return "bg-slate-100 text-slate-600 border-slate-200";
    };

    return (
      <div className="space-y-4">
        {/* Top Header Card */}
        <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Back to returns list"
              onClick={() => {
                setCreateCustomerOpen(false);
                resetCreateCustomerForm();
              }}
              className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer transition"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="w-11 h-11 rounded-2xl bg-orange-50 border border-orange-200 text-orange-600 flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Customer Sale Return (গ্রাহক বিক্রয় রিটার্ন ও রিভার্স পিওএস)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                গ্রাহকের বিক্রিত মালামাল ফেরত গ্রহণ, পণ্যের অবস্থা যাচাই, রিফান্ড/স্টোর ক্রেডিট
                সমন্বয় ও স্টক রিস্টোর
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCreateCustomerOpen(false);
                resetCreateCustomerForm();
              }}
              className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer transition"
            >
              সব রিটার্ন তালিকা
            </button>
            <button
              type="button"
              onClick={() => {
                setCreateCustomerOpen(false);
                resetCreateCustomerForm();
                setActiveTab("supplier");
                setCreateSupplierOpen(true);
              }}
              className="h-9 px-3.5 rounded-xl border border-orange-200 bg-orange-50/70 hover:bg-orange-100/80 text-orange-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <span>সাপ্লায়ার রিটার্ন পেজ</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* Main 2-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Column: Order Selection & Items */}
          <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                <Box className="w-4 h-4" />
              </div>
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-tight">
                ১. মূল সেলস অর্ডার নির্বাচন করুন (SELECT SALES ORDER)
              </h3>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="অর্ডার নম্বর, কাস্টমারের নাম বা ফোন নম্বর দিয়ে খুঁজুন..."
                className="pl-10 h-11 rounded-xl border-slate-200 bg-slate-50/50 focus:bg-white text-xs"
              />
            </div>

            {/* Order List */}
            <div className="max-h-[340px] overflow-y-auto space-y-2.5 pr-1">
              {ordersQuery.isPending ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  অর্ডার লোড হচ্ছে...
                </div>
              ) : eligibleOrders.length === 0 ? (
                <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
                  কোনো উপযুক্ত সেলস অর্ডার পাওয়া যায়নি।
                </div>
              ) : (
                eligibleOrders.map((ord) => {
                  const active = ord._id === selectedOrderId;
                  return (
                    <button
                      key={ord._id}
                      type="button"
                      onClick={() => handleSelectOrder(ord)}
                      className={`w-full rounded-xl border p-3.5 text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                        active
                          ? "border-orange-400 bg-orange-50/60 ring-2 ring-orange-500/10"
                          : "border-slate-200/80 bg-white hover:border-orange-200 hover:bg-slate-50/60"
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-extrabold text-slate-900">
                            ##{ord.orderNumber}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase ${statusBadgeClass(
                              ord.status
                            )}`}
                          >
                            {ord.status}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-700 truncate">
                          {ord.customerName} • {ord.customerPhone || "No phone"}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {orderDateLabel(ord.createdAt)} • {ord.items.length}{" "}
                          items
                        </p>
                      </div>

                      <div className="text-right shrink-0 space-y-1">
                        <p className="text-sm font-black text-slate-900 tabular-nums">
                          {fmtBDT(ord.totalAmount)}
                        </p>
                        <span className="text-[11px] font-bold text-orange-600 inline-flex items-center gap-1">
                          {active ? "সিলেক্টেড ✓" : "সিলেক্ট করুন →"}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Selected Order Items Table */}
            {selectedOrder ? (
              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold text-slate-800">
                    ২. ফেরতযোগ্য পণ্যসমূহ (#{selectedOrder.orderNumber})
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const allMax: Record<string, number> = {};
                      for (const item of selectedOrder.items) {
                        allMax[item.productId] = item.qty;
                      }
                      setItemReturnQtys(allMax);
                    }}
                    className="text-[11px] font-bold text-orange-600 hover:underline cursor-pointer"
                  >
                    সব পণ্য সিলেক্ট করুন
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2 text-left">Product</th>
                          <th className="px-2 py-2 text-center">Ordered</th>
                          <th className="px-2 py-2 text-center">Return Qty</th>
                          <th className="px-2 py-2 text-center">Restock?</th>
                          <th className="px-3 py-2 text-right">Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedOrder.items.map((item) => {
                          const rQty = itemReturnQtys[item.productId] ?? 0;
                          const restore =
                            itemRestoreFlags[item.productId] !== false;
                          return (
                            <tr key={item.productId}>
                              <td className="px-3 py-2.5">
                                <p className="font-semibold text-slate-900">
                                  {item.title}
                                </p>
                                <p className="text-[10px] text-slate-500">
                                  Unit: {fmtBDT(item.unitPrice)}
                                </p>
                              </td>
                              <td className="px-2 py-2.5 text-center font-bold">
                                {item.qty}
                              </td>
                              <td className="px-2 py-2.5">
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setItemReturnQtys((prev) => ({
                                        ...prev,
                                        [item.productId]: Math.max(0, rQty - 1),
                                      }))
                                    }
                                    className="w-6 h-6 rounded border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="w-7 text-center font-bold tabular-nums">
                                    {rQty}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setItemReturnQtys((prev) => ({
                                        ...prev,
                                        [item.productId]: Math.min(
                                          item.qty,
                                          rQty + 1
                                        ),
                                      }))
                                    }
                                    className="w-6 h-6 rounded border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              </td>
                              <td className="px-2 py-2.5 text-center">
                                <input
                                  type="checkbox"
                                  checked={restore}
                                  onChange={(e) =>
                                    setItemRestoreFlags((prev) => ({
                                      ...prev,
                                      [item.productId]: e.target.checked,
                                    }))
                                  }
                                  className="w-4 h-4 accent-orange-600 cursor-pointer"
                                />
                              </td>
                              <td className="px-3 py-2.5 text-right font-bold text-slate-900 tabular-nums">
                                {fmtBDT(rQty * item.unitPrice)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          {/* Right Column: Return Basket & Checkout */}
          <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <div className="w-8 h-8 rounded-xl bg-orange-50 border border-orange-200 text-orange-600 flex items-center justify-center shrink-0">
                <RotateCcw className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">
                রিটার্ন বাস্কেট ({customerReturnCalc.returningQty} টি আইটেম)
              </h3>
            </div>

            {/* Basket Items / Empty State */}
            {selectedItems.length === 0 ? (
              <div className="py-8 text-center space-y-1.5 border-b border-slate-100">
                <Box className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-500">
                  কোন পণ্য এখনও রিটার্ন বাস্কেটে যুক্ত হয়নি
                </p>
                <p className="text-[11px] text-slate-400">
                  বাম পাশের অর্ডার থেকে পণ্য যোগ করুন
                </p>
              </div>
            ) : (
              <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 border-b border-slate-100 pb-2">
                {selectedItems.map((item) => (
                  <div
                    key={item.productId}
                    className="py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 truncate">
                        {item.title}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {item.rQty} × {fmtBDT(item.unitPrice)}{" "}
                        {item.restore ? "• স্টকে ফিরবে" : "• ড্যামেজ/রিস্টক নয়"}
                      </p>
                    </div>
                    <span className="font-extrabold text-slate-900 tabular-nums shrink-0">
                      {fmtBDT(item.rQty * item.unitPrice)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Reason */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">
                রিটার্নের কারণ (Return Reason) *
              </label>
              <select
                value={custReasonCode}
                onChange={(e) => setCustReasonCode(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-800 bg-white cursor-pointer"
              >
                {REASON_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {custReasonCode === "OTHER" ? (
              <Input
                value={custCustomReason}
                onChange={(e) => setCustCustomReason(e.target.value)}
                placeholder="রিটার্নের কারণ লিখুন..."
                className="h-9 rounded-xl text-xs"
              />
            ) : null}

            {/* Refund Method Segmented Buttons */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">
                রিফান্ড / এডজাস্টমেন্ট মেথড (Refund Method) *
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCustRefundMethod("CASH");
                    if (custReturnAmountOverride === "0") {
                      setCustReturnAmountOverride("");
                    }
                  }}
                  className={`h-11 px-2 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                    activeRefundTab === "CASH"
                      ? "bg-orange-600 border-orange-600 text-white shadow-sm"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  নগদ / MFS
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustRefundMethod("DUE_ADJUSTMENT");
                    if (custReturnAmountOverride === "0") {
                      setCustReturnAmountOverride("");
                    }
                  }}
                  className={`h-11 px-2 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                    activeRefundTab === "DUE_ADJUSTMENT"
                      ? "bg-orange-600 border-orange-600 text-white shadow-sm"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  স্টোর ক্রেডিট
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustRefundMethod("BANK");
                    setCustReturnAmountOverride("0");
                  }}
                  className={`h-11 px-2 rounded-xl border text-[11px] font-bold transition cursor-pointer leading-tight ${
                    activeRefundTab === "REPLACEMENT"
                      ? "bg-orange-600 border-orange-600 text-white shadow-sm"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  রিপ্লেসমেন্ট / নো রিফান্ড
                </button>
              </div>
            </div>

            {/* Refund Amount */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700">
                  রিফান্ডের টাকার পরিমাণ (Refund Amount):
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setCustReturnAmountOverride(
                      String(customerReturnCalc.computedRefund)
                    )
                  }
                  className="text-[11px] font-bold text-orange-600 hover:underline cursor-pointer"
                >
                  মোট মান সেট করুন
                </button>
              </div>
              <Input
                type="number"
                min={0}
                value={
                  custReturnAmountOverride !== ""
                    ? custReturnAmountOverride
                    : String(customerReturnCalc.computedRefund)
                }
                onChange={(e) => setCustReturnAmountOverride(e.target.value)}
                className="h-10 rounded-xl border-slate-200 text-sm font-extrabold text-slate-900 tabular-nums"
              />
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">
                নোট বা অতিরিক্ত মন্তব্য (Optional)
              </label>
              <textarea
                rows={2}
                value={custNotes}
                onChange={(e) => setCustNotes(e.target.value)}
                placeholder="রিটার্নের কারণ বা কাস্টমার স্টেটমেন্ট লিখুন..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-orange-400 resize-none"
              />
            </div>

            {/* Summary Totals */}
            <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
              <div className="flex items-center justify-between text-slate-500">
                <span>মোট রিটার্ন পরিমাণ:</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {customerReturnCalc.returningQty} পিস
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">মোট রিটার্ন মূল্য:</span>
                <span className="font-black text-slate-900 tabular-nums">
                  {fmtBDT(customerReturnCalc.computedRefund)}
                </span>
              </div>

              <div className="rounded-xl bg-orange-50/80 border border-orange-200 px-4 py-3 flex items-center justify-between">
                <span className="text-xs font-extrabold text-orange-800">
                  চূড়ান্ত রিফান্ড পরিমাণ:
                </span>
                <span className="text-base font-black text-orange-700 tabular-nums">
                  {fmtBDT(finalRefundAmount)}
                </span>
              </div>
            </div>

            {/* Submit Button */}
            <Button
              type="button"
              disabled={
                !selectedOrder ||
                customerReturnCalc.returningQty === 0 ||
                createCustomerMutation.isPending
              }
              onClick={() => createCustomerMutation.mutate()}
              className="w-full h-11 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white font-bold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {createCustomerMutation.isPending
                  ? "প্রসেস হচ্ছে..."
                  : "কনফার্ম ও রিটার্ন সম্পন্ন করুন (Process Return)"}
              </span>
            </Button>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Segmented Tab Switcher */}
      <div className="bg-slate-200/70 border border-slate-200 rounded-2xl p-1.5 grid grid-cols-1 md:grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => setActiveTab("customer")}
          className={`flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
            activeTab === "customer"
              ? "bg-white text-orange-600 shadow-sm border border-orange-100"
              : "text-slate-700 hover:bg-white/50"
          }`}
        >
          <ShoppingCart className="w-4 h-4 shrink-0" />
          <span className="truncate">
            Customer Sale Returns (গ্রাহক বিক্রয় রিটার্ন)
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-extrabold shrink-0 ${
              activeTab === "customer"
                ? "bg-amber-100 text-amber-800"
                : "bg-slate-300/70 text-slate-700"
            }`}
          >
            {counts.customerReturns}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("supplier")}
          className={`flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
            activeTab === "supplier"
              ? "bg-white text-indigo-700 shadow-sm border border-indigo-100"
              : "text-slate-700 hover:bg-white/50"
          }`}
        >
          <Building2 className="w-4 h-4 shrink-0" />
          <span className="truncate">
            Supplier Purchase Returns &amp; Stock Adjustment (সাপ্লায়ার ক্রয় ফেরত ও স্টক সমন্বয়)
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-extrabold shrink-0 ${
              activeTab === "supplier"
                ? "bg-indigo-100 text-indigo-800"
                : "bg-slate-300/70 text-slate-700"
            }`}
          >
            {counts.supplierReturns}
          </span>
        </button>
      </div>

      {/* Main Page Header Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to dashboard"
            className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div
            className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
              activeTab === "customer"
                ? "bg-orange-50 border-orange-200 text-orange-600"
                : "bg-indigo-50 border-indigo-200 text-indigo-600"
            }`}
          >
            {activeTab === "customer" ? (
              <RotateCcw className="w-5 h-5" />
            ) : (
              <Building2 className="w-5 h-5" />
            )}
          </div>

          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight truncate">
              {activeTab === "customer"
                ? "Order Returns & RMA (পণ্য রিটার্ন ব্যবস্থাপনা)"
                : "Supplier Returns & Stock Adjustment (ক্রয় ফেরত ও স্টক সমন্বয়)"}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {activeTab === "customer"
                ? "View returned orders, track who accepted the return, restore stock & generate return vouchers"
                : "Return items to suppliers, record damaged stock, adjust inventory & generate vouchers"}
            </p>
          </div>
        </div>

        <Button
          type="button"
          onClick={() => {
            if (activeTab === "customer") {
              resetCreateCustomerForm();
              setCreateCustomerOpen(true);
            } else {
              resetCreateSupplierForm();
              setCreateSupplierOpen(true);
            }
          }}
          className={`h-11 px-5 rounded-xl text-white font-bold shadow-sm cursor-pointer shrink-0 ${
            activeTab === "customer"
              ? "bg-orange-500 hover:bg-orange-600"
              : "bg-indigo-600 hover:bg-indigo-700"
          }`}
        >
          <Plus className="w-4 h-4 mr-1.5" />
          {activeTab === "customer"
            ? "Create Return (নতুন রিটার্ন পেজ)"
            : "New Stock Return / Adjust"}
        </Button>
      </section>

      {/* 3 KPI Summary Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {kpiCards.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-5 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p
                className={`text-[11px] font-extrabold uppercase tracking-wider ${
                  kpi.labelClass || "text-slate-500"
                }`}
              >
                {kpi.label}
              </p>
              <p className="text-3xl font-extrabold text-slate-900 mt-1.5 tracking-tight">
                {kpi.value}
              </p>
              <p className="text-xs text-slate-500 mt-1">{kpi.subtitle}</p>
            </div>
            <div
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${kpi.iconWrap}`}
            >
              {kpi.icon}
            </div>
          </div>
        ))}
      </section>

      {/* Filter & Search Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {QUICK_DATE_PILLS.map((pill) => {
              const active = dateFilter === pill.key && !startDate && !endDate;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => {
                    setDateFilter(pill.key);
                    setStartDate("");
                    setEndDate("");
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-semibold text-orange-600 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Clear
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void returnsQuery.refetch()}
              aria-label="Refresh returns"
              className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  returnsQuery.isFetching ? "animate-spin" : ""
                }`}
              />
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === "customer"
                  ? "Search by Order ID, Customer Name, Phone, Return Processor..."
                  : "Search by Voucher No, Invoice, Supplier, Product Name, SKU..."
              }
              className="pl-10 h-11 rounded-xl border-slate-200 bg-white text-sm"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                if (e.target.value) setDateFilter("all");
              }}
              aria-label="Start date"
              className="h-11 w-[155px] rounded-xl border-slate-200 text-xs"
            />
            <span className="text-xs font-semibold text-slate-500">to</span>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                if (e.target.value) setDateFilter("all");
              }}
              aria-label="End date"
              className="h-11 w-[155px] rounded-xl border-slate-200 text-xs"
            />
          </div>
        </div>
      </section>

      {/* Content List */}
      {returnsQuery.isPending ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center text-sm text-slate-500">
          Loading return records...
        </div>
      ) : returnsQuery.isError ? (
        <div className="bg-red-50 rounded-2xl border border-red-200 p-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-red-700 text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>
              {(returnsQuery.error as Error)?.message ||
                "Failed to load returns data from backend."}
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void returnsQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : activeTab === "customer" ? (
        customerReturns.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center">
            <PackageX className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-800">
              No Customer Returns Found
            </h3>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              {hasFilters
                ? "Try clearing your search or date filters."
                : "Create a return from any completed or active order to restore stock and issue vouchers."}
            </p>
            <Button
              type="button"
              onClick={() => {
                resetCreateCustomerForm();
                setCreateCustomerOpen(true);
              }}
              className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              Create First Return
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {customerReturns.map((rec) => {
              const statusMeta = CUSTOMER_STATUS_META[rec.status];
              return (
                <article
                  key={rec._id}
                  className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-4 hover:border-orange-200 transition-colors"
                >
                  {/* Top Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopy(rec.orderNumber)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-mono font-bold transition-colors cursor-pointer"
                        title="Copy Order ID"
                      >
                        <span>#{rec.orderNumber}</span>
                        {copiedId === rec.orderNumber ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </button>

                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold ${statusMeta.badgeClass}`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {statusMeta.label}
                      </span>

                      <span className="text-[11px] font-semibold text-slate-400 font-mono">
                        {rec.returnNo}
                      </span>
                    </div>

                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                      <Calendar className="w-3.5 h-3.5" />
                      {fmtTimestamp(rec.createdAt)}
                    </div>
                  </div>

                  {/* 3 Info Columns */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
                    {/* Col 1: Return Processor (Warm Amber Card) */}
                    <div className="rounded-xl bg-amber-50/45 border border-amber-200/80 p-3.5 flex flex-col justify-between gap-2.5">
                      <div>
                        <p className="text-xs font-bold text-orange-700 flex items-center gap-1.5 mb-2">
                          <User className="w-3.5 h-3.5" />
                          রিটার্ন গ্রহণ করেছেন:
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-extrabold text-slate-900">
                            {rec.processedByName}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            {rec.processedByRole}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {rec.processedByEmail}
                        </p>
                      </div>
                      <p className="text-[11px] text-slate-500 pt-2 border-t border-amber-200/60">
                        অর্ডার তৈরি করেছেন:{" "}
                        <span className="font-semibold text-slate-700">
                          {rec.orderCreatedBy}
                        </span>
                      </p>
                    </div>

                    {/* Col 2: Customer Info */}
                    <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 p-3.5 space-y-1.5">
                      <p className="text-xs font-bold text-slate-500">
                        গ্রাহকের তথ্য (CUSTOMER):
                      </p>
                      <p className="text-sm font-extrabold text-slate-900">
                        {rec.customerName}
                      </p>
                      <p className="text-xs text-slate-600 flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        {rec.customerPhone || "Walk-in / No phone"}
                      </p>
                      <p className="text-xs text-slate-500 pt-0.5">
                        {rec.sourceLabel}
                      </p>
                    </div>

                    {/* Col 3: Reason & Stock/Refund Meta */}
                    <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 p-3.5 flex flex-col justify-between gap-2.5">
                      <div>
                        <p className="text-xs font-bold text-slate-500 mb-2">
                          রিটার্নের কারণ (REASON):
                        </p>
                        <span className="inline-block px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                          {rec.reason}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
                            rec.stockRestored
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {rec.stockRestored ? "Stock Restored" : "No Restock"}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                          Refund: {rec.refundMethod.replace("_", " ")}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Footer Row */}
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-600">
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                        <Box className="w-4 h-4 text-slate-400" />
                        {rec.returnedItemCount} টি আইটেম ফেরত
                      </span>
                      <span className="text-slate-300">•</span>
                      <span>
                        অর্ডারের মূল মূল্য:{" "}
                        <span className="font-semibold text-slate-800">
                          {fmtBDT(rec.originalOrderAmount)}
                        </span>
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="px-3 py-1 rounded-full bg-orange-50 border border-orange-200 text-orange-700 font-extrabold text-xs sm:text-sm">
                        মোট ফেরত মূল্য: {fmtBDT(rec.returnAmount)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditCustomer(rec)}
                        className="rounded-xl border-slate-200 text-slate-700 font-bold h-9 px-3.5 cursor-pointer"
                      >
                        <SquarePen className="w-3.5 h-3.5 mr-1.5" />
                        Edit (এডিট)
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setViewingCustomerSlip(rec)}
                        className="rounded-xl bg-orange-50 hover:bg-orange-100 border-orange-200 text-orange-700 font-bold h-9 px-3.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1.5" />
                        View Return Slip (বিস্তারিত)
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : supplierReturns.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center">
          <Building2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">
            No Supplier Returns or Stock Adjustments
          </h3>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            Record defective supplier returns, damaged goods, or manual stock corrections.
          </p>
          <Button
            type="button"
            onClick={() => {
              resetCreateSupplierForm();
              setCreateSupplierOpen(true);
            }}
            className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            New Stock Return / Adjust
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {supplierReturns.map((rec) => {
            const typeMeta =
              ADJUSTMENT_TYPES.find((t) => t.value === rec.type) ??
              ADJUSTMENT_TYPES[0];
            return (
              <article
                key={rec._id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5 space-y-4 hover:border-indigo-200 transition-colors"
              >
                {/* Top Row */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopy(rec.returnNo)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-mono font-bold transition-colors cursor-pointer"
                    >
                      <span>#{rec.returnNo}</span>
                      {copiedId === rec.returnNo ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>

                    <span
                      className={`inline-flex items-center px-3 py-1 rounded-full border text-xs font-bold ${typeMeta.badgeClass}`}
                    >
                      {typeMeta.label}
                    </span>

                    {rec.invoiceNo ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-50 border border-slate-200 text-[11px] font-mono font-semibold text-slate-600">
                        Invoice: {rec.invoiceNo}
                      </span>
                    ) : null}
                  </div>

                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Calendar className="w-3.5 h-3.5" />
                    {fmtTimestamp(rec.createdAt)}
                  </div>
                </div>

                {/* 3 Info Columns */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
                  {/* Col 1: Processor */}
                  <div className="rounded-xl bg-amber-50/45 border border-amber-200/80 p-3.5 space-y-1.5">
                    <p className="text-xs font-bold text-orange-700 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5" />
                      প্রক্রিয়াকরণ করেছেন:
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <span className="text-sm font-extrabold text-slate-900">
                        {rec.processedByName}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                        {rec.processedByRole}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {rec.processedByEmail}
                    </p>
                  </div>

                  {/* Col 2: Supplier & Product */}
                  <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 p-3.5 space-y-1">
                    <p className="text-xs font-bold text-slate-500">
                      সাপ্লায়ার ও পণ্য (SUPPLIER &amp; PRODUCT):
                    </p>
                    <p className="text-sm font-extrabold text-slate-900 truncate">
                      {rec.productTitle}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500">
                      SKU: {rec.productSku}
                    </p>
                    <p className="text-xs text-slate-700 font-semibold pt-0.5">
                      {rec.supplierName}
                      {rec.supplierPhone ? ` • ${rec.supplierPhone}` : ""}
                    </p>
                  </div>

                  {/* Col 3: Reason & Stock Impact */}
                  <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 p-3.5 flex flex-col justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-500 mb-1.5">
                        কারণ ও স্টক পরিবর্তন:
                      </p>
                      <span className="inline-block px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                        {rec.reason}
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold">
                      <span className="text-slate-500">Stock:</span>
                      <span className="text-slate-800">
                        {rec.previousStock}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-slate-900">{rec.newStock}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                          rec.stockDelta > 0
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {rec.stockDelta > 0
                          ? `+${rec.stockDelta}`
                          : rec.stockDelta}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer Row */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                      <Box className="w-4 h-4 text-slate-400" />
                      {rec.quantity} টি ইউনিট
                    </span>
                    <span className="text-slate-300">•</span>
                    <span>একক মূল্য: {fmtBDT(rec.unitCost)}</span>
                    <span className="text-slate-300">•</span>
                    <span className="px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-extrabold text-xs sm:text-sm">
                      মোট মূল্য: {fmtBDT(rec.totalValue)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditSupplier(rec)}
                      className="rounded-xl border-slate-200 text-slate-700 font-bold h-9 px-3.5 cursor-pointer"
                    >
                      <SquarePen className="w-3.5 h-3.5 mr-1.5" />
                      Edit (এডিট)
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setViewingSupplierSlip(rec)}
                      className="rounded-xl bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-700 font-bold h-9 px-3.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 mr-1.5" />
                      View Voucher (বিস্তারিত)
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ================================================================= */}
      {/* DIALOG: Edit Customer Return                                      */}
      {/* ================================================================= */}
      <Dialog
        open={Boolean(editingCustomer)}
        onOpenChange={(open) => {
          if (!open) setEditingCustomer(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Edit Return #{editingCustomer?.orderNumber}
            </DialogTitle>
            <DialogDescription>
              Update reason, refund amount, method, or revert this return.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div>
              <label className="text-xs font-bold text-slate-700 mb-1 block">
                Status
              </label>
              <select
                value={editCustStatus}
                onChange={(e) =>
                  setEditCustStatus(e.target.value as CustomerReturnStatus)
                }
                className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs bg-white"
              >
                <option value="RETURNED">RETURNED (সম্পূর্ণ ফেরত)</option>
                <option value="PARTIAL_RETURN">PARTIAL (আংশিক ফেরত)</option>
                <option value="PENDING">PENDING (অপেক্ষমাণ)</option>
                <option value="REJECTED">REJECTED (বাতিল)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 mb-1 block">
                Reason Category
              </label>
              <select
                value={editCustReasonCode}
                onChange={(e) => {
                  const code = e.target.value;
                  setEditCustReasonCode(code);
                  const found = REASON_OPTIONS.find((r) => r.code === code);
                  if (found && code !== "OTHER") setEditCustReason(found.label);
                }}
                className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs bg-white"
              >
                {REASON_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 mb-1 block">
                Reason Display Text
              </label>
              <Input
                value={editCustReason}
                onChange={(e) => setEditCustReason(e.target.value)}
                className="h-10 rounded-xl text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  Refund Method
                </label>
                <select
                  value={editCustRefundMethod}
                  onChange={(e) =>
                    setEditCustRefundMethod(e.target.value as RefundMethod)
                  }
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs bg-white"
                >
                  {REFUND_METHODS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  Refund Amount
                </label>
                <Input
                  type="number"
                  min={0}
                  max={editingCustomer?.originalOrderAmount}
                  value={editCustAmount}
                  onChange={(e) => setEditCustAmount(e.target.value)}
                  className="h-10 rounded-xl text-xs"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 mb-1 block">
                Notes
              </label>
              <Input
                value={editCustNotes}
                onChange={(e) => setEditCustNotes(e.target.value)}
                placeholder="Additional remarks..."
                className="h-10 rounded-xl text-xs"
              />
            </div>
          </div>

          <DialogFooter className="flex sm:justify-between gap-2">
            {editingCustomer ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (
                    window.confirm(
                      `Revert return ${editingCustomer.returnNo}? Stock will be deducted back and order restored to COMPLETED.`
                    )
                  ) {
                    deleteCustomerMutation.mutate(editingCustomer._id);
                  }
                }}
                disabled={deleteCustomerMutation.isPending}
                className="border-rose-200 text-rose-700 hover:bg-rose-50 rounded-xl"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                Revert Return
              </Button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingCustomer(null)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => updateCustomerMutation.mutate()}
                disabled={updateCustomerMutation.isPending}
                className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl"
              >
                {updateCustomerMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ================================================================= */}
      {/* DIALOG: View Customer Return Slip (Printable)                     */}
      {/* ================================================================= */}
      <Dialog
        open={Boolean(viewingCustomerSlip)}
        onOpenChange={(open) => {
          if (!open) setViewingCustomerSlip(null);
        }}
      >
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-3 pr-6">
              <span>Return Slip — {viewingCustomerSlip?.returnNo}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-orange-50 border border-orange-200 text-orange-700 text-xs font-bold">
                {viewingCustomerSlip?.status}
              </span>
            </DialogTitle>
            <DialogDescription>
              Order #{viewingCustomerSlip?.orderNumber} •{" "}
              {viewingCustomerSlip
                ? fmtTimestamp(viewingCustomerSlip.createdAt)
                : ""}
            </DialogDescription>
          </DialogHeader>

          {viewingCustomerSlip ? (
            <div className="space-y-4 py-2 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    Customer (গ্রাহকের তথ্য)
                  </p>
                  <p className="text-sm font-extrabold text-slate-900">
                    {viewingCustomerSlip.customerName}
                  </p>
                  <p>{viewingCustomerSlip.customerPhone || "No phone"}</p>
                  <p className="text-slate-500">
                    {viewingCustomerSlip.sourceLabel}
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50/50 border border-amber-200 p-3 space-y-1">
                  <p className="text-[10px] font-bold uppercase text-orange-700">
                    Processed By (রিটার্ন গ্রহণ করেছেন)
                  </p>
                  <p className="text-sm font-extrabold text-slate-900">
                    {viewingCustomerSlip.processedByName} (
                    {viewingCustomerSlip.processedByRole})
                  </p>
                  <p>{viewingCustomerSlip.processedByEmail}</p>
                  <p className="text-slate-500">
                    Order by: {viewingCustomerSlip.orderCreatedBy}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2 text-left">Item</th>
                      <th className="px-2 py-2 text-center">Ordered</th>
                      <th className="px-2 py-2 text-center">Returned</th>
                      <th className="px-2 py-2 text-center">Stock</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {viewingCustomerSlip.items.map((item) => (
                      <tr key={`${item.productId}-${item.title}`}>
                        <td className="px-3 py-2.5 font-semibold text-slate-900">
                          {item.title}
                        </td>
                        <td className="px-2 py-2.5 text-center">
                          {item.orderedQty}
                        </td>
                        <td className="px-2 py-2.5 text-center font-bold text-orange-700">
                          {item.returnQty}
                        </td>
                        <td className="px-2 py-2.5 text-center">
                          {item.restoreStock ? (
                            <span className="text-emerald-700 font-bold">
                              Restored
                            </span>
                          ) : (
                            <span className="text-slate-400">Skipped</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold">
                          {fmtBDT(item.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl bg-rose-50/50 border border-rose-200 p-3 space-y-1">
                <p>
                  <span className="font-bold text-rose-700">Reason:</span>{" "}
                  {viewingCustomerSlip.reason}
                </p>
                <p>
                  <span className="font-bold text-slate-700">
                    Refund Method:
                  </span>{" "}
                  {viewingCustomerSlip.refundMethod.replace("_", " ")}
                </p>
                {viewingCustomerSlip.notes ? (
                  <p>
                    <span className="font-bold text-slate-700">Notes:</span>{" "}
                    {viewingCustomerSlip.notes}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-xl bg-orange-50 border border-orange-200">
                <span className="text-slate-700 font-semibold">
                  Original Order: {fmtBDT(viewingCustomerSlip.originalOrderAmount)}
                </span>
                <span className="text-base font-extrabold text-orange-700">
                  Total Refund: {fmtBDT(viewingCustomerSlip.returnAmount)}
                </span>
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setViewingCustomerSlip(null)}
              className="rounded-xl"
            >
              Close
            </Button>
            {viewingCustomerSlip ? (
              <Button
                type="button"
                onClick={() => handlePrintCustomerSlip(viewingCustomerSlip)}
                className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl cursor-pointer"
              >
                <Printer className="w-4 h-4 mr-1.5" />
                Print Return Slip
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ================================================================= */}
      {/* DIALOG: Create Supplier Return / Stock Adjustment                 */}
      {/* ================================================================= */}
      <Dialog
        open={createSupplierOpen}
        onOpenChange={(open) => {
          setCreateSupplierOpen(open);
          if (!open) resetCreateSupplierForm();
        }}
      >
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <Building2 className="w-5 h-5 text-indigo-600" />
              New Supplier Return / Stock Adjustment
            </DialogTitle>
            <DialogDescription>
              Return purchased goods to a supplier or record damage / stock
              adjustments. Inventory stock updates immediately.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Adjustment Type Selector */}
            <div>
              <label className="text-xs font-bold text-slate-700 mb-1.5 block">
                Adjustment Type (ধরন)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ADJUSTMENT_TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setSupType(t.value)}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer text-left ${
                      supType === t.value
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Purchase Invoice Link */}
            <div>
              <label className="text-xs font-bold text-slate-700 mb-1 block">
                Link Purchase Invoice (Optional — auto-fills supplier &amp; product)
              </label>
              <select
                value={supPurchaseId}
                onChange={(e) => handleSelectPurchase(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs bg-white"
              >
                <option value="">— No linked invoice / Manual adjustment —</option>
                {(purchasesQuery.data ?? []).map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.invoiceNo} — {p.supplierName} — {p.productTitle} (Qty:{" "}
                    {p.quantity}, {fmtBDT(p.unitCost)}/u)
                  </option>
                ))}
              </select>
            </div>

            {/* Product & Quantity */}
            <div className="grid grid-cols-1 sm:grid-cols-[1.6fr_0.8fr] gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  Product (পণ্য নির্বাচন) *
                </label>
                <select
                  value={supProductId}
                  onChange={(e) => {
                    setSupProductId(e.target.value);
                    const prod = (productsQuery.data ?? []).find(
                      (p) => p._id === e.target.value
                    );
                    if (prod && !supUnitCost) {
                      setSupUnitCost(String(prod.buyingPrice));
                    }
                  }}
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs bg-white"
                >
                  <option value="">Select product...</option>
                  {(productsQuery.data ?? []).map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.title} ({p.sku}) — Stock: {p.stock}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  Quantity *
                </label>
                <Input
                  type="number"
                  min={1}
                  value={supQty}
                  onChange={(e) => setSupQty(e.target.value)}
                  className="h-10 rounded-xl text-xs"
                />
              </div>
            </div>

            {/* Live Stock Preview */}
            {selectedProduct ? (
              <div
                className={`rounded-xl border p-3 text-xs flex flex-wrap items-center justify-between gap-2 ${
                  supStockPreview.insufficient
                    ? "bg-rose-50 border-rose-200 text-rose-700"
                    : "bg-indigo-50/70 border-indigo-200 text-indigo-900"
                }`}
              >
                <div className="flex items-center gap-2 font-bold">
                  <span>Stock Preview:</span>
                  <span>{supStockPreview.current}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span className="text-sm font-extrabold">
                    {supStockPreview.next}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white/80 text-[11px]">
                    {supStockPreview.delta > 0
                      ? `+${supStockPreview.delta}`
                      : supStockPreview.delta}
                  </span>
                </div>
                <span className="font-extrabold">
                  Value: {fmtBDT(supStockPreview.totalValue)}
                </span>
              </div>
            ) : null}

            {/* Supplier Info & Unit Cost */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  Supplier / Source Name
                </label>
                <Input
                  value={supSupplierName}
                  onChange={(e) => setSupSupplierName(e.target.value)}
                  placeholder={
                    supType === "SUPPLIER_RETURN"
                      ? "Supplier name"
                      : "Internal Audit"
                  }
                  className="h-10 rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  Phone (Optional)
                </label>
                <Input
                  value={supSupplierPhone}
                  onChange={(e) => setSupSupplierPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="h-10 rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  Unit Cost (৳)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={supUnitCost}
                  onChange={(e) => setSupUnitCost(e.target.value)}
                  placeholder={
                    selectedProduct
                      ? String(selectedProduct.buyingPrice)
                      : "0"
                  }
                  className="h-10 rounded-xl text-xs"
                />
              </div>
            </div>

            {/* Reason & Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  Reason
                </label>
                <select
                  value={supReasonCode}
                  onChange={(e) => setSupReasonCode(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs bg-white"
                >
                  {REASON_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  Notes
                </label>
                <Input
                  value={supNotes}
                  onChange={(e) => setSupNotes(e.target.value)}
                  placeholder="Credit note ref, shelf damage details..."
                  className="h-10 rounded-xl text-xs"
                />
              </div>
            </div>

            {supReasonCode === "OTHER" ? (
              <Input
                value={supCustomReason}
                onChange={(e) => setSupCustomReason(e.target.value)}
                placeholder="Enter custom reason..."
                className="h-10 rounded-xl text-xs"
              />
            ) : null}

            {supPurchaseId ? (
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={supMarkCancelled}
                  onChange={(e) => setSupMarkCancelled(e.target.checked)}
                  className="w-4 h-4 accent-indigo-600"
                />
                Also mark linked purchase invoice as CANCELLED
              </label>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateSupplierOpen(false)}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={
                !supProductId ||
                supStockPreview.qty <= 0 ||
                supStockPreview.insufficient ||
                createSupplierMutation.isPending
              }
              onClick={() => createSupplierMutation.mutate()}
              className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl cursor-pointer"
            >
              {createSupplierMutation.isPending
                ? "Updating Stock..."
                : "Save & Update Stock"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ================================================================= */}
      {/* DIALOG: Edit Supplier Return / Adjustment                         */}
      {/* ================================================================= */}
      <Dialog
        open={Boolean(editingSupplier)}
        onOpenChange={(open) => {
          if (!open) setEditingSupplier(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Edit Adjustment #{editingSupplier?.returnNo}
            </DialogTitle>
            <DialogDescription>
              Update supplier details, unit cost, status, or notes.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  Supplier Name
                </label>
                <Input
                  value={editSupSupplierName}
                  onChange={(e) => setEditSupSupplierName(e.target.value)}
                  className="h-10 rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  Phone
                </label>
                <Input
                  value={editSupSupplierPhone}
                  onChange={(e) => setEditSupSupplierPhone(e.target.value)}
                  className="h-10 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  Status
                </label>
                <select
                  value={editSupStatus}
                  onChange={(e) =>
                    setEditSupStatus(
                      e.target.value as SupplierReturnRecord["status"]
                    )
                  }
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-xs bg-white"
                >
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="PENDING">PENDING</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  Unit Cost (৳)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={editSupUnitCost}
                  onChange={(e) => setEditSupUnitCost(e.target.value)}
                  className="h-10 rounded-xl text-xs"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 mb-1 block">
                Reason
              </label>
              <Input
                value={editSupReason}
                onChange={(e) => setEditSupReason(e.target.value)}
                className="h-10 rounded-xl text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 mb-1 block">
                Notes
              </label>
              <Input
                value={editSupNotes}
                onChange={(e) => setEditSupNotes(e.target.value)}
                className="h-10 rounded-xl text-xs"
              />
            </div>
          </div>

          <DialogFooter className="flex sm:justify-between gap-2">
            {editingSupplier ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (
                    window.confirm(
                      `Delete ${editingSupplier.returnNo}? Stock change (${editingSupplier.stockDelta}) will be reversed.`
                    )
                  ) {
                    deleteSupplierMutation.mutate(editingSupplier._id);
                  }
                }}
                disabled={deleteSupplierMutation.isPending}
                className="border-rose-200 text-rose-700 hover:bg-rose-50 rounded-xl"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                Delete &amp; Reverse
              </Button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingSupplier(null)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => updateSupplierMutation.mutate()}
                disabled={updateSupplierMutation.isPending}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl"
              >
                {updateSupplierMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ================================================================= */}
      {/* DIALOG: View Supplier Voucher (Printable)                         */}
      {/* ================================================================= */}
      <Dialog
        open={Boolean(viewingSupplierSlip)}
        onOpenChange={(open) => {
          if (!open) setViewingSupplierSlip(null);
        }}
      >
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-3 pr-6">
              <span>Adjustment Voucher — {viewingSupplierSlip?.returnNo}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold">
                {viewingSupplierSlip?.status}
              </span>
            </DialogTitle>
            <DialogDescription>
              {viewingSupplierSlip
                ? fmtTimestamp(viewingSupplierSlip.createdAt)
                : ""}
            </DialogDescription>
          </DialogHeader>

          {viewingSupplierSlip ? (
            <div className="space-y-3 py-2 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    Supplier / Source
                  </p>
                  <p className="text-sm font-extrabold text-slate-900">
                    {viewingSupplierSlip.supplierName}
                  </p>
                  {viewingSupplierSlip.supplierPhone ? (
                    <p>{viewingSupplierSlip.supplierPhone}</p>
                  ) : null}
                  {viewingSupplierSlip.invoiceNo ? (
                    <p className="font-mono text-indigo-700">
                      Invoice: {viewingSupplierSlip.invoiceNo}
                    </p>
                  ) : null}
                </div>
                <div className="rounded-xl bg-amber-50/50 border border-amber-200 p-3 space-y-1">
                  <p className="text-[10px] font-bold uppercase text-orange-700">
                    Processed By
                  </p>
                  <p className="text-sm font-extrabold text-slate-900">
                    {viewingSupplierSlip.processedByName}
                  </p>
                  <p>{viewingSupplierSlip.processedByRole}</p>
                  <p className="text-slate-500">
                    {viewingSupplierSlip.processedByEmail}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                <p className="text-sm font-extrabold text-slate-900">
                  {viewingSupplierSlip.productTitle}
                </p>
                <p className="font-mono text-slate-500">
                  SKU: {viewingSupplierSlip.productSku}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <span>
                    Prev Stock:{" "}
                    <strong>{viewingSupplierSlip.previousStock}</strong>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    New Stock: <strong>{viewingSupplierSlip.newStock}</strong>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold ${
                      viewingSupplierSlip.stockDelta > 0
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {viewingSupplierSlip.stockDelta > 0
                      ? `+${viewingSupplierSlip.stockDelta}`
                      : viewingSupplierSlip.stockDelta}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-rose-50/50 border border-rose-200 p-3 space-y-1">
                <p>
                  <strong>Reason:</strong> {viewingSupplierSlip.reason}
                </p>
                {viewingSupplierSlip.notes ? (
                  <p>
                    <strong>Notes:</strong> {viewingSupplierSlip.notes}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-xl bg-indigo-50 border border-indigo-200">
                <span>
                  Unit Cost: {fmtBDT(viewingSupplierSlip.unitCost)} ×{" "}
                  {viewingSupplierSlip.quantity}
                </span>
                <span className="text-base font-extrabold text-indigo-700">
                  Total: {fmtBDT(viewingSupplierSlip.totalValue)}
                </span>
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setViewingSupplierSlip(null)}
              className="rounded-xl"
            >
              Close
            </Button>
            {viewingSupplierSlip ? (
              <Button
                type="button"
                onClick={() => handlePrintSupplierSlip(viewingSupplierSlip)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl cursor-pointer"
              >
                <Printer className="w-4 h-4 mr-1.5" />
                Print Voucher
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
