"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Building2,
  FileText,
  Minus,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShoppingBag,
  ShoppingCart,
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
  AdminQuotation,
} from "@/types/admin";

type QuoteType = "CUSTOMER" | "SUPPLIER";
type QuoteTabKey = "ALL" | QuoteType;
type QuoteUiStatus = AdminQuotation["status"] | "CONVERTED";

interface ParsedQuote {
  raw: AdminQuotation;
  quoteType: QuoteType;
  rateLabel: string;
  cleanSummary: string;
  itemCount: number;
  isExpired: boolean;
  displayStatus: QuoteUiStatus;
}

interface DraftLine {
  id: string;
  productId: string;
  title: string;
  qty: number;
  unitPrice: number;
}

interface QuotationsViewProps {
  branchId: string;
  branches: AdminBranch[];
  onOpenPos: () => void;
  onOpenPurchases: () => void;
  onDataChanged: () => void;
}

const fmtBDT = (value: number) =>
  `৳${Number(value || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

const fmtShortDate = (value: string) => {
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return value;
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
};

const fmtFullDate = (value: string) => {
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return value;
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const STATUS_CLASSES: Record<QuoteUiStatus, string> = {
  DRAFT: "bg-slate-50 border-slate-200 text-slate-700",
  SENT: "bg-blue-50/70 border-blue-200 text-blue-700",
  APPROVED: "bg-emerald-50/80 border-emerald-200 text-emerald-700",
  EXPIRED: "bg-rose-50/80 border-rose-200 text-rose-700",
  CONVERTED: "bg-indigo-50/80 border-indigo-200 text-indigo-700",
};

function parseQuotation(
  q: AdminQuotation,
  statusOverride?: QuoteUiStatus
): ParsedQuote {
  const summary = q.itemsSummary || "";
  const isSupplier =
    q.quoteNo.toUpperCase().includes("SUPP") ||
    summary.toUpperCase().startsWith("[SUPPLIER]");
  const isWholesale =
    summary.toUpperCase().includes("WHOLESALE") ||
    q.quoteNo.toUpperCase().includes("WHL");

  const cleanSummary = summary
    .replace(/^\[(SUPPLIER|CUSTOMER)(:(RETAIL|WHOLESALE))?\]\s*/i, "")
    .trim();

  // Estimate line count from comma-separated summary chunks (e.g. "10× Oil, 8× Brake Pad")
  const chunks = cleanSummary
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const itemCount = Math.max(1, chunks.length);

  const validTime = new Date(q.validUntil).getTime();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const isPastValidity =
    !Number.isNaN(validTime) && validTime < todayStart.getTime();

  const resolvedStatus: QuoteUiStatus =
    statusOverride ??
    (q.status === "APPROVED" ? "CONVERTED" : q.status);

  return {
    raw: q,
    quoteType: isSupplier ? "SUPPLIER" : "CUSTOMER",
    rateLabel: isSupplier
      ? "Purchase RFQ"
      : isWholesale
        ? "Wholesale (পাইকারি)"
        : "Retail (খুচরা)",
    cleanSummary,
    itemCount,
    isExpired:
      isPastValidity &&
      resolvedStatus !== "CONVERTED" &&
      resolvedStatus !== "APPROVED",
    displayStatus: resolvedStatus,
  };
}

function defaultValidityIso(): string {
  return new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
}

interface ParsedLineItem {
  sl: number;
  sku: string;
  title: string;
  brand: string;
  rate: number;
  qty: number;
}

function parseLineItems(
  cleanSummary: string,
  quoteType: QuoteType,
  totalAmount: number,
  products: Array<{
    _id: string;
    sku: string;
    title: string;
    brand: string;
    buyingPrice: number;
    sellingPrice: number;
  }>
): ParsedLineItem[] {
  const chunks = cleanSummary
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (chunks.length === 0) {
    return [
      {
        sl: 1,
        sku: "—",
        title: "Quotation Items",
        brand: "—",
        rate: totalAmount,
        qty: 1,
      },
    ];
  }

  const items = chunks.map((chunk, idx) => {
    const match = chunk.match(/^(\d+)\s*[×xX]\s*(.+)$/);
    const qty = match ? Math.max(1, Number(match[1])) : 1;
    const rawTitle = (match ? match[2] : chunk).trim();
    const lower = rawTitle.toLowerCase();

    const matched = products.find(
      (p) =>
        p.title.toLowerCase() === lower ||
        p.title.toLowerCase().includes(lower) ||
        lower.includes(p.title.toLowerCase()) ||
        p.sku.toLowerCase() === lower
    );

    const rate = matched
      ? quoteType === "SUPPLIER"
        ? matched.buyingPrice
        : matched.sellingPrice
      : 0;

    return {
      sl: idx + 1,
      sku: matched?.sku || "N/A",
      title: matched?.title || rawTitle,
      brand: matched?.brand || "—",
      rate,
      qty,
    };
  });

  // If no catalog prices matched and there's only 1 item, show totalAmount as rate
  if (items.length === 1 && items[0].rate === 0 && totalAmount > 0) {
    items[0].rate = Math.round((totalAmount / items[0].qty) * 100) / 100;
  }

  return items;
}

export function QuotationsView({
  branchId,
  branches,
  onOpenPos,
  onOpenPurchases,
  onDataChanged,
}: QuotationsViewProps) {
  const queryClient = useQueryClient();

  // Filters
  const [activeTab, setActiveTab] = useState<QuoteTabKey>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | QuoteUiStatus>("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Local optimistic UI overrides (used until PATCH/DELETE quotation endpoints exist)
  const [statusOverrides, setStatusOverrides] = useState<
    Record<string, QuoteUiStatus>
  >({});
  const [deletedIds, setDeletedIds] = useState<Record<string, true>>({});

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [previewQuote, setPreviewQuote] = useState<ParsedQuote | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ParsedQuote | null>(null);

  // Create Form State
  const [quoteType, setQuoteType] = useState<QuoteType>("CUSTOMER");
  const [rateType, setRateType] = useState<"RETAIL" | "WHOLESALE">("RETAIL");
  const [partyName, setPartyName] = useState("");
  const [partyPhone, setPartyPhone] = useState("");
  const [validUntil, setValidUntil] = useState(defaultValidityIso());
  const [selectedProductId, setSelectedProductId] = useState("");
  const [draftLines, setDraftLines] = useState<DraftLine[]>([]);
  const [manualSummary, setManualSummary] = useState("");
  const [manualTotal, setManualTotal] = useState("");

  // --- Queries ---
  const quotationsQuery = useQuery({
    queryKey: ["admin", "quotations", branchId],
    queryFn: () => adminApi.getQuotations(branchId),
  });

  const productsQuery = useQuery({
    queryKey: ["admin", "products", branchId],
    queryFn: () => adminApi.getProducts(branchId),
  });

  const customersQuery = useQuery({
    queryKey: ["admin", "customers", "all"],
    queryFn: () => adminApi.getCustomers("all"),
  });

  const suppliersQuery = useQuery({
    queryKey: ["admin", "suppliers"],
    queryFn: () => adminApi.getSuppliers(),
  });

  const products = useMemo(
    () => productsQuery.data ?? [],
    [productsQuery.data]
  );
  const customers = useMemo(
    () => customersQuery.data ?? [],
    [customersQuery.data]
  );
  const suppliers = useMemo(
    () => suppliersQuery.data ?? [],
    [suppliersQuery.data]
  );

  const branchNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of branches) map[b._id] = b.name;
    return map;
  }, [branches]);

  const parsedQuotes = useMemo(() => {
    return (quotationsQuery.data ?? [])
      .filter((q) => !deletedIds[q._id])
      .map((q) => parseQuotation(q, statusOverrides[q._id]));
  }, [quotationsQuery.data, deletedIds, statusOverrides]);

  // --- KPI Totals ---
  const summary = useMemo(() => {
    const cust = parsedQuotes.filter((q) => q.quoteType === "CUSTOMER");
    const supp = parsedQuotes.filter((q) => q.quoteType === "SUPPLIER");
    return {
      totalCount: parsedQuotes.length,
      customerCount: cust.length,
      customerValue: cust.reduce((s, q) => s + q.raw.totalAmount, 0),
      supplierCount: supp.length,
      supplierValue: supp.reduce((s, q) => s + q.raw.totalAmount, 0),
    };
  }, [parsedQuotes]);

  // --- Filtered Rows ---
  const filteredQuotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const startMs = startDate
      ? new Date(`${startDate}T00:00:00`).getTime()
      : null;
    const endMs = endDate
      ? new Date(`${endDate}T23:59:59.999`).getTime()
      : null;

    return parsedQuotes.filter((item) => {
      if (activeTab !== "ALL" && item.quoteType !== activeTab) return false;
      if (statusFilter !== "ALL" && item.displayStatus !== statusFilter) {
        return false;
      }
      if (startMs !== null || endMs !== null) {
        const dt = new Date(item.raw.createdAt).getTime();
        if (startMs !== null && dt < startMs) return false;
        if (endMs !== null && dt > endMs) return false;
      }
      if (q) {
        return (
          item.raw.quoteNo.toLowerCase().includes(q) ||
          item.raw.customerName.toLowerCase().includes(q) ||
          item.raw.customerPhone.toLowerCase().includes(q) ||
          item.cleanSummary.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [parsedQuotes, activeTab, statusFilter, startDate, endDate, searchQuery]);

  // --- Draft Line Calculations ---
  const draftTotal = useMemo(() => {
    if (draftLines.length > 0) {
      return (
        Math.round(
          draftLines.reduce((sum, l) => sum + l.qty * l.unitPrice, 0) * 100
        ) / 100
      );
    }
    return Math.max(0, Number(manualTotal || 0));
  }, [draftLines, manualTotal]);

  const activeBranchId =
    branchId === "all" ? branches[0]?._id || "branch-jashore" : branchId;

  const createMutation = useMutation({
    mutationFn: async () => {
      const prefix =
        quoteType === "SUPPLIER"
          ? "[SUPPLIER] "
          : `[CUSTOMER:${rateType}] `;

      const summaryText =
        draftLines.length > 0
          ? draftLines.map((l) => `${l.qty}× ${l.title}`).join(", ")
          : manualSummary.trim() || "Custom Quotation Items";

      return adminApi.createQuotation({
        branchId: activeBranchId,
        customerName: partyName.trim(),
        customerPhone: partyPhone.trim(),
        itemsSummary: `${prefix}${summaryText}`,
        totalAmount: draftTotal,
        validUntil: validUntil || defaultValidityIso(),
      });
    },
    onSuccess: (created) => {
      toast.success(
        `${quoteType === "SUPPLIER" ? "Supplier requisition" : "Customer quotation"} ${created.quoteNo} created!`
      );
      setCreateOpen(false);
      resetCreateForm();
      void queryClient.invalidateQueries({ queryKey: ["admin", "quotations"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      onDataChanged();
    },
    onError: (err) => {
      toast.error((err as Error).message || "Could not create quotation");
    },
  });

  const resetCreateForm = () => {
    setQuoteType("CUSTOMER");
    setRateType("RETAIL");
    setPartyName("");
    setPartyPhone("");
    setValidUntil(defaultValidityIso());
    setSelectedProductId("");
    setDraftLines([]);
    setManualSummary("");
    setManualTotal("");
  };

  const handleAddDraftProduct = () => {
    const product = products.find((p) => p._id === selectedProductId);
    if (!product) {
      toast.error("Please select a product first");
      return;
    }

    const price =
      quoteType === "SUPPLIER"
        ? product.buyingPrice
        : rateType === "WHOLESALE"
          ? Math.round(product.sellingPrice * 0.92 * 100) / 100
          : product.sellingPrice;

    setDraftLines((prev) => {
      const existing = prev.find((l) => l.productId === product._id);
      if (existing) {
        return prev.map((l) =>
          l.productId === product._id ? { ...l, qty: l.qty + 1 } : l
        );
      }
      return [
        ...prev,
        {
          id: `${product._id}-${Date.now()}`,
          productId: product._id,
          title: product.title,
          qty: 1,
          unitPrice: price,
        },
      ];
    });
    setSelectedProductId("");
  };

  const handleStatusChange = (quote: ParsedQuote, next: QuoteUiStatus) => {
    setStatusOverrides((prev) => ({ ...prev, [quote.raw._id]: next }));
    toast.success(
      `${quote.raw.quoteNo} status set to ${next} (local view; backend PATCH pending)`
    );
  };

  const handleDeleteConfirm = () => {
    if (!deleteTarget) return;
    setDeletedIds((prev) => ({ ...prev, [deleteTarget.raw._id]: true }));
    toast.info(
      `Removed ${deleteTarget.raw.quoteNo} from view (backend DELETE pending)`
    );
    setDeleteTarget(null);
  };

  const handleConvert = (quote: ParsedQuote) => {
    setStatusOverrides((prev) => ({
      ...prev,
      [quote.raw._id]: "CONVERTED",
    }));
    if (quote.quoteType === "SUPPLIER") {
      toast.success(
        `Opening Purchases for requisition ${quote.raw.quoteNo} (${quote.raw.customerName})`
      );
      onOpenPurchases();
    } else {
      toast.success(
        `Opening POS for quotation ${quote.raw.quoteNo} (${quote.raw.customerName})`
      );
      onOpenPos();
    }
  };

  const clearFilters = () => {
    setActiveTab("ALL");
    setSearchQuery("");
    setStatusFilter("ALL");
    setStartDate("");
    setEndDate("");
  };

  const hasActiveFilters =
    activeTab !== "ALL" ||
    searchQuery.trim().length > 0 ||
    statusFilter !== "ALL" ||
    Boolean(startDate) ||
    Boolean(endDate);

  const isLoading = quotationsQuery.isPending || quotationsQuery.isFetching;

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-100 text-[#DC2626] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Quotation Management (কোটেশন ব্যবস্থাপনা)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              Create, manage and print customer sales quotations &amp; supplier
              purchase requisitions
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            resetCreateForm();
            setCreateOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-extrabold shadow-md shadow-red-500/20 transition cursor-pointer shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Quotation</span>
        </button>
      </section>

      {/* 3 KPI Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() => setActiveTab("ALL")}
          className={`text-left bg-white rounded-2xl border shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5 flex items-center justify-between gap-3 transition cursor-pointer ${activeTab === "ALL"
            ? "border-slate-300"
            : "border-slate-200/80 hover:border-slate-300"
            }`}
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Quotations
            </p>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tabular-nums">
              {summary.totalCount}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              All customer &amp; supplier quotes
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("CUSTOMER")}
          className={`text-left bg-white rounded-2xl border shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5 flex items-center justify-between gap-3 transition cursor-pointer ${activeTab === "CUSTOMER"
            ? "border-emerald-400 ring-2 ring-emerald-500/10"
            : "border-slate-200/80 hover:border-emerald-200"
            }`}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 inline-flex items-center gap-1">
              <User className="w-3.5 h-3.5" />
              Customer Quotes
            </p>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tabular-nums truncate">
              {fmtBDT(summary.customerValue)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {summary.customerCount} Quotes created
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <ShoppingCart className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("SUPPLIER")}
          className={`text-left bg-white rounded-2xl border shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5 flex items-center justify-between gap-3 transition cursor-pointer ${activeTab === "SUPPLIER"
            ? "border-purple-400 ring-2 ring-purple-500/10"
            : "border-slate-200/80 hover:border-purple-200"
            }`}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#7C3AED] inline-flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5" />
              Supplier Requisitions
            </p>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tabular-nums truncate">
              {fmtBDT(summary.supplierValue)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {summary.supplierCount} RFQ Requisitions
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-purple-50 border border-purple-100 text-[#7C3AED] flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
        </button>
      </section>

      {/* Tabs + Filters Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-3.5 space-y-3">
        {/* Type Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("ALL")}
            className={`inline-flex items-center gap-2 h-9 px-3.5 rounded-full text-xs font-bold transition cursor-pointer ${activeTab === "ALL"
              ? "bg-[#0F172A] text-white shadow-sm"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
              }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>All Quotes</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${activeTab === "ALL"
                ? "bg-white/20 text-white"
                : "bg-white text-slate-600"
                }`}
            >
              {summary.totalCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("CUSTOMER")}
            className={`inline-flex items-center gap-2 h-9 px-3.5 rounded-full border text-xs font-bold transition cursor-pointer ${activeTab === "CUSTOMER"
              ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
              : "bg-emerald-50/70 border-emerald-200 text-emerald-700 hover:bg-emerald-100/70"
              }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Customer Quotes (সেলস কোটেশন)</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${activeTab === "CUSTOMER"
                ? "bg-white/20 text-white"
                : "bg-white text-emerald-700"
                }`}
            >
              {summary.customerCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("SUPPLIER")}
            className={`inline-flex items-center gap-2 h-9 px-3.5 rounded-full border text-xs font-bold transition cursor-pointer ${activeTab === "SUPPLIER"
              ? "bg-[#7C3AED] border-[#7C3AED] text-white shadow-sm"
              : "bg-purple-50/70 border-purple-200 text-[#7C3AED] hover:bg-purple-100/70"
              }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Supplier Requisitions (সাপ্লায়ার চাহিদাপত্র)</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${activeTab === "SUPPLIER"
                ? "bg-white/20 text-white"
                : "bg-white text-[#7C3AED]"
                }`}
            >
              {summary.supplierCount}
            </span>
          </button>
        </div>

        {/* Search & Date Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by quote #, party name, phone..."
              className="w-full h-9 pl-9 pr-8 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-red-400"
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | QuoteUiStatus)
            }
            className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer min-w-[140px]"
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="SENT">SENT</option>
            <option value="APPROVED">APPROVED</option>
            <option value="CONVERTED">CONVERTED</option>
            <option value="EXPIRED">EXPIRED</option>
          </select>

          <input
            type="date"
            aria-label="Start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 cursor-pointer"
          />

          <input
            type="date"
            aria-label="End date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 cursor-pointer"
          />

          <button
            type="button"
            aria-label="Refresh quotations"
            onClick={() =>
              void queryClient.invalidateQueries({
                queryKey: ["admin", "quotations"],
              })
            }
            className="w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`}
            />
          </button>

          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="h-9 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#DC2626] text-xs font-bold cursor-pointer"
            >
              Reset
            </button>
          ) : null}
        </div>
      </section>

      {/* Quotations Table Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
        {quotationsQuery.isPending ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-14 rounded-xl bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : filteredQuotes.length === 0 ? (
          <div className="p-12 text-center space-y-2.5">
            <FileText className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">
              No quotations found
            </p>
            <p className="text-xs text-slate-400">
              Create a customer quote or supplier purchase requisition to get
              started.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={clearFilters}
                  className="rounded-xl cursor-pointer"
                >
                  Clear Filters
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  resetCreateForm();
                  setCreateOpen(true);
                }}
                className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                Create Quotation
              </Button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead className="bg-slate-50 border-b border-slate-200/80">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-4 pr-2.5">Quote No</th>
                  <th className="py-3 px-2.5">Type</th>
                  <th className="py-3 px-2.5">Party Info</th>
                  <th className="py-3 px-2.5 text-center">Items</th>
                  <th className="py-3 px-2.5 text-right">Grand Total</th>
                  <th className="py-3 px-2.5">Validity</th>
                  <th className="py-3 px-2.5 text-center">Status</th>
                  <th className="py-3 pl-2.5 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredQuotes.map((quote) => {
                  const isSupplier = quote.quoteType === "SUPPLIER";

                  return (
                    <tr
                      key={quote.raw._id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 pl-4 pr-2.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setPreviewQuote(quote)}
                          className="inline-block px-2.5 py-0.5 rounded-lg border border-blue-200 bg-blue-50/60 hover:bg-blue-100/70 text-blue-700 font-mono text-[11px] font-extrabold cursor-pointer"
                        >
                          {quote.raw.quoteNo}
                        </button>
                        <p className="text-[10px] text-slate-400 mt-1">
                          {fmtFullDate(quote.raw.createdAt)}
                        </p>
                      </td>

                      <td className="py-3.5 px-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${isSupplier
                            ? "bg-purple-50 text-[#7C3AED] border-purple-200"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}
                        >
                          {isSupplier ? (
                            <Building2 className="w-3 h-3" />
                          ) : (
                            <User className="w-3 h-3" />
                          )}
                          {isSupplier ? "Supplier" : "Customer"}
                        </span>
                        {!isSupplier ? (
                          <p className="text-[10px] text-slate-400 mt-1">
                            {quote.rateLabel}
                          </p>
                        ) : null}
                      </td>

                      <td className="py-3.5 px-2.5">
                        <p className="font-bold text-slate-900 leading-tight">
                          {quote.raw.customerName}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                          {quote.raw.customerPhone || "—"}
                        </p>
                      </td>

                      <td className="py-3.5 px-2.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setPreviewQuote(quote)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200/70 text-[11px] font-bold text-slate-700 cursor-pointer"
                        >
                          {quote.itemCount}{" "}
                          {quote.itemCount === 1 ? "item" : "items"}
                        </button>
                      </td>

                      <td className="py-3.5 px-2.5 text-right font-black text-slate-900 tabular-nums whitespace-nowrap">
                        {fmtBDT(quote.raw.totalAmount)}
                      </td>

                      <td className="py-3.5 px-2.5 whitespace-nowrap">
                        <span
                          className={`text-[11px] font-semibold ${quote.isExpired
                            ? "text-[#DC2626]"
                            : "text-slate-700"
                            }`}
                        >
                          {fmtShortDate(quote.raw.validUntil)}
                        </span>
                        {quote.isExpired ? (
                          <p className="text-[9px] font-bold text-[#DC2626] flex items-center gap-0.5">
                            <AlertCircle className="w-2.5 h-2.5" />
                            Expired
                          </p>
                        ) : null}
                      </td>

                      <td className="py-3.5 px-2.5 text-center whitespace-nowrap">
                        <select
                          aria-label={`Status for ${quote.raw.quoteNo}`}
                          value={quote.displayStatus}
                          onChange={(e) =>
                            handleStatusChange(
                              quote,
                              e.target.value as QuoteUiStatus
                            )
                          }
                          className={`h-8 px-2.5 rounded-lg border text-[10px] font-extrabold uppercase cursor-pointer focus:outline-none ${STATUS_CLASSES[quote.displayStatus]
                            }`}
                        >
                          <option value="DRAFT">DRAFT</option>
                          <option value="SENT">SENT</option>
                          <option value="APPROVED">APPROVED</option>
                          <option value="CONVERTED">CONVERTED</option>
                          <option value="EXPIRED">EXPIRED</option>
                        </select>
                      </td>

                      <td className="py-3.5 pl-2.5 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewQuote(quote)}
                            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 text-[11px] font-bold transition cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Invoice</span>
                          </button>

                          {isSupplier ? (
                            <button
                              type="button"
                              onClick={() => handleConvert(quote)}
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-purple-200 bg-purple-50/70 hover:bg-purple-100 text-[#7C3AED] text-[11px] font-bold transition cursor-pointer"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" />
                              <span>To Purchase</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleConvert(quote)}
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold transition cursor-pointer"
                            >
                              <ShoppingCart className="w-3.5 h-3.5" />
                              <span>To Sale</span>
                            </button>
                          )}

                          <button
                            type="button"
                            aria-label={`Delete ${quote.raw.quoteNo}`}
                            onClick={() => setDeleteTarget(quote)}
                            className="w-8 h-8 rounded-lg border border-rose-200 bg-rose-50/60 hover:bg-rose-100 text-[#DC2626] flex items-center justify-center transition cursor-pointer"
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

      {/* Create New Quotation Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-xl rounded-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-extrabold">
              <FileText className="w-4 h-4 text-[#DC2626]" />
              Create New Quotation / Requisition
            </DialogTitle>
            <DialogDescription className="text-xs">
              Generate a customer sales quote or a supplier purchase requisition
              (RFQ).
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!partyName.trim()) {
                toast.error("Please enter customer or supplier name");
                return;
              }
              if (draftTotal <= 0) {
                toast.error("Add at least one item or enter a total amount");
                return;
              }
              createMutation.mutate();
            }}
            className="space-y-3.5 text-xs"
          >
            {/* Type Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
              <button
                type="button"
                onClick={() => {
                  setQuoteType("CUSTOMER");
                  setPartyName("");
                  setPartyPhone("");
                }}
                className={`h-9 rounded-lg font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${quoteType === "CUSTOMER"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600"
                  }`}
              >
                <User className="w-3.5 h-3.5" />
                Customer Quote
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuoteType("SUPPLIER");
                  setPartyName("");
                  setPartyPhone("");
                }}
                className={`h-9 rounded-lg font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${quoteType === "SUPPLIER"
                  ? "bg-[#7C3AED] text-white shadow-xs"
                  : "text-slate-600"
                  }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                Supplier Requisition
              </button>
            </div>

            {/* Quick Party Picker */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Quick Select {quoteType === "SUPPLIER" ? "Supplier" : "Customer"}
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const id = e.target.value;
                    if (!id) return;
                    if (quoteType === "SUPPLIER") {
                      const s = suppliers.find((x) => x._id === id);
                      if (s) {
                        setPartyName(s.companyName || s.name);
                        setPartyPhone(s.phone);
                      }
                    } else {
                      const c = customers.find((x) => x._id === id);
                      if (c) {
                        setPartyName(c.name);
                        setPartyPhone(c.phone);
                        if (c.type === "wholesale") setRateType("WHOLESALE");
                      }
                    }
                  }}
                  className="w-full h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs cursor-pointer"
                >
                  <option value="">-- Optional lookup --</option>
                  {quoteType === "SUPPLIER"
                    ? suppliers.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.companyName || s.name} ({s.phone})
                      </option>
                    ))
                    : customers.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name} ({c.phone})
                      </option>
                    ))}
                </select>
              </div>

              {quoteType === "CUSTOMER" ? (
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Rate Mode
                  </label>
                  <select
                    value={rateType}
                    onChange={(e) =>
                      setRateType(e.target.value as "RETAIL" | "WHOLESALE")
                    }
                    className="w-full h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
                  >
                    <option value="RETAIL">Retail (খুচরা)</option>
                    <option value="WHOLESALE">Wholesale (পাইকারি)</option>
                  </select>
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Valid Until
                  </label>
                  <Input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="h-9 rounded-xl"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  {quoteType === "SUPPLIER" ? "Supplier Name" : "Customer Name"}{" "}
                  <span className="text-[#DC2626]">*</span>
                </label>
                <Input
                  required
                  value={partyName}
                  onChange={(e) => setPartyName(e.target.value)}
                  placeholder={
                    quoteType === "SUPPLIER"
                      ? "e.g. Haque Auto"
                      : "e.g. Zihad Hasan"
                  }
                  className="h-9 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Phone Number
                </label>
                <Input
                  value={partyPhone}
                  onChange={(e) => setPartyPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="h-9 rounded-xl font-mono"
                />
              </div>
            </div>

            {quoteType === "CUSTOMER" ? (
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Valid Until
                </label>
                <Input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="h-9 rounded-xl"
                />
              </div>
            ) : null}

            {/* Add Products to Quote */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2.5">
              <label className="font-bold text-slate-800 block">
                Add Products to Quote
              </label>
              <div className="flex gap-2">
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="flex-1 h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs cursor-pointer"
                >
                  <option value="">-- Select catalog product --</option>
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.sku} — {p.title} (
                      {fmtBDT(
                        quoteType === "SUPPLIER"
                          ? p.buyingPrice
                          : p.sellingPrice
                      )}
                      )
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  onClick={handleAddDraftProduct}
                  className="h-9 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Add
                </Button>
              </div>

              {draftLines.length > 0 ? (
                <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 max-h-[160px] overflow-y-auto">
                  {draftLines.map((line) => (
                    <div
                      key={line.id}
                      className="px-2.5 py-2 flex items-center justify-between gap-2"
                    >
                      <span className="font-semibold text-slate-800 truncate flex-1">
                        {line.title}
                      </span>
                      <div className="inline-flex items-center rounded border border-slate-200">
                        <button
                          type="button"
                          onClick={() =>
                            setDraftLines((prev) =>
                              prev
                                .map((l) =>
                                  l.id === line.id
                                    ? { ...l, qty: l.qty - 1 }
                                    : l
                                )
                                .filter((l) => l.qty > 0)
                            )
                          }
                          className="w-6 h-6 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-7 text-center font-bold">
                          {line.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftLines((prev) =>
                              prev.map((l) =>
                                l.id === line.id
                                  ? { ...l, qty: l.qty + 1 }
                                  : l
                              )
                            )
                          }
                          className="w-6 h-6 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="font-extrabold text-slate-900 tabular-nums w-20 text-right">
                        {fmtBDT(line.qty * line.unitPrice)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-2">
                  <Input
                    placeholder="Or type items summary (e.g. 10× Engine Oil)"
                    value={manualSummary}
                    onChange={(e) => setManualSummary(e.target.value)}
                    className="h-9 rounded-xl bg-white"
                  />
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Total ৳"
                    value={manualTotal}
                    onChange={(e) => setManualTotal(e.target.value)}
                    className="h-9 rounded-xl bg-white font-bold"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between rounded-xl bg-rose-50/70 border border-rose-200 px-4 py-2.5">
              <span className="font-bold text-slate-800">Estimated Total</span>
              <span className="text-lg font-black text-[#DC2626] tabular-nums">
                {fmtBDT(draftTotal)}
              </span>
            </div>

            <DialogFooter className="pt-1 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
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
                  : "Save Quotation"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Printable Quotation / RFQ Invoice Modal */}
      <Dialog
        open={previewQuote !== null}
        onOpenChange={(open) => {
          if (!open) setPreviewQuote(null);
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-[900px] w-[96vw] p-0 gap-0 rounded-2xl overflow-hidden border-0 shadow-2xl max-h-[94vh] flex flex-col bg-slate-100"
        >
          {previewQuote ? (
            (() => {
              const isSupplier = previewQuote.quoteType === "SUPPLIER";
              const branch =
                branches.find((b) => b._id === previewQuote.raw.branchId) ??
                branches[0] ??
                null;
              const matchedParty = isSupplier
                ? suppliers.find(
                  (s) =>
                    (s.phone &&
                      s.phone === previewQuote.raw.customerPhone) ||
                    s.companyName === previewQuote.raw.customerName ||
                    s.name === previewQuote.raw.customerName
                )
                : customers.find(
                  (c) =>
                    (c.phone &&
                      c.phone === previewQuote.raw.customerPhone) ||
                    c.name === previewQuote.raw.customerName
                );
              const lineItems = parseLineItems(
                previewQuote.cleanSummary,
                previewQuote.quoteType,
                previewQuote.raw.totalAmount,
                products
              );
              const totalUnits = lineItems.reduce((s, i) => s + i.qty, 0);

              return (
                <>
                  {/* Dark Top Header Bar */}
                  <div className="bg-[#0F172A] text-white px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0 print:hidden">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-indigo-300" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <DialogTitle className="text-sm sm:text-base font-extrabold text-white leading-tight">
                            {isSupplier
                              ? "Supplier RFQ Requisition"
                              : "Customer Sales Quotation"}
                          </DialogTitle>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide ${isSupplier
                              ? "bg-purple-500/25 text-purple-200 border border-purple-400/30"
                              : "bg-emerald-500/25 text-emerald-200 border border-emerald-400/30"
                              }`}
                          >
                            {isSupplier ? "SUPPLIER" : "CUSTOMER"}
                          </span>
                        </div>
                        <DialogDescription className="text-[11px] text-slate-300 font-mono mt-0.5 truncate">
                          {previewQuote.raw.quoteNo} • Issued:{" "}
                          {fmtFullDate(previewQuote.raw.createdAt)}
                        </DialogDescription>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        onClick={() => {
                          setPreviewQuote(null);
                          handleConvert(previewQuote);
                        }}
                        className={`h-9 px-3.5 rounded-xl text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${isSupplier
                          ? "bg-[#7C3AED] hover:bg-[#6D28D9]"
                          : "bg-emerald-600 hover:bg-emerald-700"
                          }`}
                      >
                        {isSupplier ? (
                          <ShoppingBag className="w-3.5 h-3.5" />
                        ) : (
                          <ShoppingCart className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isSupplier
                            ? "Convert to Purchase"
                            : "Convert to Sale"}
                        </span>
                      </Button>
                      <Button
                        type="button"
                        onClick={() => window.print()}
                        className="h-9 px-3.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print / Save PDF</span>
                      </Button>
                      <button
                        type="button"
                        aria-label="Close invoice preview"
                        onClick={() => setPreviewQuote(null)}
                        className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Scrollable White Invoice Sheet */}
                  <div className="flex-1 overflow-y-auto p-4 sm:p-6">
                    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-8 space-y-6 text-xs">
                      {/* Company Header */}
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="w-12 h-12 rounded-xl bg-[#0F172A] text-white font-black text-base flex items-center justify-center shrink-0">
                            AL
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-xl font-black text-[#DC2626] leading-none">
                              AutoLab
                            </h3>
                            <p className="text-xs font-bold text-slate-800 mt-1">
                              Automotive Parts &amp; Accessories Management
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                              {branch?.address ||
                                "47 Lalboru Super Market, R.N Road, Jashore"}{" "}
                              | Phone: {branch?.phone || "01602047510"} | Email:
                              autolabbd.admin@gmail.com
                            </p>
                          </div>
                        </div>

                        <div className="sm:text-right shrink-0 space-y-1">
                          <h4 className="text-base sm:text-lg font-black text-slate-900 uppercase tracking-tight leading-tight">
                            {isSupplier
                              ? "PURCHASE INQUIRY / RFQ"
                              : "SALES QUOTATION"}
                          </h4>
                          <p className="font-mono font-extrabold text-[#DC2626] text-xs">
                            #{previewQuote.raw.quoteNo}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Date:{" "}
                            <strong className="text-slate-800">
                              {fmtFullDate(previewQuote.raw.createdAt)}
                            </strong>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Valid Until:{" "}
                            <strong className="text-[#DC2626]">
                              {fmtFullDate(previewQuote.raw.validUntil)}
                            </strong>
                          </p>
                        </div>
                      </div>

                      {/* 2-Column Info Cards */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-1.5">
                          <div className="flex items-center justify-between border-b border-slate-200/80 pb-2 mb-2">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                              {isSupplier
                                ? "Supplier Information"
                                : "Customer Information"}
                            </span>
                            {isSupplier ? (
                              <Building2 className="w-3.5 h-3.5 text-slate-400" />
                            ) : (
                              <User className="w-3.5 h-3.5 text-slate-400" />
                            )}
                          </div>
                          <p className="text-sm font-black text-slate-900">
                            {previewQuote.raw.customerName}
                          </p>
                          <p className="text-[11px] text-slate-600 font-mono">
                            Phone: {previewQuote.raw.customerPhone || "—"}
                          </p>
                          <p className="text-[11px] text-slate-600">
                            Address:{" "}
                            {matchedParty?.address ||
                              branch?.address ||
                              "R.N Road, Jashore"}
                          </p>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-1.5">
                          <div className="flex items-center justify-between border-b border-slate-200/80 pb-2 mb-2">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                              Quotation Info
                            </span>
                            <FileText className="w-3.5 h-3.5 text-slate-400" />
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Type:</span>
                            <span className="font-bold text-slate-900">
                              {isSupplier
                                ? "Supplier RFQ Requisition"
                                : `Customer Quote (${previewQuote.rateLabel})`}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">Branch:</span>
                            <span className="font-bold text-slate-900">
                              {branchNameMap[previewQuote.raw.branchId] ||
                                "Main Branch"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="text-slate-500">Status:</span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase ${STATUS_CLASSES[previewQuote.displayStatus]
                                }`}
                            >
                              {previewQuote.displayStatus}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Items Table */}
                      <div className="rounded-xl border border-slate-200 overflow-hidden">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse min-w-[600px]">
                            <thead className="bg-slate-50 border-b border-slate-200">
                              <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                                <th className="py-3 pl-4 pr-2 w-12">SL</th>
                                <th className="py-3 px-2.5 w-32">Part NO</th>
                                <th className="py-3 px-2.5">Product Name</th>
                                <th className="py-3 px-2.5 w-28">Brand</th>
                                <th className="py-3 px-2.5 text-right w-28">
                                  {isSupplier ? "IC Rate" : "Unit Rate"}
                                </th>
                                <th className="py-3 pl-2.5 pr-4 text-right w-28">
                                  Quantity
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                              {lineItems.map((item) => (
                                <tr key={`${item.sl}-${item.title}`}>
                                  <td className="py-3 pl-4 pr-2 text-slate-400 font-semibold tabular-nums">
                                    {item.sl}
                                  </td>
                                  <td className="py-3 px-2.5">
                                    <span className="inline-block px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-700 font-mono text-[11px] font-bold">
                                      {item.sku}
                                    </span>
                                  </td>
                                  <td className="py-3 px-2.5 font-semibold text-slate-900">
                                    {item.title}
                                  </td>
                                  <td className="py-3 px-2.5">
                                    <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-semibold">
                                      {item.brand}
                                    </span>
                                  </td>
                                  <td className="py-3 px-2.5 text-right font-semibold text-slate-800 tabular-nums">
                                    {item.rate > 0 ? fmtBDT(item.rate) : "—"}
                                  </td>
                                  <td className="py-3 pl-2.5 pr-4 text-right font-extrabold text-slate-900 tabular-nums">
                                    {item.qty} Pcs
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Terms & Totals Summary */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
                        <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-1.5">
                          <p className="font-extrabold text-slate-900">
                            Terms &amp; Conditions:
                          </p>
                          {isSupplier ? (
                            <ol className="text-[11px] text-slate-600 leading-relaxed space-y-1 list-decimal list-inside">
                              <li>
                                উল্লেখিত পণ্যসমূহ নির্ধারিত তারিখের মধ্যে সরবরাহের জন্য
                                অনুরোধ করা যাচ্ছে।
                              </li>
                              <li>
                                মানসম্মত পণ্য ও সঠিক পার্ট নম্বর যাচাই করে ডেলিভারি নিশ্চিত
                                করুন।
                              </li>
                            </ol>
                          ) : (
                            <ol className="text-[11px] text-slate-600 leading-relaxed space-y-1 list-decimal list-inside">
                              <li>
                                এই কোটেশনটি উল্লেখিত মেয়াদ শেষ হওয়া পর্যন্ত কার্যকর থাকবে।
                              </li>
                              <li>
                                স্টক ও বাজারমূল্যের পরিবর্তনের কারণে মূল্য সমন্বয় হতে পারে।
                              </li>
                            </ol>
                          )}
                        </div>

                        <div className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-2.5">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500">
                                Total Products:
                              </span>
                              <span className="font-extrabold text-slate-900 tabular-nums">
                                {lineItems.length}{" "}
                                {lineItems.length === 1 ? "Item" : "Items"}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500">
                                Estimated Grand Total:
                              </span>
                              <span className="font-extrabold text-[#DC2626] tabular-nums">
                                {fmtBDT(previewQuote.raw.totalAmount)}
                              </span>
                            </div>
                          </div>

                          <div className="rounded-xl bg-[#0F172A] text-white px-4 py-3 flex items-center justify-between">
                            <span className="text-xs font-extrabold">
                              Total Quantity:
                            </span>
                            <span className="text-sm font-black tabular-nums">
                              {totalUnits} {totalUnits === 1 ? "Unit" : "Units"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Signatures Footer */}
                      <div className="flex items-center justify-between pt-8 text-[11px] font-bold text-slate-600">
                        <div className="w-40 text-center border-t border-dashed border-slate-400 pt-2">
                          Prepared By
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

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold text-[#DC2626]">
              Delete Quotation?

            </DialogTitle>
            <DialogDescription className="text-xs">
              Are you sure you want to delete this quotation? This action cannot be undone.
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
              onClick={handleDeleteConfirm}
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
