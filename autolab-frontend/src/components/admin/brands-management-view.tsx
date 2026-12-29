"use client";

import React, { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Box,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  UploadCloud,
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
import type { AdminBrandRecord } from "@/types/admin";

interface BrandsManagementViewProps {
  onDataChanged?: () => void;
}

interface BrandMetaOverride {
  name?: string;
  slug?: string;
  serial?: number;
  logoUrl?: string;
  description?: string;
  isActive?: boolean;
}

function toSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function BrandsManagementView({
  onDataChanged,
}: BrandsManagementViewProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "HIDDEN">(
    "ALL"
  );
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Local optimistic overrides (until PATCH/DELETE brand endpoints exist)
  const [metaOverrides, setMetaOverrides] = useState<
    Record<string, BrandMetaOverride>
  >({});
  const [deletedIds, setDeletedIds] = useState<Record<string, true>>({});

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<
    (AdminBrandRecord & { serial: number; logoUrl?: string; description?: string }) | null
  >(null);
  const [brandName, setBrandName] = useState("");
  const [serialOrder, setSerialOrder] = useState("1");
  const [brandSlug, setBrandSlug] = useState("");
  const [autoSlug, setAutoSlug] = useState(true);
  const [logoPreview, setLogoPreview] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<AdminBrandRecord | null>(
    null
  );

  const brandsQuery = useQuery({
    queryKey: ["admin", "brands"],
    queryFn: () => adminApi.getBrands(),
  });

  const allBrands = useMemo(() => {
    return (brandsQuery.data ?? [])
      .filter((b) => !deletedIds[b._id])
      .map((b, idx) => {
        const ov = metaOverrides[b._id];
        return {
          ...b,
          name: ov?.name ?? b.name,
          slug: ov?.slug ?? b.slug,
          isActive: ov?.isActive ?? b.isActive,
          serial: ov?.serial ?? idx,
          logoUrl: ov?.logoUrl ?? "",
          description: ov?.description ?? "",
        };
      })
      .sort((a, b) => a.serial - b.serial);
  }, [brandsQuery.data, deletedIds, metaOverrides]);

  const counts = useMemo(() => {
    const active = allBrands.filter((b) => b.isActive).length;
    const hidden = allBrands.length - active;
    const assigned = allBrands.reduce((s, b) => s + (b.productCount || 0), 0);
    return {
      total: allBrands.length,
      active,
      hidden,
      assigned,
    };
  }, [allBrands]);

  const filteredBrands = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allBrands.filter((b) => {
      if (statusFilter === "ACTIVE" && !b.isActive) return false;
      if (statusFilter === "HIDDEN" && b.isActive) return false;
      if (q) {
        return (
          b.name.toLowerCase().includes(q) ||
          b.slug.toLowerCase().includes(q) ||
          (b.description || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allBrands, statusFilter, searchQuery]);

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createBrand({
        name: brandName.trim(),
        origin: "Global",
      }),
    onSuccess: (created) => {
      setMetaOverrides((prev) => ({
        ...prev,
        [created._id]: {
          slug: brandSlug.trim() || toSlug(brandName),
          serial: Math.max(0, Number(serialOrder || 0)),
          logoUrl: logoPreview,
          description: description.trim(),
          isActive,
        },
      }));
      toast.success(`Brand "${created.name}" created!`);
      setModalOpen(false);
      resetModal();
      void queryClient.invalidateQueries({ queryKey: ["admin", "brands"] });
      onDataChanged?.();
    },
    onError: (err) => {
      toast.error((err as Error).message || "Could not create brand");
    },
  });

  const resetModal = () => {
    setEditingBrand(null);
    setBrandName("");
    setSerialOrder(String(allBrands.length + 1));
    setBrandSlug("");
    setAutoSlug(true);
    setLogoPreview("");
    setDescription("");
    setIsActive(true);
  };

  const openCreateModal = () => {
    resetModal();
    setModalOpen(true);
  };

  const openEditModal = (
    b: AdminBrandRecord & { serial: number; logoUrl?: string; description?: string }
  ) => {
    setEditingBrand(b);
    setBrandName(b.name);
    setSerialOrder(String(b.serial));
    setBrandSlug(b.slug);
    setAutoSlug(false);
    setLogoPreview(b.logoUrl || "");
    setDescription(b.description || "");
    setIsActive(b.isActive);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandName.trim()) {
      toast.error("Brand Name is required");
      return;
    }
    if (editingBrand) {
      setMetaOverrides((prev) => ({
        ...prev,
        [editingBrand._id]: {
          name: brandName.trim(),
          slug: brandSlug.trim() || toSlug(brandName),
          serial: Math.max(0, Number(serialOrder || 0)),
          logoUrl: logoPreview,
          description: description.trim(),
          isActive,
        },
      }));
      toast.success(`Brand "${brandName.trim()}" updated`);
      setModalOpen(false);
      resetModal();
      return;
    }
    createMutation.mutate();
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    setDeletedIds((prev) => ({ ...prev, [deleteTarget._id]: true }));
    toast.info(`Brand "${deleteTarget.name}" removed from view`);
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-100 text-[#DC2626] flex items-center justify-center shrink-0">
            <Tag className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Brands &amp; Manufacturers
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              Set brand serial numbering, 2:1 logo, status, and monitor product
              counts.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="h-10 px-5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shadow-md shadow-red-500/20 cursor-pointer transition shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Brand</span>
        </button>
      </section>

      {/* 4 KPI Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Brands
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
              {counts.total}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-100 text-[#DC2626] flex items-center justify-center">
            <Tag className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Active Brands
            </p>
            <p className="text-2xl font-black text-emerald-600 mt-1 tabular-nums">
              {counts.active}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Hidden Brands
            </p>
            <p className="text-2xl font-black text-amber-600 mt-1 tabular-nums">
              {counts.hidden}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center">
            <EyeOff className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Assigned Products
            </p>
            <p className="text-2xl font-black text-indigo-600 mt-1 tabular-nums">
              {counts.assigned}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center">
            <Box className="w-5 h-5" />
          </div>
        </div>
      </section>

      {/* Toolbar */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search brand by name, slug or description..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-red-400"
          />
        </div>

        <div className="inline-flex items-center p-0.5 rounded-xl border border-slate-200 bg-slate-50">
          {(["ALL", "ACTIVE", "HIDDEN"] as const).map((key) => {
            const label =
              key === "ALL"
                ? `All (${counts.total})`
                : key === "ACTIVE"
                  ? `Active (${counts.active})`
                  : `Hidden (${counts.hidden})`;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`h-8 px-3 rounded-lg text-xs font-bold cursor-pointer transition ${
                  statusFilter === key
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center p-0.5 rounded-xl border border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className={`h-8 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition ${
              viewMode === "grid"
                ? "bg-white text-[#DC2626] shadow-xs"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Grid
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`h-8 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition ${
              viewMode === "list"
                ? "bg-white text-[#DC2626] shadow-xs"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <List className="w-3.5 h-3.5" />
            List
          </button>
        </div>
      </section>

      {/* Grid / List Content */}
      {brandsQuery.isPending ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : filteredBrands.length === 0 ? (
        <section className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center space-y-2">
          <Tag className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-700">No brands found</p>
          <p className="text-xs text-slate-400">
            Try adjusting your search or add a new brand.
          </p>
        </section>
      ) : viewMode === "grid" ? (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredBrands.map((b) => (
            <article
              key={b._id}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-3.5 flex flex-col gap-3"
            >
              {/* 2:1 Logo Box */}
              <div className="relative aspect-[2/1] rounded-xl border border-slate-200/80 bg-slate-50 flex items-center justify-center overflow-hidden">
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-extrabold">
                  #{b.serial}
                </span>
                <span
                  className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                    b.isActive
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}
                >
                  {b.isActive ? "ACTIVE" : "HIDDEN"}
                </span>
                {b.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={b.logoUrl}
                    alt={b.name}
                    className="w-full h-full object-contain p-3 bg-white"
                  />
                ) : (
                  <span className="text-xl font-black tracking-tight text-slate-800 uppercase">
                    {b.name}
                  </span>
                )}
                <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-slate-700/80 text-white text-[9px] font-bold">
                  2:1
                </span>
              </div>

              {/* Brand Name & Slug */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-slate-900 uppercase truncate">
                    {b.name}
                  </h3>
                  <p className="text-[11px] font-mono text-slate-400 truncate">
                    {b.slug}
                  </p>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              </div>

              {/* Metadata */}
              <div className="space-y-1.5 text-[11px] pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between text-slate-500">
                  <span>Website Serial:</span>
                  <button
                    type="button"
                    onClick={() => openEditModal(b)}
                    className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                  >
                    #{b.serial} <span className="text-slate-400 font-normal">(Edit)</span>
                  </button>
                </div>
                <div className="flex items-center justify-between text-slate-500">
                  <span>Assigned Products:</span>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold">
                    {b.productCount || 0} Products
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openEditModal(b)}
                  className="flex-1 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${b.name}`}
                  onClick={() => setDeleteTarget(b)}
                  className="w-9 h-9 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#DC2626] flex items-center justify-center cursor-pointer transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead className="bg-slate-50 border-b border-slate-200/80">
                <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-4 pr-2">Serial</th>
                  <th className="py-3 px-3">Brand Name</th>
                  <th className="py-3 px-3">Slug</th>
                  <th className="py-3 px-3 text-center">Products</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 pl-3 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredBrands.map((b) => (
                  <tr key={b._id} className="hover:bg-slate-50/70">
                    <td className="py-3 pl-4 pr-2 font-mono font-bold text-slate-600">
                      #{b.serial}
                    </td>
                    <td className="py-3 px-3 font-extrabold text-slate-900 uppercase">
                      {b.name}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-500">
                      {b.slug}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-bold">
                        {b.productCount || 0} Products
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${
                          b.isActive
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}
                      >
                        {b.isActive ? "ACTIVE" : "HIDDEN"}
                      </span>
                    </td>
                    <td className="py-3 pl-3 pr-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(b)}
                          className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(b)}
                          className="w-8 h-8 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#DC2626] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Add / Edit Brand Modal */}
      <Dialog
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) resetModal();
        }}
      >
        <DialogContent className="sm:max-w-[480px] rounded-2xl p-5 sm:p-6">
          <DialogHeader className="pb-2 border-b border-slate-100">
            <DialogTitle className="flex items-center gap-2.5 text-base font-extrabold text-slate-900">
              <span className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-100 text-[#DC2626] flex items-center justify-center">
                <Tag className="w-4 h-4" />
              </span>
              <span>{editingBrand ? "Edit Brand" : "Add New Brand"}</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              Serial Order controls positioning on the website.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 text-xs pt-1">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1">
                <label className="font-bold text-slate-700 block">
                  Brand Name <span className="text-[#DC2626]">*</span>
                </label>
                <Input
                  required
                  value={brandName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setBrandName(val);
                    if (autoSlug) setBrandSlug(toSlug(val));
                  }}
                  placeholder="e.g. Yamaha, Bajaj, Honda"
                  className="h-10 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Serial Order (#)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={serialOrder}
                  onChange={(e) => setSerialOrder(e.target.value)}
                  className="h-10 rounded-xl text-center font-bold"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-700">
                  Slug <span className="text-[#DC2626]">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setAutoSlug((v) => !v)}
                  className="text-[10px] font-bold text-[#DC2626] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  Auto sync ({autoSlug ? "ON" : "OFF"})
                </button>
              </div>
              <Input
                value={brandSlug}
                onChange={(e) => {
                  setAutoSlug(false);
                  setBrandSlug(e.target.value);
                }}
                placeholder="e.g. yamaha"
                className="h-10 rounded-xl font-mono"
              />
            </div>

            {/* 2:1 Logo Upload */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-slate-800">
                  Brand Logo Image
                </span>
                <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[#DC2626] text-[10px] font-bold">
                  2:1 Ratio
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Logo will display in a 2:1 aspect ratio with rounded corners and
                clean white background.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-32 rounded-xl border-2 border-dashed border-rose-200 bg-rose-50/30 hover:bg-rose-50/60 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition overflow-hidden"
              >
                {logoPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoPreview}
                    alt="Logo preview"
                    className="w-full h-full object-contain p-2 bg-white"
                  />
                ) : (
                  <>
                    <UploadCloud className="w-6 h-6 text-[#DC2626]" />
                    <span className="font-bold text-[#DC2626]">
                      Upload Logo
                    </span>
                    <span className="text-[10px] text-rose-400">
                      Ratio 2:1 recommended (e.g. 600×300 px)
                    </span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short description or info about this manufacturer..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs resize-none focus:outline-none focus:border-red-400"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Status</label>
              <select
                value={isActive ? "ACTIVE" : "HIDDEN"}
                onChange={(e) => setIsActive(e.target.value === "ACTIVE")}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
              >
                <option value="ACTIVE">
                  Active (Visible in website &amp; products)
                </option>
                <option value="HIDDEN">Hidden (Not visible on website)</option>
              </select>
            </div>

            <DialogFooter className="pt-3 border-t border-slate-100 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="rounded-xl cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
              >
                {createMutation.isPending
                  ? "Saving..."
                  : editingBrand
                    ? "Update Brand"
                    : "Create Brand"}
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
              Delete {deleteTarget?.name}?
            </DialogTitle>
            <DialogDescription className="text-xs">
              This will remove the brand from the current list.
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
