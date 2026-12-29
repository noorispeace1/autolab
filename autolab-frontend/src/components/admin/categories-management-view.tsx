"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  FolderPlus,
  FolderTree,
  Image as ImageIcon,
  Layers,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  XCircle,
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
import type { AdminCategoryRecord } from "@/types/admin";

interface CategoriesManagementViewProps {
  initialLevel?: 0 | 1 | 2;
  onDataChanged?: () => void;
}

function toSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

const LEVEL_META: Record<
  0 | 1 | 2,
  {
    title: string;
    subtitle: string;
    addLabel: string;
    childLabel: string;
  }
> = {
  0: {
    title: "Main Categories (মেইন ক্যাটাগরি)",
    subtitle: "প্রোডাক্টের প্রধান ক্যাটাগরি ব্যবস্থাপনা",
    addLabel: "নতুন মেইন ক্যাটাগরি",
    childLabel: "টি সাব-ক্যাটাগরি",
  },
  1: {
    title: "Sub Categories (সাব-ক্যাটাগরি)",
    subtitle: "মেইন ক্যাটাগরির অধীনস্থ সাব-ক্যাটাগরি ব্যবস্থাপনা",
    addLabel: "নতুন সাব-ক্যাটাগরি",
    childLabel: "টি চাইল্ড ক্যাটাগরি",
  },
  2: {
    title: "Child Categories (চাইল্ড ক্যাটাগরি)",
    subtitle: "সাব-ক্যাটাগরির অধীনস্থ চাইল্ড ক্যাটাগরি ব্যবস্থাপনা",
    addLabel: "নতুন চাইল্ড ক্যাটাগরি",
    childLabel: "",
  },
};

export function CategoriesManagementView({
  initialLevel = 0,
  onDataChanged,
}: CategoriesManagementViewProps) {
  const queryClient = useQueryClient();

  const [activeLevel, setActiveLevel] = useState<0 | 1 | 2>(initialLevel);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "HIDDEN">(
    "ALL"
  );
  const [parentFilterId, setParentFilterId] = useState<string>("ALL");

  // Local optimistic overrides (until PATCH/DELETE endpoints exist)
  const [statusOverrides, setStatusOverrides] = useState<
    Record<string, "ACTIVE" | "HIDDEN">
  >({});
  const [deletedIds, setDeletedIds] = useState<Record<string, true>>({});
  const [titleOverrides, setTitleOverrides] = useState<
    Record<string, { title: string; slug: string }>
  >({});

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<AdminCategoryRecord | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formSlug, setFormSlug] = useState("");
  const [formLevel, setFormLevel] = useState<0 | 1 | 2>(0);
  const [formParentId, setFormParentId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AdminCategoryRecord | null>(
    null
  );

  // Query
  const categoriesQuery = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: () => adminApi.getCategories(),
  });

  const allCategories = useMemo(() => {
    return (categoriesQuery.data ?? [])
      .filter((c) => !deletedIds[c._id])
      .map((c) => ({
        ...c,
        status: statusOverrides[c._id] ?? c.status,
        title: titleOverrides[c._id]?.title ?? c.title,
        slug: titleOverrides[c._id]?.slug ?? c.slug,
      }));
  }, [categoriesQuery.data, deletedIds, statusOverrides, titleOverrides]);

  const counts = useMemo(() => {
    return {
      main: allCategories.filter((c) => c.level === 0).length,
      sub: allCategories.filter((c) => c.level === 1).length,
      child: allCategories.filter((c) => c.level === 2).length,
    };
  }, [allCategories]);

  const childCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of allCategories) {
      if (c.parentId) {
        map[c.parentId] = (map[c.parentId] ?? 0) + 1;
      }
    }
    return map;
  }, [allCategories]);

  const parentNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of allCategories) map[c._id] = c.title;
    return map;
  }, [allCategories]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCategories.filter((c) => {
      if (c.level !== activeLevel) return false;
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (parentFilterId !== "ALL" && c.parentId !== parentFilterId) {
        return false;
      }
      if (q) {
        return (
          c.title.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allCategories, activeLevel, statusFilter, parentFilterId, searchQuery]);

  // Mutation
  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createCategory({
        title: formTitle.trim(),
        level: formLevel,
        parentId: formLevel === 0 ? null : formParentId || null,
      }),
    onSuccess: (created) => {
      toast.success(`"${created.title}" সফলভাবে তৈরি হয়েছে!`);
      setModalOpen(false);
      resetModal();
      setActiveLevel(formLevel);
      void queryClient.invalidateQueries({ queryKey: ["admin", "categories"] });
      onDataChanged?.();
    },
    onError: (err) => {
      toast.error((err as Error).message || "ক্যাটাগরি তৈরি করা যায়নি");
    },
  });

  const resetModal = () => {
    setEditingCat(null);
    setFormTitle("");
    setFormSlug("");
    setFormLevel(activeLevel);
    setFormParentId("");
  };

  const openCreateModal = (level: 0 | 1 | 2, presetParentId = "") => {
    setEditingCat(null);
    setFormTitle("");
    setFormSlug("");
    setFormLevel(level);
    setFormParentId(presetParentId);
    setModalOpen(true);
  };

  const openEditModal = (cat: AdminCategoryRecord) => {
    setEditingCat(cat);
    setFormTitle(cat.title);
    setFormSlug(cat.slug);
    setFormLevel(cat.level);
    setFormParentId(cat.parentId || "");
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      toast.error("ক্যাটাগরির নাম লিখুন");
      return;
    }
    if (formLevel > 0 && !formParentId) {
      toast.error("প্যারেন্ট ক্যাটাগরি নির্বাচন করুন");
      return;
    }
    if (editingCat) {
      setTitleOverrides((prev) => ({
        ...prev,
        [editingCat._id]: {
          title: formTitle.trim(),
          slug: formSlug.trim() || toSlug(formTitle),
        },
      }));
      toast.success(`"${formTitle.trim()}" আপডেট করা হয়েছে`);
      setModalOpen(false);
      resetModal();
      return;
    }
    createMutation.mutate();
  };

  const toggleStatus = (cat: AdminCategoryRecord) => {
    const next = cat.status === "ACTIVE" ? "HIDDEN" : "ACTIVE";
    setStatusOverrides((prev) => ({ ...prev, [cat._id]: next }));
    toast.success(
      `"${cat.title}" এখন ${next === "ACTIVE" ? "সক্রিয়" : "নিষ্ক্রিয়"}`
    );
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    setDeletedIds((prev) => ({ ...prev, [deleteTarget._id]: true }));
    toast.info(`"${deleteTarget.title}" তালিকা থেকে মুছে ফেলা হয়েছে`);
    setDeleteTarget(null);
  };

  const meta = LEVEL_META[activeLevel];
  const availableParents = allCategories.filter(
    (c) => c.level === (formLevel - 1)
  );

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
            <FolderTree className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
              {meta.title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {meta.subtitle}
            </p>
          </div>
        </div>

        {/* Segmented Level Switcher */}
        <div className="inline-flex items-center p-1 rounded-xl border border-slate-200 bg-slate-50 gap-1 self-start lg:self-auto overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => {
              setActiveLevel(0);
              setParentFilterId("ALL");
            }}
            className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
              activeLevel === 0
                ? "bg-white text-indigo-600 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FolderTree className="w-3.5 h-3.5" />
            <span>Category (Main)</span>
            <span className="px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-600 text-[10px] font-extrabold leading-none">
              {counts.main}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveLevel(1);
              setParentFilterId("ALL");
            }}
            className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
              activeLevel === 1
                ? "bg-white text-emerald-600 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Sub Category</span>
            <span className="px-1.5 py-0.5 rounded-full bg-slate-200/70 text-slate-700 text-[10px] font-extrabold leading-none">
              {counts.sub}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveLevel(2);
              setParentFilterId("ALL");
            }}
            className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
              activeLevel === 2
                ? "bg-white text-purple-600 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Child Category</span>
            <span className="px-1.5 py-0.5 rounded-full bg-slate-200/70 text-slate-700 text-[10px] font-extrabold leading-none">
              {counts.child}
            </span>
          </button>
        </div>
      </section>

      {/* 3 KPI Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() => {
            setActiveLevel(0);
            setParentFilterId("ALL");
          }}
          className="text-left bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5 flex items-center justify-between gap-3 hover:border-indigo-200 transition cursor-pointer"
        >
          <div>
            <p className="text-xs font-bold text-slate-500">
              মোট মেইন ক্যাটাগরি
            </p>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tabular-nums">
              {counts.main}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
            <FolderTree className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveLevel(1);
            setParentFilterId("ALL");
          }}
          className="text-left bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5 flex items-center justify-between gap-3 hover:border-emerald-200 transition cursor-pointer"
        >
          <div>
            <p className="text-xs font-bold text-slate-500">
              মোট সাব-ক্যাটাগরি
            </p>
            <p className="text-2xl sm:text-3xl font-black text-emerald-600 mt-1 tabular-nums">
              {counts.sub}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveLevel(2);
            setParentFilterId("ALL");
          }}
          className="text-left bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5 flex items-center justify-between gap-3 hover:border-purple-200 transition cursor-pointer"
        >
          <div>
            <p className="text-xs font-bold text-slate-500">
              মোট চাইল্ড ক্যাটাগরি
            </p>
            <p className="text-2xl sm:text-3xl font-black text-purple-600 mt-1 tabular-nums">
              {counts.child}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-purple-50 border border-purple-100 text-purple-600 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
        </button>
      </section>

      {/* Filter & Action Toolbar */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[200px] max-w-[340px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ক্যাটাগরি নাম বা স্লাগ দিয়ে খুঁজুন..."
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "HIDDEN")
            }
            className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <option value="ALL">সকল স্ট্যাটাস</option>
            <option value="ACTIVE">সক্রিয়</option>
            <option value="HIDDEN">নিষ্ক্রিয়</option>
          </select>

          {parentFilterId !== "ALL" ? (
            <button
              type="button"
              onClick={() => setParentFilterId("ALL")}
              className="h-9 px-3 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-bold cursor-pointer"
            >
              প্যারেন্ট: {parentNameMap[parentFilterId] || ""} ×
            </button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() =>
            openCreateModal(
              activeLevel,
              parentFilterId !== "ALL" ? parentFilterId : ""
            )
          }
          className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm shadow-indigo-500/20 cursor-pointer transition shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{meta.addLabel}</span>
        </button>
      </section>

      {/* Categories Table */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
        {categoriesQuery.isPending ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-14 rounded-xl bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <FolderTree className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">
              কোনো ক্যাটাগরি পাওয়া যায়নি
            </p>
            <p className="text-xs text-slate-400">
              নতুন ক্যাটাগরি যোগ করতে উপরের বাটনে ক্লিক করুন।
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead className="bg-slate-50/80 border-b border-slate-200/80">
                <tr className="text-[11px] font-bold text-slate-500">
                  <th className="py-3 pl-5 pr-3 w-20">ছবি</th>
                  <th className="py-3 px-3">ক্যাটাগরি নাম</th>
                  <th className="py-3 px-3">স্লাগ (SLUG)</th>
                  <th className="py-3 px-3">
                    {activeLevel === 2 ? "প্যারেন্ট সাব-ক্যাটাগরি" : "সাব-ক্যাটাগরি"}
                  </th>
                  <th className="py-3 px-3">স্ট্যাটাস</th>
                  <th className="py-3 pl-3 pr-5 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredCategories.map((cat) => {
                  const childCount = childCountMap[cat._id] ?? 0;
                  const isActive = cat.status === "ACTIVE";
                  return (
                    <tr
                      key={cat._id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 pl-5 pr-3">
                        <div className="w-11 h-11 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-400">
                          <ImageIcon className="w-5 h-5" />
                        </div>
                      </td>

                      <td className="py-3 px-3 font-extrabold text-slate-900 uppercase">
                        {cat.title}
                      </td>

                      <td className="py-3 px-3">
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 font-mono text-[11px]">
                          {cat.slug}
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        {activeLevel < 2 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveLevel((activeLevel + 1) as 1 | 2);
                              setParentFilterId(cat._id);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-bold cursor-pointer transition"
                          >
                            <Layers className="w-3 h-3" />
                            <span>
                              {childCount} {meta.childLabel} →
                            </span>
                          </button>
                        ) : (
                          <span className="text-slate-600 font-semibold">
                            {cat.parentId ? parentNameMap[cat.parentId] || "—" : "—"}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => toggleStatus(cat)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer transition ${
                            isActive
                              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                              : "bg-slate-100 border-slate-200 text-slate-500"
                          }`}
                        >
                          {isActive ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          <span>{isActive ? "সক্রিয়" : "নিষ্ক্রিয়"}</span>
                        </button>
                      </td>

                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {activeLevel < 2 ? (
                            <button
                              type="button"
                              title="Add Sub/Child Category"
                              onClick={() =>
                                openCreateModal(
                                  (activeLevel + 1) as 1 | 2,
                                  cat._id
                                )
                              }
                              className="w-8 h-8 rounded-lg hover:bg-emerald-50 text-emerald-600 flex items-center justify-center cursor-pointer transition"
                            >
                              <FolderPlus className="w-4 h-4" />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            title="Edit Category"
                            onClick={() => openEditModal(cat)}
                            className="w-8 h-8 rounded-lg hover:bg-blue-50 text-blue-600 flex items-center justify-center cursor-pointer transition"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="Delete Category"
                            onClick={() => setDeleteTarget(cat)}
                            className="w-8 h-8 rounded-lg hover:bg-rose-50 text-rose-500 flex items-center justify-center cursor-pointer transition"
                          >
                            <Trash2 className="w-4 h-4" />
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

      {/* Add / Edit Category Modal */}
      <Dialog
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) resetModal();
        }}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold">
              {editingCat
                ? "ক্যাটাগরি এডিট করুন"
                : LEVEL_META[formLevel].addLabel}
            </DialogTitle>
            <DialogDescription className="text-xs">
              ক্যাটাগরির নাম ও তথ্য দিন। স্লাগ স্বয়ংক্রিয়ভাবে তৈরি হবে।
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-3.5 text-xs">
            {formLevel > 0 ? (
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  প্যারেন্ট ক্যাটাগরি <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={formParentId}
                  onChange={(e) => setFormParentId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                >
                  <option value="">নির্বাচন করুন...</option>
                  {availableParents.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                ক্যাটাগরির নাম <span className="text-rose-500">*</span>
              </label>
              <Input
                required
                value={formTitle}
                onChange={(e) => {
                  setFormTitle(e.target.value);
                  if (!editingCat) setFormSlug(toSlug(e.target.value));
                }}
                placeholder="e.g. ALL BIKE SPARE PARTS"
                className="h-10 rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                স্লাগ (Slug)
              </label>
              <Input
                value={formSlug}
                onChange={(e) => setFormSlug(e.target.value)}
                placeholder="auto-generated-slug"
                className="h-10 rounded-xl font-mono"
              />
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="rounded-xl cursor-pointer"
              >
                বাতিল
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
              >
                {createMutation.isPending
                  ? "সংরক্ষণ হচ্ছে..."
                  : editingCat
                    ? "আপডেট করুন"
                    : "সংরক্ষণ করুন"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold text-[#DC2626]">
              ক্যাটাগরি মুছে ফেলবেন?
            </DialogTitle>
            <DialogDescription className="text-xs">
              আপনি কি নিশ্চিত যে <strong>{deleteTarget?.title}</strong> মুছে
              ফেলতে চান?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              className="rounded-xl cursor-pointer"
            >
              বাতিল
            </Button>
            <Button
              type="button"
              onClick={handleDelete}
              className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
            >
              মুছে ফেলুন
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
