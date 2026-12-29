"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  CreditCard,
  Eye,
  History,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingBag,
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
import type { AdminBranch, AdminPurchase } from "@/types/admin";

interface PurchasesManagementViewProps {
  branchId: string;
  branches: AdminBranch[];
  onDataChanged?: () => void;
}

const fmtBDT = (v: number) =>
  `৳${Number(v || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

const fmtDate = (iso: string) => {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

function getPayStatus(p: { paidAmount: number; dueAmount: number; totalAmount: number }) {
  if (p.dueAmount <= 0 || p.paidAmount >= p.totalAmount) return "PAID" as const;
  if (p.paidAmount > 0) return "PARTIAL" as const;
  return "PENDING" as const;
}

export function PurchasesManagementView({
  branchId,
  branches,
  onDataChanged,
}: PurchasesManagementViewProps) {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<"invoices" | "returns">("invoices");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBranch, setSelectedBranch] = useState(branchId || "all");
  const [supplierFilter, setSupplierFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState<
    "ALL" | "PAID" | "PARTIAL" | "PENDING"
  >("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Optimistic local payment overrides
  const [paidOverrides, setPaidOverrides] = useState<Record<string, number>>({});

  // Modals
  const [newOpen, setNewOpen] = useState(false);
  const [invoiceTarget, setInvoiceTarget] = useState<AdminPurchase | null>(null);
  const [payTarget, setPayTarget] = useState<AdminPurchase | null>(null);
  const [payAmountInput, setPayAmountInput] = useState("");
  const [payMethod, setPayMethod] = useState("CASH");
  const [payTxnId, setPayTxnId] = useState("");

  // New Purchase Form
  const [formBranch, setFormBranch] = useState(
    branchId !== "all" ? branchId : branches[0]?._id || ""
  );
  const [formSupplier, setFormSupplier] = useState("");
  const [formProductId, setFormProductId] = useState("");
  const [formQty, setFormQty] = useState("1");
  const [formUnitCost, setFormUnitCost] = useState("");
  const [formPaid, setFormPaid] = useState("0");

  const purchasesQuery = useQuery({
    queryKey: ["admin", "purchases", selectedBranch],
    queryFn: () => adminApi.getPurchases(selectedBranch),
  });

  const suppliersQuery = useQuery({
    queryKey: ["admin", "suppliers"],
    queryFn: () => adminApi.getSuppliers(),
  });

  const productsQuery = useQuery({
    queryKey: ["admin", "products", "all"],
    queryFn: () => adminApi.getProducts("all"),
  });

  const returnsQuery = useQuery({
    queryKey: ["admin", "returns", selectedBranch],
    queryFn: () =>
      adminApi.getReturnsOverview({
        branchId: selectedBranch,
        dateFilter: "all",
      }),
  });

  const branchNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of branches) map[b._id] = b.name;
    return map;
  }, [branches]);

  const allPurchases = useMemo(() => {
    return (purchasesQuery.data ?? []).map((p) => {
      const paid = paidOverrides[p._id] ?? p.paidAmount;
      const due = Math.max(0, p.totalAmount - paid);
      return { ...p, paidAmount: paid, dueAmount: due };
    });
  }, [purchasesQuery.data, paidOverrides]);

  const supplierReturns = useMemo(
    () => returnsQuery.data?.supplierReturns ?? [],
    [returnsQuery.data]
  );

  const supplierOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of allPurchases) {
      if (p.supplierName) set.add(p.supplierName);
    }
    for (const s of suppliersQuery.data ?? []) {
      set.add(s.companyName || s.name);
    }
    return Array.from(set).sort();
  }, [allPurchases, suppliersQuery.data]);

  const kpis = useMemo(() => {
    const total = allPurchases.reduce((s, p) => s + p.totalAmount, 0);
    const paid = allPurchases.reduce((s, p) => s + p.paidAmount, 0);
    const due = allPurchases.reduce((s, p) => s + p.dueAmount, 0);
    return { total, paid, due, count: allPurchases.length };
  }, [allPurchases]);

  const filteredPurchases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const startMs = startDate ? new Date(`${startDate}T00:00:00`).getTime() : null;
    const endMs = endDate ? new Date(`${endDate}T23:59:59.999`).getTime() : null;

    return allPurchases.filter((p) => {
      if (supplierFilter !== "ALL" && p.supplierName !== supplierFilter) {
        return false;
      }
      if (paymentFilter !== "ALL" && getPayStatus(p) !== paymentFilter) {
        return false;
      }
      if (startMs !== null || endMs !== null) {
        const dt = new Date(p.createdAt).getTime();
        if (startMs !== null && dt < startMs) return false;
        if (endMs !== null && dt > endMs) return false;
      }
      if (q) {
        return (
          p.invoiceNo.toLowerCase().includes(q) ||
          p.supplierName.toLowerCase().includes(q) ||
          (p.productTitle || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allPurchases, supplierFilter, paymentFilter, startDate, endDate, searchQuery]);

  const createMutation = useMutation({
    mutationFn: () => {
      const prod = (productsQuery.data ?? []).find((x) => x._id === formProductId);
      return adminApi.createPurchase({
        branchId: formBranch || branches[0]?._id || "branch-jashore",
        supplierName: formSupplier.trim(),
        productId: prod?._id,
        productTitle: prod?.title || "Inventory Purchase",
        quantity: Math.max(1, Number(formQty || 1)),
        unitCost: Number(formUnitCost || prod?.buyingPrice || 0),
        paidAmount: Number(formPaid || 0),
      });
    },
    onSuccess: (created) => {
      toast.success(`Purchase ${created.invoiceNo} created!`);
      setNewOpen(false);
      setFormSupplier("");
      setFormProductId("");
      setFormQty("1");
      setFormUnitCost("");
      setFormPaid("0");
      void queryClient.invalidateQueries({ queryKey: ["admin", "purchases"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      onDataChanged?.();
    },
    onError: (err) => {
      toast.error((err as Error).message || "Failed to create purchase");
    },
  });

  const handleConfirmPay = () => {
    if (!payTarget) return;
    const totalPaid = Number(payAmountInput);
    if (!Number.isFinite(totalPaid) || totalPaid < 0) {
      toast.error("Enter a valid total paid amount");
      return;
    }
    const clamped = Math.min(payTarget.totalAmount, totalPaid);
    setPaidOverrides((prev) => ({ ...prev, [payTarget._id]: clamped }));
    toast.success(
      `Updated payment for ${payTarget.invoiceNo} to ${fmtBDT(clamped)} (${payMethod}${payTxnId.trim() ? ` • ${payTxnId.trim()}` : ""})`
    );
    setPayTarget(null);
    setPayAmountInput("");
    setPayTxnId("");
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-[#DC2626] flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Purchase &amp; Supplier Management (ক্রয় ও সাপ্লায়ার)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Record inventory purchases from suppliers, manage procurement
              dues, and handle supplier returns
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setNewOpen(true)}
          className="h-10 px-5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shadow-md shadow-red-500/20 cursor-pointer transition shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Purchase (নতুন ক্রয়)</span>
        </button>
      </section>

      {/* 3 KPI Summary Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5">
          <p className="text-[11px] font-bold text-slate-500">
            Total Purchases (মোট ক্রয়)
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
            {fmtBDT(kpis.total)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {kpis.count} purchase invoices
          </p>
        </div>

        <div className="bg-emerald-50/40 rounded-2xl border border-emerald-200 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5">
          <p className="text-[11px] font-bold text-emerald-700">
            Total Paid (পরিশোধিত)
          </p>
          <p className="text-2xl font-black text-emerald-700 mt-1 tabular-nums">
            {fmtBDT(kpis.paid)}
          </p>
        </div>

        <div className="bg-rose-50/40 rounded-2xl border border-rose-200 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5">
          <p className="text-[11px] font-bold text-[#DC2626]">
            Remaining Due (সাপ্লায়ার বাকি)
          </p>
          <p className="text-2xl font-black text-[#DC2626] mt-1 tabular-nums">
            {fmtBDT(kpis.due)}
          </p>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setActiveTab("invoices")}
          className={`h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
            activeTab === "invoices"
              ? "bg-[#0F172A] text-white shadow-sm"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>Purchase Invoices ({allPurchases.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("returns")}
          className={`h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
            activeTab === "returns"
              ? "bg-[#0F172A] text-white shadow-sm"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Supplier Return History ({supplierReturns.length})</span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search purchase number, bill memo, product..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs focus:outline-none focus:border-red-400"
          />
        </div>

        <select
          aria-label="Filter by branch"
          value={selectedBranch}
          onChange={(e) => setSelectedBranch(e.target.value)}
          className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <option value="all">All Branches (সব ব্রাঞ্চ)</option>
          {branches.map((b) => (
            <option key={b._id} value={b._id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by supplier"
          value={supplierFilter}
          onChange={(e) => setSupplierFilter(e.target.value)}
          className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <option value="ALL">All Suppliers</option>
          {supplierOptions.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by payment status"
          value={paymentFilter}
          onChange={(e) =>
            setPaymentFilter(
              e.target.value as "ALL" | "PAID" | "PARTIAL" | "PENDING"
            )
          }
          className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <option value="ALL">All Payment Status</option>
          <option value="PAID">Paid</option>
          <option value="PARTIAL">Partial</option>
          <option value="PENDING">Pending</option>
        </select>

        <input
          type="date"
          aria-label="Start date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 cursor-pointer"
        />

        <input
          type="date"
          aria-label="End date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 cursor-pointer"
        />
      </section>

      {/* Content Table */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
        {activeTab === "invoices" ? (
          purchasesQuery.isPending ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-14 rounded-xl bg-slate-100 animate-pulse"
                />
              ))}
            </div>
          ) : filteredPurchases.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                No purchase invoices found
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[960px]">
                <thead className="bg-slate-50/80 border-b border-slate-200/80">
                  <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="py-3 pl-5 pr-3">Purchase No &amp; Date</th>
                    <th className="py-3 px-2.5">Branch</th>
                    <th className="py-3 px-2.5">Supplier</th>
                    <th className="py-3 px-2.5 text-center">Items Summary</th>
                    <th className="py-3 px-2.5 text-right">Grand Total</th>
                    <th className="py-3 px-2.5 text-right">Paid</th>
                    <th className="py-3 px-2.5 text-center">Due</th>
                    <th className="py-3 px-2.5 text-center">Payment Status</th>
                    <th className="py-3 pl-2.5 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredPurchases.map((p) => {
                    const st = getPayStatus(p);
                    return (
                      <tr key={p._id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                          <p className="font-mono font-extrabold text-slate-900">
                            {p.invoiceNo}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {fmtDate(p.createdAt)}
                          </p>
                        </td>

                        <td className="py-3.5 px-2.5 whitespace-nowrap">
                          <span className="inline-block px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700">
                            {branchNameMap[p.branchId] || "Main Branch"}
                          </span>
                        </td>

                        <td className="py-3.5 px-2.5 font-semibold text-slate-800">
                          {p.supplierName}
                        </td>

                        <td className="py-3.5 px-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => setInvoiceTarget(p)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200/70 text-[11px] font-bold text-slate-700 cursor-pointer"
                          >
                            <Eye className="w-3 h-3 text-slate-500" />
                            <span>1 items ({p.quantity} units)</span>
                          </button>
                        </td>

                        <td className="py-3.5 px-2.5 text-right font-black text-slate-900 tabular-nums whitespace-nowrap">
                          {fmtBDT(p.totalAmount)}
                        </td>

                        <td className="py-3.5 px-2.5 text-right font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                          {fmtBDT(p.paidAmount)}
                        </td>

                        <td className="py-3.5 px-2.5 text-center whitespace-nowrap">
                          {p.dueAmount > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[#DC2626] font-extrabold text-[11px] tabular-nums">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
                              {fmtBDT(p.dueAmount)}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold text-[11px]">
                              <CheckCircle2 className="w-3 h-3" />
                              ৳0 Due
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-2.5 text-center whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                              st === "PAID"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : st === "PARTIAL"
                                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                                  : "bg-rose-50 text-[#DC2626] border border-rose-200"
                            }`}
                          >
                            {st}
                          </span>
                        </td>

                        <td className="py-3.5 pl-2.5 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInvoiceTarget(p)}
                              className="h-8 px-2.5 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              Invoice
                            </button>
                            <button
                              type="button"
                              disabled={p.dueAmount <= 0}
                              onClick={() => {
                                setPayTarget(p);
                                setPayAmountInput(
                                  String(Math.round(p.totalAmount * 100) / 100)
                                );
                                setPayMethod("CASH");
                                setPayTxnId("");
                              }}
                              className="h-8 px-2.5 rounded-lg border border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-amber-700 disabled:opacity-40 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              Pay
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                toast.info(
                                  `Return initiated for ${p.invoiceNo}`
                                )
                              }
                              className="h-8 px-2.5 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-[#DC2626] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Return (রিটার্ন)
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : supplierReturns.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">
            No supplier return records found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead className="bg-slate-50/80 border-b border-slate-200/80">
                <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-5 pr-3">Adjustment #</th>
                  <th className="py-3 px-3">Product</th>
                  <th className="py-3 px-3">Supplier</th>
                  <th className="py-3 px-3 text-center">Qty</th>
                  <th className="py-3 pl-3 pr-5 text-right">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {supplierReturns.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70">
                    <td className="py-3 pl-5 pr-3 font-mono font-bold text-slate-900">
                      {r.returnNo}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800">
                      {r.productTitle}
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      {r.supplierName || "—"}
                    </td>
                    <td className="py-3 px-3 text-center font-bold">
                      {r.quantity}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right font-extrabold text-[#DC2626] tabular-nums">
                      {fmtBDT(r.totalValue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* New Purchase Modal */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold">
              New Purchase (নতুন ক্রয়)
            </DialogTitle>
            <DialogDescription className="text-xs">
              Record an inventory purchase from a supplier.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!formSupplier.trim()) {
                toast.error("Supplier name is required");
                return;
              }
              createMutation.mutate();
            }}
            className="space-y-3 text-xs"
          >
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Branch</label>
              <select
                value={formBranch}
                onChange={(e) => setFormBranch(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs"
              >
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Supplier Name *
              </label>
              <Input
                required
                value={formSupplier}
                onChange={(e) => setFormSupplier(e.target.value)}
                placeholder="e.g. Haque Auto"
                className="h-10 rounded-xl"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Product</label>
              <select
                value={formProductId}
                onChange={(e) => {
                  const id = e.target.value;
                  setFormProductId(id);
                  const prod = (productsQuery.data ?? []).find(
                    (x) => x._id === id
                  );
                  if (prod) setFormUnitCost(String(prod.buyingPrice));
                }}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs"
              >
                <option value="">Select product...</option>
                {(productsQuery.data ?? []).map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title} ({fmtBDT(p.buyingPrice)})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">Qty</label>
                <Input
                  type="number"
                  min={1}
                  value={formQty}
                  onChange={(e) => setFormQty(e.target.value)}
                  className="h-10 rounded-xl font-bold"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Unit Cost
                </label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={formUnitCost}
                  onChange={(e) => setFormUnitCost(e.target.value)}
                  className="h-10 rounded-xl font-bold"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Paid (৳)
                </label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={formPaid}
                  onChange={(e) => setFormPaid(e.target.value)}
                  className="h-10 rounded-xl font-bold"
                />
              </div>
            </div>
            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setNewOpen(false)}
                className="rounded-xl cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
              >
                {createMutation.isPending ? "Saving..." : "Save Purchase"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Purchase Order Invoice Modal */}
      <Dialog
        open={invoiceTarget !== null}
        onOpenChange={(open) => {
          if (!open) setInvoiceTarget(null);
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-[820px] w-[96vw] p-0 gap-0 rounded-2xl overflow-hidden border-0 shadow-2xl max-h-[94vh] flex flex-col bg-slate-100"
        >
          {invoiceTarget ? (
            (() => {
              const matchedSupplier = (suppliersQuery.data ?? []).find(
                (s) =>
                  s.companyName === invoiceTarget.supplierName ||
                  s.name === invoiceTarget.supplierName
              );
              const matchedProd = (productsQuery.data ?? []).find(
                (p) =>
                  p._id === invoiceTarget.productId ||
                  p.title === invoiceTarget.productTitle
              );
              const st = getPayStatus(invoiceTarget);
              const icRate =
                Math.round((invoiceTarget.unitCost / 1.12) * 100) / 100;
              const skuSlug = (
                invoiceTarget.productTitle || "purchase-item"
              )
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "");

              return (
                <>
                  {/* Dark Top Bar */}
                  <div className="bg-[#0F172A] text-white px-5 py-3.5 flex items-center justify-between gap-3 shrink-0 print:hidden">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#7F1D1D] flex items-center justify-center shrink-0">
                        <Printer className="w-5 h-5 text-rose-200" />
                      </div>
                      <div className="min-w-0">
                        <DialogTitle className="text-sm sm:text-base font-extrabold text-white truncate">
                          Purchase Order Invoice ({invoiceTarget.invoiceNo})
                        </DialogTitle>
                        <DialogDescription className="text-[11px] text-slate-300">
                          Print or Save PDF of this supplier purchase invoice
                        </DialogDescription>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        onClick={() => window.print()}
                        className="h-9 px-3.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print / Save PDF
                      </Button>
                      <button
                        type="button"
                        aria-label="Close invoice"
                        onClick={() => setInvoiceTarget(null)}
                        className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer text-sm font-bold"
                      >
                        ×
                      </button>
                    </div>
                  </div>

                  {/* White Printable Sheet */}
                  <div className="flex-1 overflow-y-auto p-4 sm:p-6">
                    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 sm:p-8 space-y-6 text-xs">
                      {/* Header */}
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
                        <div>
                          <h3 className="text-xl font-black text-[#DC2626] tracking-tight">
                            MOTO LAB AUTO LAB
                          </h3>
                          <p className="text-xs font-bold text-slate-700 mt-0.5">
                            Automotive Parts &amp; Accessories Management
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Dhaka, Bangladesh | Phone: +880 1XXXXXXXXX | Web:
                            autolab.com
                          </p>
                        </div>
                        <div className="sm:text-right shrink-0 space-y-0.5">
                          <h4 className="text-lg font-black text-slate-900 uppercase leading-tight">
                            PURCHASE INVOICE
                          </h4>
                          <p className="font-mono font-extrabold text-[#DC2626]">
                            #{invoiceTarget.invoiceNo}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Date:{" "}
                            <strong className="text-slate-800">
                              {fmtDate(invoiceTarget.createdAt)}
                            </strong>
                          </p>
                        </div>
                      </div>

                      {/* Info Cards */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-1">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 pb-1.5 border-b border-slate-200/80 mb-2">
                            Supplier Information
                          </p>
                          <p className="text-sm font-black text-slate-900">
                            {invoiceTarget.supplierName}
                          </p>
                          <p className="text-[11px] text-slate-600">
                            Contact: {matchedSupplier?.name || "—"}
                          </p>
                          <p className="text-[11px] text-slate-600 font-mono">
                            Phone:{" "}
                            {invoiceTarget.supplierPhone ||
                              matchedSupplier?.phone ||
                              "—"}
                          </p>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-1.5">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 pb-1.5 border-b border-slate-200/80 mb-2">
                            Purchase Info
                          </p>
                          <div className="flex justify-between">
                            <span className="text-slate-500">
                              Supplier Memo/Inv:
                            </span>
                            <span className="font-bold text-slate-900">—</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">
                              Receiving Branch:
                            </span>
                            <span className="font-bold text-slate-900">
                              {branchNameMap[invoiceTarget.branchId] ||
                                "Main Branch"}
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-slate-500">
                              Payment Status:
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                                st === "PAID"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : st === "PARTIAL"
                                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                                    : "bg-rose-50 text-[#DC2626] border border-rose-200"
                              }`}
                            >
                              {st}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Items Table */}
                      <div className="rounded-xl border border-slate-200 overflow-hidden">
                        <table className="w-full text-left border-collapse">
                          <thead className="bg-slate-50 border-b border-slate-200">
                            <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                              <th className="py-2.5 pl-4 pr-2">SL</th>
                              <th className="py-2.5 px-2.5">Part NO</th>
                              <th className="py-2.5 px-2.5">
                                Product Description
                              </th>
                              <th className="py-2.5 px-2.5 text-right">
                                IC Rate
                              </th>
                              <th className="py-2.5 px-2.5 text-right">
                                Unit Price
                              </th>
                              <th className="py-2.5 px-2.5 text-center">Qty</th>
                              <th className="py-2.5 pl-2.5 pr-4 text-right">
                                Total
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td className="py-3 pl-4 pr-2 text-slate-400">
                                1
                              </td>
                              <td className="py-3 px-2.5">
                                <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-700 font-mono text-[11px] font-bold">
                                  {matchedProd?.sku || "000000"}
                                </span>
                              </td>
                              <td className="py-3 px-2.5">
                                <p className="font-bold text-slate-900">
                                  {invoiceTarget.productTitle ||
                                    "Inventory Purchase"}
                                </p>
                                <p className="text-[10px] text-slate-400 font-mono">
                                  SKU: {skuSlug}
                                </p>
                              </td>
                              <td className="py-3 px-2.5 text-right font-bold text-blue-700 tabular-nums">
                                {fmtBDT(icRate)}
                              </td>
                              <td className="py-3 px-2.5 text-right tabular-nums">
                                <p className="font-bold text-slate-900">
                                  {fmtBDT(invoiceTarget.unitCost)}
                                </p>
                                <p className="text-[10px] text-amber-600 font-semibold">
                                  (IC + 12%)
                                </p>
                              </td>
                              <td className="py-3 px-2.5 text-center font-extrabold text-slate-900">
                                {invoiceTarget.quantity}
                              </td>
                              <td className="py-3 pl-2.5 pr-4 text-right font-black text-slate-900 tabular-nums">
                                {fmtBDT(invoiceTarget.totalAmount)}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      {/* Totals Card */}
                      <div className="flex justify-end">
                        <div className="w-full sm:w-72 rounded-xl border border-slate-200 overflow-hidden text-xs">
                          <div className="px-4 py-2.5 flex justify-between bg-slate-50/60">
                            <span className="text-slate-500">Sub Total:</span>
                            <strong className="text-slate-900 tabular-nums">
                              {fmtBDT(invoiceTarget.totalAmount)}
                            </strong>
                          </div>
                          <div className="px-4 py-3 flex justify-between bg-[#0F172A] text-white font-black text-sm">
                            <span>Grand Total:</span>
                            <span className="tabular-nums">
                              {fmtBDT(invoiceTarget.totalAmount)}
                            </span>
                          </div>
                          <div className="px-4 py-2.5 flex justify-between border-b border-slate-100 text-emerald-700 font-bold">
                            <span>Paid Amount:</span>
                            <span className="tabular-nums">
                              {fmtBDT(invoiceTarget.paidAmount)}
                            </span>
                          </div>
                          <div className="px-4 py-2.5 flex justify-between text-[#DC2626] font-extrabold">
                            <span>Due Balance:</span>
                            <span className="tabular-nums">
                              {fmtBDT(invoiceTarget.dueAmount)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Signatures */}
                      <div className="flex items-center justify-between pt-8 text-[11px] font-bold text-slate-600">
                        <div className="w-44 text-center border-t border-dashed border-slate-400 pt-2">
                          Received By / Store Keeper
                        </div>
                        <div className="w-44 text-center border-t border-dashed border-slate-400 pt-2">
                          Authorized Signature
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              );
            })()
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Update Purchase Payment Modal */}
      <Dialog
        open={payTarget !== null}
        onOpenChange={(open) => {
          if (!open) setPayTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[440px] rounded-2xl p-5 sm:p-6">
          <DialogHeader className="pb-2 border-b border-slate-100">
            <DialogTitle className="text-base font-extrabold text-slate-900">
              Update Purchase Payment
            </DialogTitle>
            <DialogDescription className="text-xs font-mono">
              {payTarget?.invoiceNo}
            </DialogDescription>
          </DialogHeader>

          {payTarget ? (
            <div className="space-y-4 text-xs pt-1">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[11px] text-slate-500">Total Bill</p>
                  <p className="text-sm font-black text-slate-900 mt-0.5 tabular-nums">
                    {fmtBDT(payTarget.totalAmount)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Current Paid</p>
                  <p className="text-sm font-black text-emerald-700 mt-0.5 tabular-nums">
                    {fmtBDT(payTarget.paidAmount)}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-800 block">
                  Total Paid Amount (৳) *
                </label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  max={payTarget.totalAmount}
                  value={payAmountInput}
                  onChange={(e) => setPayAmountInput(e.target.value)}
                  className="h-11 rounded-xl font-black text-base tabular-nums"
                />
                <div className="text-right">
                  <button
                    type="button"
                    onClick={() =>
                      setPayAmountInput(
                        String(Math.round(payTarget.totalAmount * 100) / 100)
                      )
                    }
                    className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    Set Full Paid ({fmtBDT(payTarget.totalAmount)})
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-800 block">
                  Payment Method
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                >
                  <option value="CASH">CASH (নগদ)</option>
                  <option value="BKASH">bKash (বিকাশ)</option>
                  <option value="NAGAD">Nagad (নগদ মোবাইল)</option>
                  <option value="BANK">Bank Transfer (ব্যাংক)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-800 block">
                  Transaction ID (Optional)
                </label>
                <Input
                  value={payTxnId}
                  onChange={(e) => setPayTxnId(e.target.value)}
                  placeholder="e.g. TRX-90218"
                  className="h-10 rounded-xl font-mono"
                />
              </div>
            </div>
          ) : null}

          <DialogFooter className="gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPayTarget(null)}
              className="h-10 rounded-xl font-bold cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleConfirmPay}
              className="h-10 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
            >
              Save Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
