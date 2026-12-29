"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Box,
  Calendar,
  Copy,
  Globe,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Ticket,
  Trash2,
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
import type { AdminCouponRecord } from "@/types/admin";

interface CouponsManagementViewProps {
  onDataChanged?: () => void;
}

interface CouponMetaOverride {
  description?: string;
  scope?: "GLOBAL" | "PRODUCT";
  productCount?: number;
  maxDiscountCap?: string;
}

const fmtBDT = (v: number) =>
  `৳${Number(v || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

function fmtExpiry(iso: string): { text: string; isExpired: boolean } {
  if (!iso) return { text: "No Expiry", isExpired: false };
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return { text: iso, isExpired: false };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return {
    text: dt.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
    isExpired: dt.getTime() < today.getTime(),
  };
}

function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SAVE${suffix}`;
}

export function CouponsManagementView({
  onDataChanged,
}: CouponsManagementViewProps) {
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState("");
  const [scopeFilter, setScopeFilter] = useState<"ALL" | "GLOBAL" | "PRODUCT">(
    "ALL"
  );
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE" | "EXPIRED"
  >("ALL");

  // Local optimistic metadata (until backend stores description/scope)
  const [metaOverrides, setMetaOverrides] = useState<
    Record<string, CouponMetaOverride>
  >({});
  const [deletedIds, setDeletedIds] = useState<Record<string, true>>({});

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<AdminCouponRecord | null>(
    null
  );
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED">(
    "PERCENT"
  );
  const [discountValue, setDiscountValue] = useState("10");
  const [scope, setScope] = useState<"GLOBAL" | "PRODUCT">("GLOBAL");
  const [minSpend, setMinSpend] = useState("");
  const [maxDiscountCap, setMaxDiscountCap] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<AdminCouponRecord | null>(
    null
  );

  const couponsQuery = useQuery({
    queryKey: ["admin", "coupons"],
    queryFn: () => adminApi.getCoupons(),
  });

  const allCoupons = useMemo(() => {
    return (couponsQuery.data ?? [])
      .filter((c) => !deletedIds[c._id])
      .map((c) => {
        const meta = metaOverrides[c._id];
        const expiry = fmtExpiry(c.expiresAt);
        return {
          ...c,
          description: meta?.description ?? "",
          scope: meta?.scope ?? ("GLOBAL" as const),
          productCount: meta?.productCount ?? 0,
          expiryText: expiry.text,
          isExpired: expiry.isExpired,
        };
      });
  }, [couponsQuery.data, deletedIds, metaOverrides]);

  const filteredCoupons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCoupons.filter((c) => {
      if (scopeFilter !== "ALL" && c.scope !== scopeFilter) return false;
      if (statusFilter === "EXPIRED" && !c.isExpired) return false;
      if (statusFilter === "ACTIVE" && (c.isExpired || !c.isActive)) {
        return false;
      }
      if (statusFilter === "INACTIVE" && (c.isExpired || c.isActive)) {
        return false;
      }
      if (q) {
        return (
          c.code.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allCoupons, scopeFilter, statusFilter, searchQuery]);

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createCoupon({
        code: code.trim().toUpperCase(),
        discountType,
        discountValue: Number(discountValue || 0),
        minSpend: Number(minSpend || 0),
        usageLimit: Number(usageLimit || 0),
        expiresAt: expiresAt || undefined,
      }),
    onSuccess: (created) => {
      setMetaOverrides((prev) => ({
        ...prev,
        [created._id]: {
          description: description.trim(),
          scope,
          productCount: scope === "PRODUCT" ? 1 : 0,
          maxDiscountCap: maxDiscountCap.trim(),
        },
      }));
      toast.success(`Coupon "${created.code}" created!`);
      setModalOpen(false);
      resetModal();
      void queryClient.invalidateQueries({ queryKey: ["admin", "coupons"] });
      onDataChanged?.();
    },
    onError: (err) => {
      toast.error((err as Error).message || "Could not create coupon");
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => adminApi.toggleCoupon(id),
    onSuccess: (updated) => {
      toast.success(
        `Coupon "${updated.code}" is now ${updated.isActive ? "Active" : "Inactive"}`
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "coupons"] });
    },
    onError: (err) => {
      toast.error((err as Error).message || "Failed to toggle coupon");
    },
  });

  const resetModal = () => {
    setEditingCoupon(null);
    setCode("");
    setDescription("");
    setDiscountType("PERCENT");
    setDiscountValue("10");
    setScope("GLOBAL");
    setMinSpend("");
    setMaxDiscountCap("");
    setExpiresAt("");
    setUsageLimit("");
    setIsActive(true);
  };

  const openEditModal = (
    c: AdminCouponRecord & {
      description: string;
      scope: "GLOBAL" | "PRODUCT";
    }
  ) => {
    setEditingCoupon(c);
    setCode(c.code);
    setDescription(c.description);
    setDiscountType(c.discountType);
    setDiscountValue(String(c.discountValue));
    setScope(c.scope);
    setMinSpend(c.minSpend ? String(c.minSpend) : "");
    setExpiresAt(c.expiresAt ? c.expiresAt.slice(0, 10) : "");
    setUsageLimit(c.usageLimit ? String(c.usageLimit) : "");
    setIsActive(c.isActive);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      toast.error("Coupon code is required");
      return;
    }
    if (!Number(discountValue) || Number(discountValue) <= 0) {
      toast.error("Enter a valid discount value");
      return;
    }
    if (editingCoupon) {
      setMetaOverrides((prev) => ({
        ...prev,
        [editingCoupon._id]: {
          description: description.trim(),
          scope,
          productCount: scope === "PRODUCT" ? 1 : 0,
          maxDiscountCap: maxDiscountCap.trim(),
        },
      }));
      toast.success(`Coupon "${code.trim().toUpperCase()}" updated`);
      setModalOpen(false);
      resetModal();
      return;
    }
    createMutation.mutate();
  };

  const handleCopy = (value: string) => {
    void navigator.clipboard?.writeText(value);
    toast.success(`Copied "${value}"`);
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    setDeletedIds((prev) => ({ ...prev, [deleteTarget._id]: true }));
    toast.info(`Removed coupon "${deleteTarget.code}" from view`);
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-100 text-[#DC2626] flex items-center justify-center shrink-0">
            <Ticket className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Coupons Management
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              Create and manage global and product-wise discount coupons
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            resetModal();
            setModalOpen(true);
          }}
          className="h-10 px-5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shadow-md shadow-red-500/20 cursor-pointer transition shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create Coupon</span>
        </button>
      </section>

      {/* Filter Toolbar */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[220px] max-w-[340px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search code or description..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-red-400"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter by scope"
            value={scopeFilter}
            onChange={(e) =>
              setScopeFilter(e.target.value as "ALL" | "GLOBAL" | "PRODUCT")
            }
            className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <option value="ALL">All Scopes</option>
            <option value="GLOBAL">Global (All Items)</option>
            <option value="PRODUCT">Product-Wise</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as "ALL" | "ACTIVE" | "INACTIVE" | "EXPIRED"
              )
            }
            className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="EXPIRED">Expired</option>
          </select>
        </div>
      </section>

      {/* Coupons Table */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
        {couponsQuery.isPending ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-14 rounded-xl bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : filteredCoupons.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Ticket className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No coupons found</p>
            <p className="text-xs text-slate-400">
              Create your first discount coupon to get started.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead className="bg-slate-50/80 border-b border-slate-200/80">
                <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-5 pr-3">Coupon Code</th>
                  <th className="py-3 px-3">Discount</th>
                  <th className="py-3 px-3">Scope / Target</th>
                  <th className="py-3 px-3">Min Order</th>
                  <th className="py-3 px-3">Expiry</th>
                  <th className="py-3 px-3">Usage</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredCoupons.map((c) => {
                  const statusLabel = c.isExpired
                    ? "Expired"
                    : c.isActive
                      ? "Active"
                      : "Inactive";
                  return (
                    <tr key={c._id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pl-5 pr-3">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 font-mono font-extrabold text-slate-900">
                            {c.code}
                          </span>
                          <button
                            type="button"
                            title="Copy code"
                            onClick={() => handleCopy(c.code)}
                            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {c.description ? (
                          <p className="text-[11px] text-slate-400 mt-1">
                            {c.description}
                          </p>
                        ) : null}
                      </td>

                      <td className="py-3.5 px-3 font-extrabold text-emerald-700">
                        {c.discountType === "PERCENT"
                          ? `${c.discountValue}%`
                          : fmtBDT(c.discountValue)}{" "}
                        <span className="text-[10px] font-bold">OFF</span>
                      </td>

                      <td className="py-3.5 px-3">
                        {c.scope === "PRODUCT" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-purple-200 bg-purple-50 text-purple-700 text-[11px] font-bold">
                            <Box className="w-3 h-3" />
                            {c.productCount || 1} Products
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-blue-200 bg-blue-50 text-blue-700 text-[11px] font-bold">
                            <Globe className="w-3 h-3" />
                            Global (All Items)
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-3 font-semibold text-slate-700 tabular-nums">
                        {fmtBDT(c.minSpend)}
                      </td>

                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            c.isExpired ? "text-[#DC2626]" : "text-slate-600"
                          }`}
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          {c.expiryText}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 tabular-nums">
                        <strong className="text-slate-900">
                          {c.usedCount}
                        </strong>{" "}
                        <span className="text-slate-400">
                          / {c.usageLimit > 0 ? c.usageLimit : "∞"}
                        </span>
                      </td>

                      <td className="py-3.5 px-3">
                        <button
                          type="button"
                          disabled={c.isExpired || toggleMutation.isPending}
                          onClick={() => toggleMutation.mutate(c._id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer disabled:cursor-default ${
                            c.isExpired
                              ? "bg-rose-50 border-rose-200 text-[#DC2626]"
                              : c.isActive
                                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                : "bg-slate-100 border-slate-200 text-slate-500"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              c.isExpired
                                ? "bg-[#DC2626]"
                                : c.isActive
                                  ? "bg-emerald-500"
                                  : "bg-slate-400"
                            }`}
                          />
                          {statusLabel}
                        </button>
                      </td>

                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            title="Edit coupon"
                            onClick={() => openEditModal(c)}
                            className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete coupon"
                            onClick={() => setDeleteTarget(c)}
                            className="w-8 h-8 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-[#DC2626] flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create / Edit Coupon Modal */}
      <Dialog
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) resetModal();
        }}
      >
        <DialogContent className="sm:max-w-[520px] rounded-2xl p-5 sm:p-6">
          <DialogHeader className="pb-2 border-b border-slate-100">
            <DialogTitle className="flex items-center gap-2.5 text-base font-extrabold text-slate-900">
              <span className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-100 text-[#DC2626] flex items-center justify-center">
                <Ticket className="w-4 h-4" />
              </span>
              <span>
                {editingCoupon ? "Edit Coupon" : "Create New Coupon"}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              Configure discount rules, applicability and validity
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 text-xs pt-1">
            {/* Code + Generate */}
            <div className="space-y-1">
              <label className="text-[11px] font-extrabold uppercase tracking-wide text-slate-700 block">
                Coupon Code <span className="text-[#DC2626]">*</span>
              </label>
              <div className="flex gap-2">
                <Input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="E.G. SUMMER2026, MOTOLAB10"
                  className="h-10 rounded-xl font-mono font-bold uppercase"
                />
                <button
                  type="button"
                  onClick={() => setCode(generateCode())}
                  className="h-10 px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#DC2626]" />
                  Generate
                </button>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1">
              <label className="text-[11px] font-extrabold uppercase tracking-wide text-slate-700 block">
                Description / Note (Optional)
              </label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. 10% discount on all motorcycle accessories"
                className="h-10 rounded-xl"
              />
            </div>

            {/* Discount Type & Value */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold uppercase tracking-wide text-slate-700 block">
                  Discount Type <span className="text-[#DC2626]">*</span>
                </label>
                <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200/70 gap-1">
                  <button
                    type="button"
                    onClick={() => setDiscountType("PERCENT")}
                    className={`h-8 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                      discountType === "PERCENT"
                        ? "bg-white text-[#DC2626] shadow-xs"
                        : "text-slate-600"
                    }`}
                  >
                    Percentage (%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountType("FIXED")}
                    className={`h-8 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                      discountType === "FIXED"
                        ? "bg-white text-[#DC2626] shadow-xs"
                        : "text-slate-600"
                    }`}
                  >
                    Fixed (৳)
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-extrabold uppercase tracking-wide text-slate-700 block">
                  Discount Value ({discountType === "PERCENT" ? "%" : "৳"}){" "}
                  <span className="text-[#DC2626]">*</span>
                </label>
                <Input
                  type="number"
                  min={1}
                  required
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="h-10 rounded-xl font-bold"
                />
              </div>
            </div>

            {/* Coupon Scope */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-extrabold uppercase tracking-wide text-slate-700 block">
                Coupon Scope <span className="text-[#DC2626]">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setScope("GLOBAL")}
                  className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition ${
                    scope === "GLOBAL"
                      ? "border-[#DC2626] bg-rose-50/50"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      scope === "GLOBAL"
                        ? "bg-[#DC2626] text-white"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    <Globe className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 text-xs leading-tight">
                      Global (Cart-Wide)
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Applies to entire order subtotal
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setScope("PRODUCT")}
                  className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition ${
                    scope === "PRODUCT"
                      ? "border-[#DC2626] bg-rose-50/50"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      scope === "PRODUCT"
                        ? "bg-[#DC2626] text-white"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    <Box className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 text-xs leading-tight">
                      Product-Wise
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Applies only to selected products
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Min Purchase & Max Cap */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold uppercase tracking-wide text-slate-700 block">
                  Min Purchase Amount (৳)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={minSpend}
                  onChange={(e) => setMinSpend(e.target.value)}
                  placeholder="0 (No minimum)"
                  className="h-10 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold uppercase tracking-wide text-slate-700 block">
                  Max Discount Cap (৳, Optional)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={maxDiscountCap}
                  onChange={(e) => setMaxDiscountCap(e.target.value)}
                  placeholder="e.g. 500"
                  className="h-10 rounded-xl"
                />
              </div>
            </div>

            {/* Expiry & Usage Limit */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold uppercase tracking-wide text-slate-700 block">
                  Expiry Date (Optional)
                </label>
                <Input
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="h-10 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold uppercase tracking-wide text-slate-700 block">
                  Usage Limit (Optional)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={usageLimit}
                  onChange={(e) => setUsageLimit(e.target.value)}
                  placeholder="Unlimited"
                  className="h-10 rounded-xl"
                />
              </div>
            </div>

            {/* Active Status Switch */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <div>
                <p className="font-bold text-slate-900">Active Status</p>
                <p className="text-[10px] text-slate-500">
                  Enable or disable this coupon code
                </p>
              </div>
              <button
                type="button"
                aria-label="Toggle active status"
                onClick={() => setIsActive((v) => !v)}
                className={`w-11 h-6 rounded-full flex items-center px-0.5 transition cursor-pointer ${
                  isActive
                    ? "bg-[#DC2626] justify-end"
                    : "bg-slate-300 justify-start"
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
              </button>
            </div>

            <DialogFooter className="grid grid-cols-2 gap-2.5 pt-2 sm:space-x-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="h-11 rounded-xl font-bold cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                className="h-11 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
              >
                {createMutation.isPending
                  ? "Saving..."
                  : editingCoupon
                    ? "Update Coupon"
                    : "Create Coupon"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold text-[#DC2626]">
              Delete {deleteTarget?.code}?
            </DialogTitle>
            <DialogDescription className="text-xs">
              This will remove the coupon from the management list.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              className="rounded-xl cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleDelete}
              className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
