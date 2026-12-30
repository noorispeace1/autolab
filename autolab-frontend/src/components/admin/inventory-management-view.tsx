"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Box,
  ChevronRight,
  History,
  Minus,
  Plus,
  RefreshCw,
  Search,
  TrendingUp,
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
import {
  TablePagination,
  usePagination,
} from "@/components/admin/table-pagination";
import type { AdminBranch, AdminProduct } from "@/types/admin";

interface InventoryManagementViewProps {
  branchId: string;
  branches: AdminBranch[];
  onBack?: () => void;
  onDataChanged?: () => void;
}

type StockStatusFilter = "ALL" | "OUT" | "LOW" | "GOOD";

const fmtBDT = (v: number) =>
  `৳${Number(v || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

function getStockStatus(p: AdminProduct): Exclude<StockStatusFilter, "ALL"> {
  if (p.stock <= 0) return "OUT";
  if (p.stock <= Math.max(p.lowStockThreshold || 5, 10)) return "LOW";
  return "GOOD";
}

export function InventoryManagementView({
  branchId,
  branches,
  onBack,
  onDataChanged,
}: InventoryManagementViewProps) {
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState("");
  const [zoneFilter, setZoneFilter] = useState("ALL");
  const [selectedBranch, setSelectedBranch] = useState(branchId || "all");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<StockStatusFilter>("ALL");

  const [adjustTarget, setAdjustTarget] = useState<AdminProduct | null>(null);
  const [adjustValue, setAdjustValue] = useState("");

  const productsQuery = useQuery({
    queryKey: ["admin", "products", selectedBranch],
    queryFn: () => adminApi.getProducts(selectedBranch),
  });

  const zonesQuery = useQuery({
    queryKey: ["admin", "zones"],
    queryFn: () => adminApi.getZones(),
  });

  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data]);
  const zones = useMemo(() => zonesQuery.data ?? [], [zonesQuery.data]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set).sort();
  }, [products]);

  const counts = useMemo(() => {
    let out = 0;
    let low = 0;
    let good = 0;
    let totalValue = 0;
    for (const p of products) {
      const st = getStockStatus(p);
      if (st === "OUT") out++;
      else if (st === "LOW") low++;
      else good++;
      totalValue += p.stock * p.sellingPrice;
    }
    return { total: products.length, out, low, good, totalValue };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "ALL" && p.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && getStockStatus(p) !== statusFilter) {
        return false;
      }
      if (q) {
        return (
          p.title.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, categoryFilter, statusFilter, searchQuery]);

  const stockMutation = useMutation({
    mutationFn: ({ id, stock }: { id: string; stock: number }) =>
      adminApi.updateStock(id, stock),
    onSuccess: (updated) => {
      toast.success(`Stock updated: ${updated.title} → ${updated.stock}`);
      setAdjustTarget(null);
      setAdjustValue("");
      void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      onDataChanged?.();
    },
    onError: (err) => {
      toast.error((err as Error).message || "Failed to update stock");
    },
  });

  const handleStep = (p: AdminProduct, delta: number) => {
    const next = Math.max(0, p.stock + delta);
    stockMutation.mutate({ id: p._id, stock: next });
  };

  const pagination = usePagination(filteredProducts, 10);

  return (
    <div className="space-y-4">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Dashboard</span>
        </button>
      ) : null}

      {/* Header */}
      <div className="px-1">
        <h2 className="text-xl sm:text-2xl font-black text-[#DC2626] tracking-tight flex items-center gap-2">
          <Box className="w-6 h-6 text-[#DC2626]" />
          <span>Inventory Management</span>
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Centralized stock control &amp; monitoring
        </p>
      </div>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => setStatusFilter("ALL")}
          className="text-left bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 flex items-center justify-between hover:border-slate-300 transition cursor-pointer"
        >
          <div>
            <p className="text-[11px] font-bold text-slate-500">
              Total Products
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
              {counts.total}
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("OUT")}
          className="text-left bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 flex items-center justify-between hover:border-rose-300 transition cursor-pointer"
        >
          <div>
            <p className="text-[11px] font-bold text-slate-500">Out of Stock</p>
            <p className="text-2xl font-black text-[#DC2626] mt-1 tabular-nums">
              {counts.out}
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-rose-400" />
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("LOW")}
          className="text-left bg-white rounded-2xl border border-amber-200 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 flex items-center justify-between hover:border-amber-400 transition cursor-pointer"
        >
          <div>
            <p className="text-[11px] font-bold text-slate-500">Low Stock</p>
            <p className="text-2xl font-black text-amber-600 mt-1 tabular-nums">
              {counts.low}
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-amber-400" />
        </button>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-slate-500">Total Value</p>
            <p className="text-2xl font-black text-emerald-600 mt-1 tabular-nums truncate">
              {fmtBDT(counts.totalValue)}
            </p>
          </div>
          <TrendingUp className="w-5 h-5 text-emerald-400 shrink-0" />
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-3.5 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-rose-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by product name, brand..."
            className="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs focus:outline-none focus:border-red-400"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by zone"
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <option value="ALL">All Zones (সকল জোন)</option>
              {zones.map((z) => (
                <option key={z._id} value={z._id}>
                  {z.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by branch"
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <option value="all">All Branches (মোট মজুদ)</option>
              {branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: "ALL", label: `All (${counts.total})` },
                { key: "OUT", label: `Out (${counts.out})` },
                { key: "LOW", label: `Low (${counts.low})` },
                { key: "GOOD", label: `Good (${counts.good})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`h-8 px-3 rounded-full text-xs font-bold cursor-pointer transition ${
                  statusFilter === tab.key
                    ? "bg-[#DC2626] text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {tab.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() =>
                void queryClient.invalidateQueries({
                  queryKey: ["admin", "products"],
                })
              }
              className="h-8 px-3 rounded-full border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-[#DC2626] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw
                className={`w-3 h-3 ${
                  productsQuery.isFetching ? "animate-spin" : ""
                }`}
              />
              Refresh
            </button>
          </div>
        </div>
      </section>

      {/* Inventory Table */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
        {productsQuery.isPending ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-14 rounded-xl bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Box className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">
              No inventory records found
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead className="bg-slate-50/80 border-b border-slate-200/80">
                <tr className="text-[11px] font-bold text-slate-500">
                  <th className="py-3 pl-5 pr-3">Product</th>
                  <th className="py-3 px-3">Brand</th>
                  <th className="py-3 px-3 text-center">
                    Total Stock (মোট স্টক)
                  </th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-right">Price</th>
                  <th className="py-3 px-3 text-right">Value</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {pagination.paginatedItems.map((p) => {
                  const st = getStockStatus(p);
                  return (
                    <tr key={p._id} className="hover:bg-slate-50/70">
                      <td className="py-3 pl-5 pr-3">
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                            <Box className="w-4 h-4" />
                          </span>
                          <span className="font-bold text-slate-900 uppercase">
                            {p.title}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600">{p.brand}</td>
                      <td className="py-3 px-3 text-center font-black text-slate-900 tabular-nums">
                        {p.stock}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                            st === "OUT"
                              ? "bg-rose-50 text-[#DC2626] border border-rose-200"
                              : st === "LOW"
                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {st === "OUT" ? "Out" : st === "LOW" ? "Low" : "Good"}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-slate-700 tabular-nums">
                        {fmtBDT(p.sellingPrice)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-slate-900 tabular-nums">
                        {fmtBDT(p.stock * p.sellingPrice)}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            title="Add 1 stock"
                            disabled={stockMutation.isPending}
                            onClick={() => handleStep(p, 1)}
                            className="w-7 h-7 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-600 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Remove 1 stock"
                            disabled={stockMutation.isPending || p.stock <= 0}
                            onClick={() => handleStep(p, -1)}
                            className="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 text-[#DC2626] disabled:opacity-40 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Set exact stock"
                            onClick={() => {
                              setAdjustTarget(p);
                              setAdjustValue(String(p.stock));
                            }}
                            className="w-7 h-7 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-600 flex items-center justify-center cursor-pointer"
                          >
                            <History className="w-3.5 h-3.5" />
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

      {!productsQuery.isPending && filteredProducts.length > 0 ? (
        <TablePagination
          currentPage={pagination.currentPage}
          pageSize={pagination.pageSize}
          totalItems={pagination.totalItems}
          onPageChange={pagination.setCurrentPage}
          onPageSizeChange={pagination.setPageSize}
          itemLabel="products"
        />
      ) : null}

      {/* Adjust Stock Modal */}
      <Dialog
        open={adjustTarget !== null}
        onOpenChange={(open) => {
          if (!open) setAdjustTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-xs rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold">
              Adjust Stock
            </DialogTitle>
            <DialogDescription className="text-xs">
              {adjustTarget?.title}
            </DialogDescription>
          </DialogHeader>
          <Input
            type="number"
            min={0}
            value={adjustValue}
            onChange={(e) => setAdjustValue(e.target.value)}
            className="h-10 rounded-xl font-bold"
          />
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAdjustTarget(null)}
              className="rounded-xl cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={stockMutation.isPending}
              onClick={() => {
                if (!adjustTarget) return;
                stockMutation.mutate({
                  id: adjustTarget._id,
                  stock: Math.max(0, Number(adjustValue || 0)),
                });
              }}
              className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
            >
              Save Stock
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
