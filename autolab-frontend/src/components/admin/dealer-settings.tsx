"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Box,
  Pencil,
  Percent,
  Plus,
  Save,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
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
import { AutoLabSpinner } from "@/components/ui/spinner";
import { adminApi } from "@/lib/admin-api";
import type {
  AdminProduct,
  GeneralDealerPolicy,
  ProductCommissionOverride,
  TierColor,
} from "@/types/admin";

type SettingsTab = "tiers" | "products" | "policy";
type ProductWithWholesale = AdminProduct & { wholesalePrice?: number };

interface ProductRowDraft {
  wholesalePrice: string;
  useCustomCommission: boolean;
  commissionPercent: string;
}

const fmtTk = (v: number) =>
  `৳${Number(v || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;

const TIER_BADGE_MAP: Record<TierColor, string> = {
  purple: "bg-purple-50 text-purple-700 border-purple-200",
  amber: "bg-amber-50 text-amber-700 border-amber-200",
  slate: "bg-slate-100 text-slate-700 border-slate-200",
  blue: "bg-blue-50 text-blue-700 border-blue-200",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rose: "bg-rose-50 text-rose-700 border-rose-200",
};

const TIER_BORDER_MAP: Record<TierColor, string> = {
  purple: "hover:border-purple-300",
  amber: "hover:border-amber-300",
  slate: "hover:border-slate-300",
  blue: "hover:border-blue-300",
  emerald: "hover:border-emerald-300",
  rose: "hover:border-rose-300",
};

const DEFAULT_POLICY: GeneralDealerPolicy = {
  defaultCreditLimit: 50000,
  defaultCommissionPercent: 2,
  enableProductWiseCommission: true,
  autoApproveDealerOrders: false,
  termsAndNotice: "ডিলারদের জন্য পাইকারি রেট ও কমিশন প্রযোজ্য।",
};

export function DealerSettings() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<SettingsTab>("tiers");

  // Queries
  const settingsQuery = useQuery({
    queryKey: ["dealer-settings"],
    queryFn: adminApi.getDealerSettings,
  });

  const productsQuery = useQuery({
    queryKey: ["products-for-dealer-settings"],
    queryFn: () => adminApi.getProducts("all"),
  });

  const tiers = settingsQuery.data?.tiers ?? [];
  const customOverrideCount = settingsQuery.data?.customOverrideCount ?? 0;

  const overrideMap = useMemo(() => {
    const map: Record<string, ProductCommissionOverride> = {};
    for (const ov of settingsQuery.data?.productOverrides ?? []) {
      map[ov.productId] = ov;
    }
    return map;
  }, [settingsQuery.data?.productOverrides]);

  const products = useMemo(
    () => (productsQuery.data ?? []) as ProductWithWholesale[],
    [productsQuery.data]
  );

  // --- Tab 1: Tier Modal State ---
  const [tierModalOpen, setTierModalOpen] = useState(false);
  const [editingOriginalTier, setEditingOriginalTier] = useState<string | null>(
    null
  );
  const [tierForm, setTierForm] = useState<{
    tier: string;
    label: string;
    color: TierColor;
    description: string;
    commissionPercent: string;
    minMonthlySales: string;
    defaultCreditLimit: string;
  }>({
    tier: "",
    label: "",
    color: "blue",
    description: "",
    commissionPercent: "5",
    minMonthlySales: "0",
    defaultCreditLimit: "100000",
  });

  // --- Tab 2: Product Commission Filter & Drafts ---
  const [productSearch, setProductSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [customFilter, setCustomFilter] = useState<
    "ALL" | "CUSTOM_ONLY" | "DEFAULT_ONLY"
  >("ALL");
  const [rowDrafts, setRowDrafts] = useState<Record<string, ProductRowDraft>>(
    {}
  );
  const [savingProductId, setSavingProductId] = useState<string | null>(null);

  // Bulk apply modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkCategory, setBulkCategory] = useState("ALL");
  const [bulkEnable, setBulkEnable] = useState(true);
  const [bulkPercent, setBulkPercent] = useState("5");

  // --- Tab 3: Policy Draft ---
  const [policyDraft, setPolicyDraft] = useState<GeneralDealerPolicy | null>(
    null
  );
  const activePolicy =
    policyDraft ?? settingsQuery.data?.policy ?? DEFAULT_POLICY;

  const categories = useMemo(
    () =>
      Array.from(
        new Set(products.map((p) => p.category).filter(Boolean))
      ).sort(),
    [products]
  );

  const getEffectiveRow = (p: ProductWithWholesale): ProductRowDraft => {
    const draft = rowDrafts[p._id];
    if (draft) return draft;
    const ov = overrideMap[p._id];
    const baseWs =
      ov?.wholesalePrice ??
      (p.wholesalePrice && p.wholesalePrice > 0
        ? p.wholesalePrice
        : Math.round(p.sellingPrice * 0.92 * 100) / 100);
    return {
      wholesalePrice: String(baseWs),
      useCustomCommission: Boolean(ov?.useCustomCommission),
      commissionPercent: String(ov?.commissionPercent ?? 0),
    };
  };

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "ALL" && p.category !== categoryFilter) {
        return false;
      }
      const isCustom = Boolean(overrideMap[p._id]?.useCustomCommission);
      if (customFilter === "CUSTOM_ONLY" && !isCustom) return false;
      if (customFilter === "DEFAULT_ONLY" && isCustom) return false;
      if (q) {
        return (
          p.title.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, productSearch, categoryFilter, customFilter, overrideMap]);

  const invalidateSettings = () => {
    void qc.invalidateQueries({ queryKey: ["dealer-settings"] });
    void qc.invalidateQueries({ queryKey: ["dealership-overview"] });
    void qc.invalidateQueries({ queryKey: ["dealership-overview-for-orders"] });
  };

  // --- Mutations ---
  const upsertTierMut = useMutation({
    mutationFn: adminApi.upsertTierSetting,
    onSuccess: () => {
      toast.success("টায়ার সেটিংস সংরক্ষিত হয়েছে!");
      setTierModalOpen(false);
      setEditingOriginalTier(null);
      invalidateSettings();
    },
    onError: (err) => {
      toast.error((err as Error).message || "টায়ার সংরক্ষণ ব্যর্থ হয়েছে");
    },
  });

  const deleteTierMut = useMutation({
    mutationFn: adminApi.deleteTierSetting,
    onSuccess: () => {
      toast.success("টায়ার মুছে ফেলা হয়েছে");
      invalidateSettings();
    },
    onError: (err) => {
      toast.error((err as Error).message || "টায়ার মোছা যায়নি");
    },
  });

  const saveOverrideMut = useMutation({
    mutationFn: adminApi.saveProductOverride,
    onSuccess: (_data, vars) => {
      toast.success("পণ্যের কমিশন ও পাইকারি মূল্য সংরক্ষিত হয়েছে!");
      setRowDrafts((prev) => {
        const next = { ...prev };
        delete next[vars.productId];
        return next;
      });
      setSavingProductId(null);
      invalidateSettings();
    },
    onError: (err) => {
      setSavingProductId(null);
      toast.error((err as Error).message || "সংরক্ষণ ব্যর্থ হয়েছে");
    },
  });

  const bulkOverrideMut = useMutation({
    mutationFn: adminApi.bulkApplyProductOverride,
    onSuccess: (res) => {
      toast.success(`${res.updatedCount} টি পণ্যে বাল্ক কমিশন প্রয়োগ হয়েছে!`);
      setRowDrafts({});
      setBulkOpen(false);
      invalidateSettings();
    },
    onError: (err) => {
      toast.error((err as Error).message || "বাল্ক আপডেট ব্যর্থ হয়েছে");
    },
  });

  const savePolicyMut = useMutation({
    mutationFn: adminApi.updateGeneralPolicy,
    onSuccess: () => {
      toast.success("সাধারণ ডিলারশিপ নীতিমালা সংরক্ষিত হয়েছে!");
      setPolicyDraft(null);
      invalidateSettings();
    },
    onError: (err) => {
      toast.error((err as Error).message || "নীতিমালা সংরক্ষণ ব্যর্থ হয়েছে");
    },
  });

  // --- Handlers ---
  const openCreateTier = () => {
    setEditingOriginalTier(null);
    setTierForm({
      tier: "",
      label: "",
      color: "emerald",
      description: "",
      commissionPercent: "5",
      minMonthlySales: "0",
      defaultCreditLimit: "100000",
    });
    setTierModalOpen(true);
  };

  const openEditTier = (t: (typeof tiers)[number]) => {
    setEditingOriginalTier(String(t.tier));
    setTierForm({
      tier: String(t.tier),
      label: t.label || String(t.tier),
      color: t.color || "blue",
      description: t.description || "",
      commissionPercent: String(t.commissionPercent),
      minMonthlySales: String(t.minMonthlySales),
      defaultCreditLimit: String(t.defaultCreditLimit),
    });
    setTierModalOpen(true);
  };

  const handleTierSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tierForm.tier.trim()) {
      toast.error("টায়ার কোড লিখুন (যেমন: DIAMOND)");
      return;
    }
    upsertTierMut.mutate({
      originalTier: editingOriginalTier || undefined,
      tier: tierForm.tier.trim().toUpperCase(),
      label: tierForm.label.trim() || tierForm.tier.trim().toUpperCase(),
      color: tierForm.color,
      description: tierForm.description.trim(),
      commissionPercent: Number(tierForm.commissionPercent || 0),
      minMonthlySales: Number(tierForm.minMonthlySales || 0),
      defaultCreditLimit: Number(tierForm.defaultCreditLimit || 0),
    });
  };

  const handleDeleteTier = (tierCode: string) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`"${tierCode}" টায়ারটি মুছে ফেলতে চান?`)
    ) {
      return;
    }
    deleteTierMut.mutate(tierCode);
  };

  const updateRowDraft = (
    p: ProductWithWholesale,
    patch: Partial<ProductRowDraft>
  ) => {
    const current = getEffectiveRow(p);
    setRowDrafts((prev) => ({
      ...prev,
      [p._id]: { ...current, ...patch },
    }));
  };

  const handleSaveRow = (p: ProductWithWholesale) => {
    const row = getEffectiveRow(p);
    setSavingProductId(p._id);
    saveOverrideMut.mutate({
      productId: p._id,
      wholesalePrice: Math.max(0, Number(row.wholesalePrice || 0)),
      useCustomCommission: row.useCustomCommission,
      commissionPercent: Math.max(
        0,
        Math.min(100, Number(row.commissionPercent || 0))
      ),
    });
  };

  const handleBulkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetIds = products
      .filter((p) => bulkCategory === "ALL" || p.category === bulkCategory)
      .map((p) => p._id);
    if (targetIds.length === 0) {
      toast.error("কোনো পণ্য পাওয়া যায়নি");
      return;
    }
    bulkOverrideMut.mutate({
      productIds: targetIds,
      useCustomCommission: bulkEnable,
      commissionPercent: Number(bulkPercent || 0),
    });
  };

  const updatePolicyField = <K extends keyof GeneralDealerPolicy>(
    key: K,
    value: GeneralDealerPolicy[K]
  ) => {
    setPolicyDraft((prev) => ({
      ...(prev ?? settingsQuery.data?.policy ?? DEFAULT_POLICY),
      [key]: value,
    }));
  };

  const handleSavePolicy = (e: React.FormEvent) => {
    e.preventDefault();
    savePolicyMut.mutate(activePolicy);
  };

  return (
    <div className="space-y-4">
      {/* Shared Top Header + 3-Tab Switcher */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center shrink-0">
            <Settings className="w-5 h-5 text-[#DC2626]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-snug">
              Dealer Settings &amp; Commission (ডিলার সেটিংস ও কমিশন)
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              টায়ার ওয়াইজ কমিশন রেট এবং পণ্য-ভিত্তিক কাস্টম পাইকারি কমিশন নির্ধারণ করুন
            </p>
          </div>
        </div>

        {/* 3-Tab Pill Bar */}
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-white border border-slate-200/80 shadow-2xs self-start xl:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab("tiers")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === "tiers"
                ? "bg-[#DC2626] text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>টায়ার ও কমিশন</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === "products"
                ? "bg-[#DC2626] text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Percent className="w-3.5 h-3.5" />
            <span>পণ্য-ভিত্তিক কমিশন ({customOverrideCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("policy")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === "policy"
                ? "bg-[#DC2626] text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>সাধারণ নীতিমালা</span>
          </button>
        </div>
      </div>

      {/* ================= TAB 1: TIERS & COMMISSION ================= */}
      {activeTab === "tiers" && (
        <div className="space-y-5">
          {/* Gradient Hero Banner */}
          <div className="rounded-3xl bg-gradient-to-r from-[#DC2626] via-[#E11D48] to-[#F59E0B] text-white p-5 sm:p-7 shadow-[0_8px_24px_rgba(220,38,38,0.18)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm text-[11px] font-bold">
                <Sparkles className="w-3 h-3" />
                টায়ার কমিশন পলিসি
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                টায়ার ভিত্তিক পাইকারি কমিশন সিস্টেম
              </h2>
              <p className="text-xs sm:text-[13px] text-white/90 leading-relaxed">
                ডিলারদের মাসিক টার্গেট ও শোরুমের ভলিউমের ওপর ভিত্তি করে টায়ার নির্ধারণ করুন।
                কোনো পণ্যে নির্দিষ্ট কাস্টম কমিশন না থাকলে ডিলার তার টায়ারের এই রেট অনুযায়ী
                স্বয়ংক্রিয়ভাবে কমিশন পাবেন।
              </p>
            </div>

            <Button
              type="button"
              onClick={openCreateTier}
              className="bg-white hover:bg-red-50 text-[#DC2626] rounded-xl h-10 px-5 text-xs sm:text-sm font-extrabold shadow-sm shrink-0 self-start lg:self-center cursor-pointer"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              নতুন টায়ার যোগ করুন
            </Button>
          </div>

          {/* 4-Column Tier Grid */}
          {settingsQuery.isLoading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10">
              <AutoLabSpinner
                size="md"
                label="টায়ার তথ্য লোড হচ্ছে..."
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {tiers.map((t) => {
                const color = t.color || "slate";
                const badgeCls =
                  TIER_BADGE_MAP[color] || TIER_BADGE_MAP.slate;
                const borderHover =
                  TIER_BORDER_MAP[color] || TIER_BORDER_MAP.slate;
                return (
                  <div
                    key={String(t.tier)}
                    className={`bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-5 flex flex-col justify-between gap-4 transition ${borderHover}`}
                  >
                    <div className="space-y-4">
                      {/* Card Top Badge + Actions */}
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-extrabold uppercase tracking-wide ${badgeCls}`}
                        >
                          <Shield className="w-3 h-3" />
                          {t.label} ({t.tier})
                        </span>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditTier(t)}
                            title="সম্পাদনা করুন"
                            className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer transition"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTier(String(t.tier))}
                            title="মুছে ফেলুন"
                            className="w-7 h-7 rounded-lg hover:bg-red-50 text-slate-400 hover:text-[#DC2626] flex items-center justify-center cursor-pointer transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Highlighted Default Commission Box */}
                      <div className="rounded-xl bg-slate-50/90 border border-slate-100 px-4 py-3.5 flex items-center justify-between">
                        <div>
                          <p className="text-[11px] font-semibold text-slate-500">
                            ডিফল্ট কমিশন
                          </p>
                          <p className="text-2xl font-extrabold text-[#DC2626] mt-0.5 leading-none">
                            {t.commissionPercent}%
                          </p>
                        </div>
                        <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center text-[#DC2626] font-extrabold">
                          <Percent className="w-4 h-4" />
                        </div>
                      </div>

                      {/* Metrics */}
                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500 font-medium">
                            মাসিক ক্রয় টার্গেট:
                          </span>
                          <span className="font-extrabold text-slate-900">
                            {t.minMonthlySales > 0
                              ? fmtTk(t.minMonthlySales)
                              : "কোনো টার্গেট নেই"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500 font-medium">
                            ডিফল্ট ক্রেডিট লিমিট:
                          </span>
                          <span className="font-extrabold text-slate-900">
                            {fmtTk(t.defaultCreditLimit)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500 font-medium">
                            এই টায়ারের ডিলার:
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-extrabold">
                            {t.dealerCount} জন
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Description Footer */}
                    <p className="text-[11px] italic text-slate-400 pt-3 border-t border-slate-100">
                      &ldquo;{t.description || "কাস্টম ডিলারশিপ টায়ার"}&rdquo;
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: PRODUCT-WISE COMMISSION ================= */}
      {activeTab === "products" && (
        <div className="space-y-4">
          {/* Sub-Header Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-10 h-10 rounded-full bg-red-50 border border-red-100 flex items-center justify-center shrink-0">
                <Percent className="w-4.5 h-4.5 text-[#DC2626]" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  পণ্য-ভিত্তিক কাস্টম ডিলার কমিশন (Product-wise Commission Overrides)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  যেসব নির্দিষ্ট পণ্যে আলাদা কমিশন প্রযোজ্য করতে চান, সেগুলোর পাশে{" "}
                  <span className="font-bold text-[#DC2626]">
                    কাস্টম কমিশন %
                  </span>{" "}
                  সেট করুন। ডিলার অর্ডার করার সময় উক্ত পণ্যের ক্ষেত্রে পাইকারি মূল্যের
                  (Wholesale Price) ওপর এই নির্ধারিত কমিশন ছাড় পাবে।
                </p>
              </div>
            </div>

            <Button
              type="button"
              onClick={() => setBulkOpen(true)}
              className="bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded-xl h-10 px-4 text-xs font-bold shadow-sm shrink-0 self-start lg:self-center cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 mr-1.5" />
              একসাথে বাল্ক কমিশন দিন (Bulk Apply)
            </Button>
          </div>

          {/* Search & Filters */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-3.5 flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="পণ্যের নাম, পার্ট নম্বর দিয়ে খুঁজুন..."
                className="pl-9 h-9.5 rounded-xl bg-slate-50/70 border-slate-200 text-xs sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 shrink-0">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="সকল ক্যাটাগরি"
                className="h-9.5 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-red-200"
              >
                <option value="ALL">সকল ক্যাটাগরি</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={customFilter}
                onChange={(e) =>
                  setCustomFilter(
                    e.target.value as "ALL" | "CUSTOM_ONLY" | "DEFAULT_ONLY"
                  )
                }
                aria-label="সকল পণ্য"
                className="h-9.5 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-red-200"
              >
                <option value="ALL">সকল পণ্য</option>
                <option value="CUSTOM_ONLY">শুধু কাস্টম কমিশন</option>
                <option value="DEFAULT_ONLY">টায়ার ডিফল্ট</option>
              </select>
            </div>
          </div>

          {/* Product Commission Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left min-w-[880px]">
                <thead className="bg-slate-50/90 border-b border-slate-200/70 text-[11px] font-bold text-slate-500">
                  <tr>
                    <th className="px-4 py-3">পণ্য বিবরণ</th>
                    <th className="px-4 py-3">খুচরা মূল্য (RETAIL)</th>
                    <th className="px-4 py-3">পাইকারি মূল্য (WHOLESALE)</th>
                    <th className="px-4 py-3">কাস্টম কমিশন স্ট্যাটাস</th>
                    <th className="px-4 py-3">কমিশন রেট (% RATE)</th>
                    <th className="px-4 py-3">ডিলারের নিট রেট (NET COST)</th>
                    <th className="px-4 py-3 text-right">সংরক্ষণ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {productsQuery.isLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center">
                        <AutoLabSpinner
                          size="sm"
                          label="পণ্য তালিকা লোড হচ্ছে..."
                        />
                      </td>
                    </tr>
                  ) : filteredProducts.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-12 text-center text-slate-400"
                      >
                        কোনো পণ্য পাওয়া যায়নি।
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map((p) => {
                      const row = getEffectiveRow(p);
                      const wsNum = Math.max(
                        0,
                        Number(row.wholesalePrice || 0)
                      );
                      const rateNum = row.useCustomCommission
                        ? Math.max(
                            0,
                            Math.min(100, Number(row.commissionPercent || 0))
                          )
                        : 0;
                      const netCost = Math.max(
                        0,
                        Math.round(wsNum * (1 - rateNum / 100) * 100) / 100
                      );
                      const isDirty = Boolean(rowDrafts[p._id]);
                      const isSaving =
                        savingProductId === p._id && saveOverrideMut.isPending;

                      return (
                        <tr
                          key={p._id}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200/70 flex items-center justify-center text-slate-400 shrink-0">
                                <Box className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="font-extrabold text-slate-900 uppercase text-[12px] truncate max-w-[260px]">
                                  {p.title}
                                </p>
                                <p className="text-[10px] font-medium text-slate-400 mt-0.5">
                                  PN: {p.sku}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 font-bold text-slate-800 whitespace-nowrap">
                            {fmtTk(p.sellingPrice)}
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <Input
                              type="number"
                              min={0}
                              step="0.01"
                              value={row.wholesalePrice}
                              onChange={(e) =>
                                updateRowDraft(p, {
                                  wholesalePrice: e.target.value,
                                })
                              }
                              aria-label="পাইকারি মূল্য"
                              className="w-26 h-8.5 rounded-lg bg-slate-50/80 border-slate-200 text-xs font-extrabold text-slate-900"
                            />
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={row.useCustomCommission}
                                onChange={(e) =>
                                  updateRowDraft(p, {
                                    useCustomCommission: e.target.checked,
                                  })
                                }
                                className="w-4 h-4 rounded border-slate-300 text-[#DC2626] focus:ring-red-300 cursor-pointer"
                              />
                              <span
                                className={`text-[11px] font-bold ${
                                  row.useCustomCommission
                                    ? "text-[#DC2626]"
                                    : "text-slate-500"
                                }`}
                              >
                                {row.useCustomCommission
                                  ? "কাস্টম চালু"
                                  : "টায়ার ডিফল্ট"}
                              </span>
                            </label>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <Input
                                type="number"
                                min={0}
                                max={100}
                                step="0.5"
                                disabled={!row.useCustomCommission}
                                value={row.commissionPercent}
                                onChange={(e) =>
                                  updateRowDraft(p, {
                                    commissionPercent: e.target.value,
                                  })
                                }
                                aria-label="কমিশন রেট"
                                className="w-18 h-8.5 rounded-lg bg-slate-50 border-slate-200 text-xs font-bold text-slate-800 disabled:opacity-50"
                              />
                              <span className="text-xs font-bold text-slate-500">
                                %
                              </span>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap font-extrabold text-emerald-700 text-[13px]">
                            {fmtTk(netCost)}
                          </td>

                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <Button
                              type="button"
                              size="sm"
                              disabled={isSaving}
                              onClick={() => handleSaveRow(p)}
                              className={`h-8 px-3 rounded-lg text-[11px] font-bold cursor-pointer ${
                                isDirty
                                  ? "bg-[#DC2626] hover:bg-[#B91C1C] text-white"
                                  : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                              }`}
                            >
                              <Save className="w-3 h-3 mr-1" />
                              {isSaving ? "..." : "সেভ"}
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 3: GENERAL POLICY ================= */}
      {activeTab === "policy" && (
        <div className="max-w-3xl mx-auto">
          <form
            onSubmit={handleSavePolicy}
            className="bg-white rounded-3xl border border-slate-200/80 shadow-[0_2px_12px_rgba(15,23,42,0.04)] p-5 sm:p-7 space-y-5"
          >
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-[#DC2626]" />
                <span>সাধারণ ডিলারশিপ পলিসি ও রুলস</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                স্বয়ংক্রিয় অনুমোদন, ডিফল্ট ক্রেডিট লিমিট এবং সাধারণ নিয়মকানুন
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 block">
                  নতুন ডিলারের ডিফল্ট ক্রেডিট লিমিট (৳)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={activePolicy.defaultCreditLimit}
                  onChange={(e) =>
                    updatePolicyField(
                      "defaultCreditLimit",
                      Number(e.target.value || 0)
                    )
                  }
                  className="h-10.5 rounded-xl bg-slate-50/70 border-slate-200 text-sm font-bold text-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 block">
                  ডিফল্ট কমিশন পারসেন্টেজ (%)
                </label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={activePolicy.defaultCommissionPercent}
                  onChange={(e) =>
                    updatePolicyField(
                      "defaultCommissionPercent",
                      Number(e.target.value || 0)
                    )
                  }
                  className="h-10.5 rounded-xl bg-slate-50/70 border-slate-200 text-sm font-extrabold text-[#DC2626]"
                />
              </div>
            </div>

            {/* Policy Toggle 1 */}
            <label className="flex items-start gap-3 p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 cursor-pointer hover:bg-slate-50 transition">
              <input
                type="checkbox"
                checked={activePolicy.enableProductWiseCommission}
                onChange={(e) =>
                  updatePolicyField(
                    "enableProductWiseCommission",
                    e.target.checked
                  )
                }
                className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-300 cursor-pointer"
              />
              <div>
                <p className="text-xs sm:text-[13px] font-bold text-slate-900">
                  পণ্য-ভিত্তিক কাস্টম কমিশন সক্রিয় রাখুন (Enable Product-wise Commission)
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  এটি অন থাকলে নির্দিষ্ট পণ্যে সেট করা কমিশন ডিলারের টায়ার কমিশনের ওপর প্রাধান্য পাবে।
                </p>
              </div>
            </label>

            {/* Policy Toggle 2 */}
            <label className="flex items-start gap-3 p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 cursor-pointer hover:bg-slate-50 transition">
              <input
                type="checkbox"
                checked={activePolicy.autoApproveDealerOrders}
                onChange={(e) =>
                  updatePolicyField("autoApproveDealerOrders", e.target.checked)
                }
                className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-300 cursor-pointer"
              />
              <div>
                <p className="text-xs sm:text-[13px] font-bold text-slate-900">
                  ডিলার অর্ডার অটো-অনুমোদন করুন (Auto-approve Dealer Orders)
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  ডিলাররা পোর্টাল থেকে অর্ডার প্লেস করলে সাথে সাথে তা অনুমোদিত (Approved) হিসেবে মার্ক হবে।
                </p>
              </div>
            </label>

            {/* Terms Textarea */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 block">
                ডিলারদের জন্য শর্তাবলী ও নির্দেশিকা (Terms &amp; Notice)
              </label>
              <textarea
                rows={4}
                value={activePolicy.termsAndNotice}
                onChange={(e) =>
                  updatePolicyField("termsAndNotice", e.target.value)
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-200 resize-y"
              />
            </div>

            <div className="flex justify-end pt-1">
              <Button
                type="submit"
                disabled={savePolicyMut.isPending}
                className="bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded-xl h-10 px-6 text-xs sm:text-sm font-bold shadow-sm cursor-pointer"
              >
                {savePolicyMut.isPending ? "সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করুন"}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* ================= MODAL: ADD / EDIT TIER ================= */}
      <Dialog open={tierModalOpen} onOpenChange={setTierModalOpen}>
        <DialogContent className="sm:max-w-[500px] rounded-2xl">
          <form onSubmit={handleTierSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-lg font-extrabold text-slate-900">
                {editingOriginalTier
                  ? `টায়ার সম্পাদনা (${editingOriginalTier})`
                  : "নতুন টায়ার যোগ করুন"}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                টায়ারের কমিশন রেট, মাসিক টার্গেট এবং ডিফল্ট ক্রেডিট লিমিট নির্ধারণ করুন
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  টায়ার কোড *
                </label>
                <Input
                  required
                  value={tierForm.tier}
                  onChange={(e) =>
                    setTierForm((f) => ({ ...f, tier: e.target.value }))
                  }
                  placeholder="e.g. DIAMOND"
                  className="h-9.5 rounded-xl uppercase"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  প্রদর্শিত নাম (Label)
                </label>
                <Input
                  value={tierForm.label}
                  onChange={(e) =>
                    setTierForm((f) => ({ ...f, label: e.target.value }))
                  }
                  placeholder="e.g. DIAMOND"
                  className="h-9.5 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  কমিশন (%) *
                </label>
                <Input
                  required
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={tierForm.commissionPercent}
                  onChange={(e) =>
                    setTierForm((f) => ({
                      ...f,
                      commissionPercent: e.target.value,
                    }))
                  }
                  className="h-9.5 rounded-xl font-bold text-[#DC2626]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  মাসিক টার্গেট (৳)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={tierForm.minMonthlySales}
                  onChange={(e) =>
                    setTierForm((f) => ({
                      ...f,
                      minMonthlySales: e.target.value,
                    }))
                  }
                  className="h-9.5 rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  ক্রেডিট লিমিট (৳)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={tierForm.defaultCreditLimit}
                  onChange={(e) =>
                    setTierForm((f) => ({
                      ...f,
                      defaultCreditLimit: e.target.value,
                    }))
                  }
                  className="h-9.5 rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">
                ব্যাজ কালার
              </label>
              <select
                value={tierForm.color}
                onChange={(e) =>
                  setTierForm((f) => ({
                    ...f,
                    color: e.target.value as TierColor,
                  }))
                }
                className="w-full h-9.5 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
              >
                <option value="purple">Purple (Platinum)</option>
                <option value="amber">Amber (Gold)</option>
                <option value="slate">Slate (Silver)</option>
                <option value="blue">Blue (Standard)</option>
                <option value="emerald">Emerald (Diamond)</option>
                <option value="rose">Rose (VIP)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">
                সংক্ষিপ্ত বিবরণ
              </label>
              <Input
                value={tierForm.description}
                onChange={(e) =>
                  setTierForm((f) => ({ ...f, description: e.target.value }))
                }
                placeholder="যেমন: সর্বোচ্চ সুবিধা এবং সর্বোচ্চ কমিশন রেট"
                className="h-9.5 rounded-xl"
              />
            </div>

            <DialogFooter className="flex flex-row justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setTierModalOpen(false)}
                className="rounded-xl h-9 text-xs font-bold cursor-pointer"
              >
                বাতিল
              </Button>
              <Button
                type="submit"
                disabled={upsertTierMut.isPending}
                className="bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded-xl h-9 px-5 text-xs font-bold cursor-pointer"
              >
                {upsertTierMut.isPending ? "সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করুন"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= MODAL: BULK APPLY COMMISSION ================= */}
      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent className="sm:max-w-[440px] rounded-2xl">
          <form onSubmit={handleBulkSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-lg font-extrabold text-slate-900">
                একসাথে বাল্ক কমিশন প্রয়োগ করুন
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                নির্বাচিত ক্যাটাগরি বা সকল পণ্যে এক ক্লিকে কাস্টম কমিশন সেট করুন
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">
                ক্যাটাগরি নির্বাচন করুন
              </label>
              <select
                value={bulkCategory}
                onChange={(e) => setBulkCategory(e.target.value)}
                className="w-full h-9.5 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
              >
                <option value="ALL">সকল পণ্য ({products.length} টি)</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">
                কমিশন রেট (%)
              </label>
              <Input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={bulkPercent}
                onChange={(e) => setBulkPercent(e.target.value)}
                className="h-9.5 rounded-xl font-extrabold text-[#DC2626]"
              />
            </div>

            <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={bulkEnable}
                onChange={(e) => setBulkEnable(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#DC2626] cursor-pointer"
              />
              <span className="text-xs font-bold text-slate-800">
                কাস্টম কমিশন চালু রাখুন (আনচেক করলে টায়ার ডিফল্টে ফিরবে)
              </span>
            </label>

            <DialogFooter className="flex flex-row justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setBulkOpen(false)}
                className="rounded-xl h-9 text-xs font-bold cursor-pointer"
              >
                বাতিল
              </Button>
              <Button
                type="submit"
                disabled={bulkOverrideMut.isPending}
                className="bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded-xl h-9 px-5 text-xs font-bold cursor-pointer"
              >
                {bulkOverrideMut.isPending ? "প্রয়োগ হচ্ছে..." : "প্রয়োগ করুন"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
