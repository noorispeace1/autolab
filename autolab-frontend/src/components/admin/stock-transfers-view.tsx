"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  Plus,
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
import type { AdminBranch } from "@/types/admin";

interface StockTransfersViewProps {
  branches: AdminBranch[];
  onDataChanged?: () => void;
}

const fmtDate = (iso: string) => {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export function StockTransfersView({
  branches,
  onDataChanged,
}: StockTransfersViewProps) {
  const queryClient = useQueryClient();

  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [destFilter, setDestFilter] = useState("ALL");

  // Modals
  const [transferOpen, setTransferOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);

  // Transfer Form
  const [productTitle, setProductTitle] = useState("");
  const [fromBranch, setFromBranch] = useState(branches[0]?.name || "");
  const [toBranch, setToBranch] = useState(branches[1]?.name || "");
  const [quantity, setQuantity] = useState("1");

  // Adjust / Damage Form
  const [adjustProductId, setAdjustProductId] = useState("");
  const [adjustQty, setAdjustQty] = useState("1");
  const [adjustReason, setAdjustReason] = useState("Damaged in transit");

  const transfersQuery = useQuery({
    queryKey: ["admin", "transfers"],
    queryFn: () => adminApi.getTransfers(),
  });

  const productsQuery = useQuery({
    queryKey: ["admin", "products", "all"],
    queryFn: () => adminApi.getProducts("all"),
  });

  const transfers = useMemo(
    () => transfersQuery.data ?? [],
    [transfersQuery.data]
  );
  const products = useMemo(
    () => productsQuery.data ?? [],
    [productsQuery.data]
  );

  const sourceOptions = useMemo(() => {
    const set = new Set<string>(branches.map((b) => b.name));
    for (const t of transfers) set.add(t.fromBranch);
    return Array.from(set).filter(Boolean);
  }, [branches, transfers]);

  const destOptions = useMemo(() => {
    const set = new Set<string>(branches.map((b) => b.name));
    for (const t of transfers) set.add(t.toBranch);
    return Array.from(set).filter(Boolean);
  }, [branches, transfers]);

  const filteredTransfers = useMemo(() => {
    return transfers.filter((t) => {
      if (sourceFilter !== "ALL" && t.fromBranch !== sourceFilter) return false;
      if (destFilter !== "ALL" && t.toBranch !== destFilter) return false;
      return true;
    });
  }, [transfers, sourceFilter, destFilter]);

  const transferMutation = useMutation({
    mutationFn: () =>
      adminApi.createTransfer({
        productTitle: productTitle.trim(),
        fromBranch: fromBranch.trim(),
        toBranch: toBranch.trim(),
        quantity: Math.max(1, Number(quantity || 1)),
      }),
    onSuccess: (created) => {
      toast.success(`Transfer ${created.transferNo} recorded!`);
      setTransferOpen(false);
      setProductTitle("");
      setQuantity("1");
      void queryClient.invalidateQueries({ queryKey: ["admin", "transfers"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      onDataChanged?.();
    },
    onError: (err) => {
      toast.error((err as Error).message || "Failed to create transfer");
    },
  });

  const adjustMutation = useMutation({
    mutationFn: () => {
      const target = products.find((p) => p._id === adjustProductId);
      if (!target) throw new Error("Select a product");
      const nextStock = Math.max(0, target.stock - Math.max(1, Number(adjustQty || 1)));
      return adminApi.updateStock(target._id, nextStock);
    },
    onSuccess: (updated) => {
      toast.success(
        `Adjusted stock for ${updated.title} (${adjustReason}) → ${updated.stock}`
      );
      setAdjustOpen(false);
      setAdjustProductId("");
      setAdjustQty("1");
      void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      onDataChanged?.();
    },
    onError: (err) => {
      toast.error((err as Error).message || "Failed to adjust stock");
    },
  });

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-[#DC2626] flex items-center justify-center shrink-0">
            <ArrowLeftRight className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Stock Transfers &amp; Adjustments (স্টক ট্রান্সফার)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Transfer products between branches and record damaged/loss
              adjustments
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setAdjustOpen(true)}
            className="h-10 px-4 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-[#DC2626] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Adjust Stock / Damaged</span>
          </button>

          <button
            type="button"
            onClick={() => setTransferOpen(true)}
            className="h-10 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm shadow-red-500/20 cursor-pointer transition"
          >
            <Plus className="w-4 h-4" />
            <span>New Stock Transfer</span>
          </button>
        </div>
      </section>

      {/* Branch Filter Bar */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 py-3 flex flex-col md:flex-row md:items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 shrink-0">
          <Building2 className="w-3.5 h-3.5" />
          Branch Filter:
        </span>

        <select
          aria-label="Filter by source branch"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="flex-1 h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <option value="ALL">All Source Branches (সোর্স ব্রাঞ্চ: সবগুলো)</option>
          {sourceOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by destination branch"
          value={destFilter}
          onChange={(e) => setDestFilter(e.target.value)}
          className="flex-1 h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <option value="ALL">
            All Destination Branches (ডেস্টিনেশন ব্রাঞ্চ: সবগুলো)
          </option>
          {destOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </section>

      {/* Transfers Table */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
        {transfersQuery.isPending ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-14 rounded-xl bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : filteredTransfers.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <ArrowLeftRight className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">
              No stock transfers found
            </p>
            <p className="text-xs text-slate-400">
              Create a new transfer to move inventory between branches.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead className="bg-slate-50/80 border-b border-slate-200/80">
                <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-5 pr-3">Transfer ID &amp; Date</th>
                  <th className="py-3 px-3">From (Source)</th>
                  <th className="py-3 px-3">To (Destination)</th>
                  <th className="py-3 px-3">Items Transferred</th>
                  <th className="py-3 pl-3 pr-5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredTransfers.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pl-5 pr-3">
                      <p className="font-mono font-extrabold text-slate-900">
                        {t.transferNo}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {fmtDate(t.createdAt)}
                      </p>
                    </td>
                    <td className="py-3.5 px-3 font-semibold text-slate-800">
                      {t.fromBranch}
                    </td>
                    <td className="py-3.5 px-3 font-semibold text-slate-800">
                      {t.toBranch}
                    </td>
                    <td className="py-3.5 px-3">
                      <strong className="text-slate-900">{t.quantity}×</strong>{" "}
                      <span className="text-slate-700">{t.productTitle}</span>
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-extrabold uppercase">
                        <CheckCircle2 className="w-3 h-3" />
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* New Stock Transfer Modal */}
      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold">
              New Stock Transfer
            </DialogTitle>
            <DialogDescription className="text-xs">
              Move product stock from one branch to another.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!productTitle.trim() || !fromBranch || !toBranch) {
                toast.error("Please fill in all fields");
                return;
              }
              transferMutation.mutate();
            }}
            className="space-y-3 text-xs"
          >
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Product</label>
              <select
                required
                value={productTitle}
                onChange={(e) => setProductTitle(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs"
              >
                <option value="">Select product...</option>
                {products.map((p) => (
                  <option key={p._id} value={p.title}>
                    {p.title} (Stock: {p.stock})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  From Branch
                </label>
                <select
                  required
                  value={fromBranch}
                  onChange={(e) => setFromBranch(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                >
                  <option value="">Select...</option>
                  {branches.map((b) => (
                    <option key={b._id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  To Branch
                </label>
                <select
                  required
                  value={toBranch}
                  onChange={(e) => setToBranch(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs"
                >
                  <option value="">Select...</option>
                  {branches.map((b) => (
                    <option key={b._id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Quantity</label>
              <Input
                type="number"
                min={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="h-10 rounded-xl font-bold"
              />
            </div>
            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setTransferOpen(false)}
                className="rounded-xl cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={transferMutation.isPending}
                className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
              >
                {transferMutation.isPending
                  ? "Transferring..."
                  : "Confirm Transfer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Adjust Stock / Damaged Modal */}
      <Dialog open={adjustOpen} onOpenChange={setAdjustOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold text-[#DC2626]">
              Adjust Stock / Damaged
            </DialogTitle>
            <DialogDescription className="text-xs">
              Deduct damaged or lost items from current stock.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              adjustMutation.mutate();
            }}
            className="space-y-3 text-xs"
          >
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Product</label>
              <select
                required
                value={adjustProductId}
                onChange={(e) => setAdjustProductId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs"
              >
                <option value="">Select product...</option>
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title} (Stock: {p.stock})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Quantity to Deduct
              </label>
              <Input
                type="number"
                min={1}
                required
                value={adjustQty}
                onChange={(e) => setAdjustQty(e.target.value)}
                className="h-10 rounded-xl font-bold"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Reason</label>
              <Input
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="e.g. Damaged in transit"
                className="h-10 rounded-xl"
              />
            </div>
            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAdjustOpen(false)}
                className="rounded-xl cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={adjustMutation.isPending}
                className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
              >
                {adjustMutation.isPending ? "Saving..." : "Record Adjustment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
