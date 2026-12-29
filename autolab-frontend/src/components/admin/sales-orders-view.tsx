"use client";

import React, { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  FileText,
  Globe,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShoppingBag,
  Smartphone,
  SquarePen,
  Store,
  Trash2,
  TrendingUp,
  Users,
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { adminApi } from "@/lib/admin-api";
import type { AdminBranch, AdminOrder } from "@/types/admin";

interface SalesOrdersViewProps {
  branchId: string;
  branches: AdminBranch[];
  globalSearch?: string;
  onOpenPos: () => void;
  onDataChanged: () => void;
}

type StatusTabKey = "ALL" | AdminOrder["status"];
type PaymentFilterKey = "ALL" | "PAID" | "PARTIAL" | "PENDING";

const STATUS_TABS: Array<{ key: StatusTabKey; label: string }> = [
  { key: "ALL", label: "All Orders (সকল অর্ডার)" },
  { key: "PENDING", label: "Pending (অপেক্ষমাণ)" },
  { key: "PROCESSING", label: "In Progress (প্রক্রিয়াধীন)" },
  { key: "COMPLETED", label: "Delivered (সম্পন্ন)" },
  { key: "CANCELLED", label: "Cancelled (বাতিল)" },
  { key: "RETURNED", label: "Returned (সম্পূর্ণ ফেরত)" },
];

const STATUS_META: Record<
  AdminOrder["status"],
  { label: string; selectClass: string; badgeClass: string }
> = {
  PENDING: {
    label: "Pending",
    selectClass:
      "bg-amber-50/80 border-amber-200 text-amber-800 hover:border-amber-300",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  PROCESSING: {
    label: "In Progress",
    selectClass:
      "bg-blue-50/80 border-blue-200 text-blue-800 hover:border-blue-300",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  COMPLETED: {
    label: "Delivered",
    selectClass:
      "bg-emerald-50/80 border-emerald-200 text-emerald-800 hover:border-emerald-300",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  RETURNED: {
    label: "Returned",
    selectClass:
      "bg-orange-50/80 border-orange-200 text-orange-800 hover:border-orange-300",
    badgeClass: "bg-orange-50 text-orange-700 border-orange-200",
  },
  CANCELLED: {
    label: "Cancelled",
    selectClass:
      "bg-rose-50/80 border-rose-200 text-rose-800 hover:border-rose-300",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

const CHANNEL_META: Record<
  AdminOrder["channel"],
  {
    label: string;
    subtitle: string;
    badgeClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  pos: {
    label: "POS Counter",
    subtitle: "কাউন্টার বিক্রয়",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: Store,
  },
  website: {
    label: "Website Order",
    subtitle: "অনলাইন ওয়েবসাইট",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    icon: Globe,
  },
  apps: {
    label: "Mobile App",
    subtitle: "অ্যাপ অর্ডার",
    badgeClass: "bg-cyan-50 text-cyan-700 border-cyan-200",
    icon: Smartphone,
  },
  dealer: {
    label: "Dealer Order",
    subtitle: "ডিলার অর্ডার",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
    icon: Users,
  },
  wholesale: {
    label: "Wholesale",
    subtitle: "পাইকারি অর্ডার",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    icon: Package,
  },
  retail: {
    label: "Retail Sale",
    subtitle: "খুচরা বিক্রয়",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    icon: ShoppingBag,
  },
};

const fmtBDT = (value: number) =>
  `৳${Number(value || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

const normalizePhone = (phone: string) => phone.replace(/\D/g, "");

function derivePaymentStatus(
  order: AdminOrder
): Exclude<PaymentFilterKey, "ALL"> {
  if (order.dueAmount <= 0 || order.paidAmount >= order.totalAmount) {
    return "PAID";
  }
  if (order.paidAmount > 0) return "PARTIAL";
  return "PENDING";
}

export function SalesOrdersView({
  branchId,
  branches,
  globalSearch = "",
  onOpenPos,
  onDataChanged,
}: SalesOrdersViewProps) {
  const queryClient = useQueryClient();
  const statusRailRef = useRef<HTMLDivElement>(null);

  // Filter State
  const [statusTab, setStatusTab] = useState<StatusTabKey>("ALL");
  const [searchQuery, setSearchQuery] = useState(globalSearch);
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [zoneFilter, setZoneFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilterKey>("ALL");
  const [outletFilter, setOutletFilter] = useState(branchId || "all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Active Action Modals / Drawers
  const [invoiceOrder, setInvoiceOrder] = useState<AdminOrder | null>(null);
  const [detailsOrder, setDetailsOrder] = useState<AdminOrder | null>(null);
  const [payOrder, setPayOrder] = useState<AdminOrder | null>(null);
  const [payAmountInput, setPayAmountInput] = useState("");
  const [cancelOrder, setCancelOrder] = useState<AdminOrder | null>(null);

  // --- Queries ---
  const ordersQuery = useQuery({
    queryKey: ["admin", "orders", outletFilter],
    queryFn: () => adminApi.getOrders(outletFilter),
  });

  const zonesQuery = useQuery({
    queryKey: ["admin", "zones"],
    queryFn: () => adminApi.getZones(),
  });

  const customersQuery = useQuery({
    queryKey: ["admin", "customers", "all"],
    queryFn: () => adminApi.getCustomers("all"),
  });

  const dealersQuery = useQuery({
    queryKey: ["admin", "dealers"],
    queryFn: () => adminApi.getDealers(),
  });

  const allOrders = useMemo(() => ordersQuery.data ?? [], [ordersQuery.data]);
  const zones = useMemo(() => zonesQuery.data ?? [], [zonesQuery.data]);
  const customers = useMemo(
    () => customersQuery.data ?? [],
    [customersQuery.data]
  );
  const dealers = useMemo(() => dealersQuery.data ?? [], [dealersQuery.data]);

  const branchNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of branches) map[b._id] = b.name;
    return map;
  }, [branches]);

  // --- Lookup contact zone hint for zone filtering ---
  const customerAddressByPhone = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of customers) {
      if (c.phone) map[normalizePhone(c.phone)] = c.address || "";
    }
    for (const d of dealers) {
      if (d.phone) {
        map[normalizePhone(d.phone)] = [d.address, d.district]
          .filter(Boolean)
          .join(", ");
      }
    }
    return map;
  }, [customers, dealers]);

  // --- Status Tab Counts ---
  const statusCounts = useMemo(() => {
    const counts: Record<StatusTabKey, number> = {
      ALL: allOrders.length,
      PENDING: 0,
      PROCESSING: 0,
      COMPLETED: 0,
      CANCELLED: 0,
      RETURNED: 0,
    };
    for (const o of allOrders) {
      counts[o.status] = (counts[o.status] ?? 0) + 1;
    }
    return counts;
  }, [allOrders]);

  // --- KPI Summary (computed from outlet-level orders, excluding cancelled revenue) ---
  const kpis = useMemo(() => {
    const valid = allOrders.filter((o) => o.status !== "CANCELLED");
    const revenueOrders = valid.filter((o) => o.status !== "RETURNED");
    return {
      totalOrders: allOrders.length,
      totalRevenue: revenueOrders.reduce((s, o) => s + o.totalAmount, 0),
      totalPaid: revenueOrders.reduce((s, o) => s + o.paidAmount, 0),
      totalDue: revenueOrders.reduce((s, o) => s + o.dueAmount, 0),
      dueCount: revenueOrders.filter((o) => o.dueAmount > 0).length,
    };
  }, [allOrders]);

  // --- Filtered Orders ---
  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const selectedZone =
      zoneFilter !== "ALL"
        ? zones.find((z) => z._id === zoneFilter) ?? null
        : null;
    const zoneKeywords = selectedZone
      ? selectedZone.districts
          .split(",")
          .map((d) => d.trim().toLowerCase())
          .filter(Boolean)
      : [];

    const startMs = startDate
      ? new Date(`${startDate}T00:00:00`).getTime()
      : null;
    const endMs = endDate
      ? new Date(`${endDate}T23:59:59.999`).getTime()
      : null;

    return allOrders.filter((o) => {
      if (statusTab !== "ALL" && o.status !== statusTab) return false;
      if (channelFilter !== "ALL" && o.channel !== channelFilter) return false;

      if (paymentFilter !== "ALL") {
        const payStatus = derivePaymentStatus(o);
        if (paymentFilter === "PENDING") {
          if (o.dueAmount <= 0) return false;
        } else if (payStatus !== paymentFilter) {
          return false;
        }
      }

      if (selectedZone) {
        const branchName = (branchNameMap[o.branchId] || "").toLowerCase();
        const addr = (
          customerAddressByPhone[normalizePhone(o.customerPhone)] || ""
        ).toLowerCase();
        const haystack = `${branchName} ${addr} ${o.customerName.toLowerCase()}`;
        if (
          zoneKeywords.length > 0 &&
          !zoneKeywords.some((kw) => haystack.includes(kw))
        ) {
          return false;
        }
      }

      if (startMs !== null || endMs !== null) {
        const dt = new Date(o.createdAt).getTime();
        if (startMs !== null && dt < startMs) return false;
        if (endMs !== null && dt > endMs) return false;
      }

      if (q) {
        const matchHeader =
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q);
        const matchItem = o.items.some((item) =>
          item.title.toLowerCase().includes(q)
        );
        if (!matchHeader && !matchItem) return false;
      }

      return true;
    });
  }, [
    allOrders,
    statusTab,
    channelFilter,
    paymentFilter,
    zoneFilter,
    zones,
    branchNameMap,
    customerAddressByPhone,
    startDate,
    endDate,
    searchQuery,
  ]);

  // --- Mutations ---
  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: AdminOrder["status"];
    }) => adminApi.updateOrderStatus(id, status),
    onSuccess: (updated) => {
      toast.success(
        `Order ${updated.orderNumber} updated to ${STATUS_META[updated.status].label}`
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      setDetailsOrder((curr) => (curr?._id === updated._id ? updated : curr));
      setCancelOrder(null);
      onDataChanged();
    },
    onError: (err) => {
      toast.error((err as Error).message || "Failed to update order status");
    },
  });

  const collectPaymentMutation = useMutation({
    mutationFn: async ({
      order,
      amount,
    }: {
      order: AdminOrder;
      amount: number;
    }) => {
      const phone = normalizePhone(order.customerPhone);
      const matchedDealer = phone
        ? dealers.find((d) => normalizePhone(d.phone) === phone)
        : undefined;
      if (matchedDealer) {
        await adminApi.payDealer(matchedDealer._id, amount);
        return { kind: "dealer" as const, name: matchedDealer.shopName };
      }
      const matchedCustomer = phone
        ? customers.find((c) => normalizePhone(c.phone) === phone)
        : undefined;
      if (matchedCustomer) {
        await adminApi.payCustomer(matchedCustomer._id, amount);
        return { kind: "customer" as const, name: matchedCustomer.name };
      }
      throw new Error(
        "No matching customer/dealer account found for this phone number. Create a customer profile or record due collection in Customer Management."
      );
    },
    onSuccess: (res, vars) => {
      toast.success(
        `Recorded ${fmtBDT(vars.amount)} payment for ${res.name} (${res.kind} ledger).`
      );
      setPayOrder(null);
      setPayAmountInput("");
      void queryClient.invalidateQueries({ queryKey: ["admin", "customers"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "dealers"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      onDataChanged();
    },
    onError: (err) => {
      toast.error((err as Error).message || "Could not record payment");
    },
  });

  const handleOpenPayModal = (order: AdminOrder) => {
    setPayOrder(order);
    setPayAmountInput(String(order.dueAmount));
  };

  const handleRefresh = () => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "overview"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "zones"] }),
    ]);
  };

  const clearFilters = () => {
    setStatusTab("ALL");
    setSearchQuery("");
    setChannelFilter("ALL");
    setZoneFilter("ALL");
    setPaymentFilter("ALL");
    setOutletFilter("all");
    setStartDate("");
    setEndDate("");
  };

  const hasActiveFilters =
    statusTab !== "ALL" ||
    searchQuery.trim().length > 0 ||
    channelFilter !== "ALL" ||
    zoneFilter !== "ALL" ||
    paymentFilter !== "ALL" ||
    outletFilter !== "all" ||
    Boolean(startDate) ||
    Boolean(endDate);

  const isLoading = ordersQuery.isPending || ordersQuery.isFetching;

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-100 text-[#DC2626] flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Sales Orders &amp; Invoices (বিক্রয় ও অর্ডার ব্যবস্থাপনা)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              সকল কাউন্টার বিক্রি, অনলাইন অর্ডার, ডেলিভারি ও বকেয়া ইনভয়েস ম্যানেজমেন্ট
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenPos}
          className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-extrabold shadow-md shadow-red-500/20 transition cursor-pointer shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Order (নতুন বিক্রি / POS)</span>
        </button>
      </section>

      {/* 4 KPI Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => {
            setStatusTab("ALL");
            setPaymentFilter("ALL");
          }}
          className="text-left bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 flex items-center justify-between gap-3 hover:border-slate-300 transition cursor-pointer"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Orders
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
              {kpis.totalOrders}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              সর্বমোট সেলস অর্ডার
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
        </button>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Sales Revenue
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums truncate">
              {fmtBDT(kpis.totalRevenue)}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">মোট বিক্রয় মূল্য</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            setPaymentFilter((curr) => (curr === "PAID" ? "ALL" : "PAID"))
          }
          className={`text-left bg-white rounded-2xl border shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 flex items-center justify-between gap-3 transition cursor-pointer ${
            paymentFilter === "PAID"
              ? "border-emerald-400 ring-2 ring-emerald-500/10"
              : "border-slate-200/80 hover:border-emerald-200"
          }`}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Total Paid
            </p>
            <p className="text-2xl font-black text-emerald-700 mt-1 tabular-nums truncate">
              {fmtBDT(kpis.totalPaid)}
            </p>
            <p className="text-[11px] text-emerald-600/80 mt-0.5">
              পরিশোধিত অর্থ
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setPaymentFilter((curr) => (curr === "PENDING" ? "ALL" : "PENDING"))
          }
          className={`text-left bg-white rounded-2xl border shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 flex items-center justify-between gap-3 transition cursor-pointer ${
            paymentFilter === "PENDING"
              ? "border-rose-400 ring-2 ring-rose-500/15"
              : "border-slate-200/80 hover:border-rose-200"
          }`}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#DC2626] inline-flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" />
              Outstanding Due
            </p>
            <p className="text-2xl font-black text-[#DC2626] mt-1 tabular-nums truncate">
              {fmtBDT(kpis.totalDue)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              বকেয়া দেখতে ক্লিক করুন ({kpis.dueCount})
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-100 text-[#DC2626] flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5" />
          </div>
        </button>
      </section>

      {/* Scrollable Status Tabs Bar */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-2 py-2 flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Scroll tabs left"
          onClick={() =>
            statusRailRef.current?.scrollBy({ left: -220, behavior: "smooth" })
          }
          className="w-7 h-7 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        <div
          ref={statusRailRef}
          className="flex-1 flex items-center gap-1.5 overflow-x-auto pb-0.5"
        >
          {STATUS_TABS.map((tab) => {
            const active = statusTab === tab.key;
            const count = statusCounts[tab.key];
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                  active
                    ? "bg-[#0F172A] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span>{tab.label}</span>
                {count > 0 ? (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Scroll tabs right"
          onClick={() =>
            statusRailRef.current?.scrollBy({ left: 220, behavior: "smooth" })
          }
          className="w-7 h-7 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </section>

      {/* Multi-Facet Search & Filter Bar */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[210px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Order #, Customer Name, Mobile, Part..."
              className="w-full h-9 pl-8 pr-8 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-red-400"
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
            aria-label="Filter by channel"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <option value="ALL">All Channels (সকল চ্যানেল)</option>
            <option value="pos">POS Counter</option>
            <option value="website">Website Order</option>
            <option value="apps">Mobile App</option>
            <option value="dealer">Dealer Order</option>
            <option value="wholesale">Wholesale</option>
            <option value="retail">Retail</option>
          </select>

          <select
            aria-label="Filter by zone"
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <option value="ALL">All Zones / Divisions (সকল জোন)</option>
            {zones.some((z) => z.type === "DIVISION" || z.code.startsWith("DIV-")) ? (
              <optgroup label="Bangladesh Divisions (বাংলাদেশ বিভাগসমূহ)">
                {zones
                  .filter((z) => z.type === "DIVISION" || z.code.startsWith("DIV-"))
                  .map((z) => (
                    <option key={z._id} value={z._id}>
                      {z.name}
                      {z.bnName ? ` — ${z.bnName}` : ""}
                    </option>
                  ))}
              </optgroup>
            ) : null}
            {zones.some((z) => z.type !== "DIVISION" && !z.code.startsWith("DIV-")) ? (
              <optgroup label="Custom Zones (কাস্টম জোন)">
                {zones
                  .filter((z) => z.type !== "DIVISION" && !z.code.startsWith("DIV-"))
                  .map((z) => (
                    <option key={z._id} value={z._id}>
                      {z.name}
                    </option>
                  ))}
              </optgroup>
            ) : null}
          </select>

          <select
            aria-label="Filter by payment status"
            value={paymentFilter}
            onChange={(e) =>
              setPaymentFilter(e.target.value as PaymentFilterKey)
            }
            className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <option value="ALL">All Payment Status</option>
            <option value="PAID">Paid (সম্পূর্ণ পরিশোধ)</option>
            <option value="PARTIAL">Partial (আংশিক)</option>
            <option value="PENDING">Pending / Due (বকেয়া)</option>
          </select>

          <select
            aria-label="Filter by branch"
            value={outletFilter}
            onChange={(e) => setOutletFilter(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <option value="all">All Outlets / Branches</option>
            {branches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 cursor-pointer"
          />

          <input
            type="date"
            aria-label="End date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 cursor-pointer"
          />

          <button
            type="button"
            onClick={handleRefresh}
            aria-label="Refresh orders"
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

      {/* Orders Table Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
        {ordersQuery.isPending ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-14 rounded-xl bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-12 text-center space-y-2.5">
            <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">
              No sales orders match your filters
            </p>
            <p className="text-xs text-slate-400">
              Try adjusting your search or status tab, or create a new POS order.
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
                onClick={onOpenPos}
                className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                Create Order
              </Button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[980px]">
              <thead className="bg-slate-50 border-b border-slate-200/80">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-4 pr-2">SL</th>
                  <th className="py-3 px-2.5">Invoice # / Date</th>
                  <th className="py-3 px-2.5">Customer Details</th>
                  <th className="py-3 px-2.5">
                    Origin / Branch (উৎস ও শাখা)
                  </th>
                  <th className="py-3 px-2.5 text-center">Items</th>
                  <th className="py-3 px-2.5 text-right">Grand Total</th>
                  <th className="py-3 px-2.5 text-right">Paid / Due</th>
                  <th className="py-3 px-2.5 text-center">Payment</th>
                  <th className="py-3 px-2.5 text-center">Status</th>
                  <th className="py-3 pl-2.5 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredOrders.map((order, idx) => {
                  const chMeta =
                    CHANNEL_META[order.channel] ?? CHANNEL_META.pos;
                  const ChIcon = chMeta.icon;
                  const payStatus = derivePaymentStatus(order);
                  const stMeta = STATUS_META[order.status];
                  const itemCount = order.items.reduce(
                    (sum, item) => sum + item.qty,
                    0
                  );
                  const branchName =
                    branchNameMap[order.branchId] || "Main Outlet";

                  return (
                    <tr
                      key={order._id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 pl-4 pr-2 text-slate-400 font-semibold tabular-nums">
                        {idx + 1}
                      </td>

                      <td className="py-3.5 px-2.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(order)}
                          className="font-mono font-extrabold text-[#DC2626] hover:underline block cursor-pointer"
                        >
                          #{order.orderNumber}
                        </button>
                        <span className="text-[11px] text-slate-400">
                          {fmtDate(order.createdAt)}
                        </span>
                      </td>

                      <td className="py-3.5 px-2.5">
                        <p className="font-bold text-slate-900 leading-tight">
                          {order.customerName}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                          {order.customerPhone || "Walk-in"}
                        </p>
                      </td>

                      <td className="py-3.5 px-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${chMeta.badgeClass}`}
                        >
                          <ChIcon className="w-3 h-3" />
                          {chMeta.label}
                        </span>
                        <p className="text-[11px] font-bold text-slate-800 mt-1">
                          {branchName}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {order.channel === "website"
                            ? chMeta.subtitle
                            : "By: Super Admin"}
                        </p>
                      </td>

                      <td className="py-3.5 px-2.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setDetailsOrder(order)}
                          className="inline-flex flex-col items-center justify-center px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-bold text-slate-700 leading-tight cursor-pointer"
                        >
                          <span className="text-slate-900 font-extrabold">
                            {Math.max(itemCount, order.items.length)}
                          </span>
                          <span className="text-slate-400 font-semibold">
                            items
                          </span>
                        </button>
                      </td>

                      <td className="py-3.5 px-2.5 text-right font-black text-slate-900 tabular-nums whitespace-nowrap">
                        {fmtBDT(order.totalAmount)}
                      </td>

                      <td className="py-3.5 px-2.5 text-right tabular-nums whitespace-nowrap">
                        <p className="font-extrabold text-emerald-700">
                          {fmtBDT(order.paidAmount)}
                        </p>
                        {order.dueAmount > 0 ? (
                          <p className="text-[11px] font-bold text-[#DC2626]">
                            Due: {fmtBDT(order.dueAmount)}
                          </p>
                        ) : (
                          <p className="text-[10px] font-bold text-emerald-600">
                            ✓ Paid
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-2.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            payStatus === "PAID"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : payStatus === "PARTIAL"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-rose-50 text-[#DC2626] border-rose-200"
                          }`}
                        >
                          {payStatus}
                        </span>
                        <p className="text-[10px] font-semibold text-slate-400 mt-1 uppercase">
                          {order.paymentMethod}
                        </p>
                      </td>

                      <td className="py-3.5 px-2.5 text-center whitespace-nowrap">
                        <select
                          aria-label={`Status for ${order.orderNumber}`}
                          disabled={statusMutation.isPending}
                          value={order.status}
                          onChange={(e) => {
                            const next = e.target.value as AdminOrder["status"];
                            if (next === "CANCELLED") {
                              setCancelOrder(order);
                            } else {
                              statusMutation.mutate({
                                id: order._id,
                                status: next,
                              });
                            }
                          }}
                          className={`h-8 px-2.5 rounded-xl border text-[11px] font-bold cursor-pointer focus:outline-none ${stMeta.selectClass}`}
                        >
                          <option value="PENDING">Pending</option>
                          <option value="PROCESSING">In Progress</option>
                          <option value="COMPLETED">Delivered</option>
                          <option value="RETURNED">Returned</option>
                          <option value="CANCELLED">Cancelled</option>
                        </select>
                      </td>

                      <td className="py-3.5 pl-2.5 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="View Invoice"
                            onClick={() => setInvoiceOrder(order)}
                            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Order Details & Edit Status"
                            onClick={() => setDetailsOrder(order)}
                            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 hover:text-blue-600 text-slate-600 flex items-center justify-center cursor-pointer"
                          >
                            <SquarePen className="w-3.5 h-3.5" />
                          </button>
                          {order.dueAmount > 0 &&
                          order.status !== "CANCELLED" ? (
                            <button
                              type="button"
                              title="Collect Due Payment"
                              onClick={() => handleOpenPayModal(order)}
                              className="w-8 h-8 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-700 flex items-center justify-center cursor-pointer"
                            >
                              <DollarSign className="w-3.5 h-3.5" />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            title="Cancel Order"
                            disabled={order.status === "CANCELLED"}
                            onClick={() => setCancelOrder(order)}
                            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-[#DC2626] text-slate-500 flex items-center justify-center disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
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

        {/* Table Footer Count */}
        {!ordersQuery.isPending && filteredOrders.length > 0 ? (
          <div className="px-4 sm:px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 font-medium">
            <span>
              Showing <strong className="text-slate-900">{filteredOrders.length}</strong>{" "}
              of <strong className="text-slate-900">{allOrders.length}</strong>{" "}
              order(s)
            </span>
            <span>
              Filtered Total:{" "}
              <strong className="text-slate-900 tabular-nums">
                {fmtBDT(
                  filteredOrders.reduce((s, o) => s + o.totalAmount, 0)
                )}
              </strong>
            </span>
          </div>
        ) : null}
      </section>

      {/* Printable Invoice Modal */}
      <Dialog
        open={invoiceOrder !== null}
        onOpenChange={(open) => {
          if (!open) setInvoiceOrder(null);
        }}
      >
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-extrabold">
              <FileText className="w-4 h-4 text-[#DC2626]" />
              Invoice #{invoiceOrder?.orderNumber}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {invoiceOrder ? fmtDate(invoiceOrder.createdAt) : ""}
            </DialogDescription>
          </DialogHeader>

          {invoiceOrder ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-dashed border-slate-300">
                <div>
                  <p className="text-sm font-black text-slate-900">AutoLab</p>
                  <p className="text-[11px] text-slate-500">
                    {branchNameMap[invoiceOrder.branchId] || "Main Outlet"}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {new Date(invoiceOrder.createdAt).toLocaleString("en-BD")}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-bold text-[#DC2626]">
                    #{invoiceOrder.orderNumber}
                  </p>
                  <p className="text-[10px] font-bold uppercase text-slate-500">
                    {CHANNEL_META[invoiceOrder.channel]?.label} •{" "}
                    {invoiceOrder.paymentMethod}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <div>
                  <p className="font-bold text-slate-900">
                    {invoiceOrder.customerName}
                  </p>
                  <p className="text-slate-500 font-mono">
                    {invoiceOrder.customerPhone || "Walk-in"}
                  </p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    STATUS_META[invoiceOrder.status].badgeClass
                  }`}
                >
                  {STATUS_META[invoiceOrder.status].label}
                </span>
              </div>

              <table className="w-full text-[11px] border-t border-b border-slate-200">
                <thead>
                  <tr className="text-left text-slate-400 uppercase text-[9px]">
                    <th className="py-1.5">Item</th>
                    <th className="py-1.5 text-center">Qty</th>
                    <th className="py-1.5 text-right">Rate</th>
                    <th className="py-1.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoiceOrder.items.map((item, i) => (
                    <tr key={`${item.productId}-${i}`}>
                      <td className="py-1.5 pr-2 font-medium text-slate-800">
                        {item.title}
                      </td>
                      <td className="py-1.5 text-center font-bold">
                        {item.qty}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">
                        {fmtBDT(item.unitPrice)}
                      </td>
                      <td className="py-1.5 text-right font-bold tabular-nums">
                        {fmtBDT(item.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Subtotal</span>
                  <span className="font-semibold tabular-nums">
                    {fmtBDT(invoiceOrder.subtotal)}
                  </span>
                </div>
                {invoiceOrder.discount > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Discount</span>
                    <span className="font-semibold text-emerald-700 tabular-nums">
                      -{fmtBDT(invoiceOrder.discount)}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between text-sm font-black pt-1 border-t border-slate-200">
                  <span>Grand Total</span>
                  <span className="text-[#DC2626] tabular-nums">
                    {fmtBDT(invoiceOrder.totalAmount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Paid</span>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    {fmtBDT(invoiceOrder.paidAmount)}
                  </span>
                </div>
                {invoiceOrder.dueAmount > 0 ? (
                  <div className="flex justify-between">
                    <span className="text-[#DC2626] font-bold">Due</span>
                    <span className="font-bold text-[#DC2626] tabular-nums">
                      {fmtBDT(invoiceOrder.dueAmount)}
                    </span>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => window.print()}
              className="rounded-xl cursor-pointer"
            >
              <Printer className="w-4 h-4 mr-1.5" />
              Print Invoice
            </Button>
            <Button
              type="button"
              onClick={() => setInvoiceOrder(null)}
              className="rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white cursor-pointer"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Order Details Slide-Over Sheet */}
      <Sheet
        open={detailsOrder !== null}
        onOpenChange={(open) => {
          if (!open) setDetailsOrder(null);
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:!max-w-[460px] p-0 gap-0 bg-white flex flex-col"
        >
          {detailsOrder ? (
            <>
              <SheetHeader className="px-5 py-4 border-b border-slate-100 pr-12">
                <SheetTitle className="text-base font-extrabold">
                  Order #{detailsOrder.orderNumber}
                </SheetTitle>
                <SheetDescription className="text-xs">
                  {fmtDate(detailsOrder.createdAt)} •{" "}
                  {branchNameMap[detailsOrder.branchId] || "Main Outlet"}
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Customer
                    </p>
                    <p className="font-bold text-slate-900 mt-0.5">
                      {detailsOrder.customerName}
                    </p>
                    <p className="font-mono text-slate-500 text-[11px]">
                      {detailsOrder.customerPhone || "Walk-in"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Est. Profit
                    </p>
                    <p className="text-base font-black text-emerald-700 mt-0.5 tabular-nums">
                      {fmtBDT(detailsOrder.profit)}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {CHANNEL_META[detailsOrder.channel]?.label}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    Update Order Status
                  </label>
                  <select
                    disabled={statusMutation.isPending}
                    value={detailsOrder.status}
                    onChange={(e) =>
                      statusMutation.mutate({
                        id: detailsOrder._id,
                        status: e.target.value as AdminOrder["status"],
                      })
                    }
                    className={`w-full h-10 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                      STATUS_META[detailsOrder.status].selectClass
                    }`}
                  >
                    <option value="PENDING">Pending (অপেক্ষমাণ)</option>
                    <option value="PROCESSING">
                      In Progress (প্রক্রিয়াধীন)
                    </option>
                    <option value="COMPLETED">Delivered (সম্পন্ন)</option>
                    <option value="RETURNED">Returned (ফেরত)</option>
                    <option value="CANCELLED">Cancelled (বাতিল)</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-extrabold uppercase text-slate-500">
                    Order Items ({detailsOrder.items.length})
                  </p>
                  <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                    {detailsOrder.items.map((item, idx) => (
                      <div
                        key={`${item.productId}-${idx}`}
                        className="p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 uppercase text-[11px]">
                            {item.title}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {item.qty} × {fmtBDT(item.unitPrice)} (Cost:{" "}
                            {fmtBDT(item.buyingPrice)})
                          </p>
                        </div>
                        <span className="font-extrabold text-slate-900 tabular-nums shrink-0">
                          {fmtBDT(item.total)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <SheetFooter className="px-5 py-3.5 border-t border-slate-100 flex-row justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setInvoiceOrder(detailsOrder);
                    setDetailsOrder(null);
                  }}
                  className="rounded-xl cursor-pointer"
                >
                  <Printer className="w-4 h-4 mr-1.5" />
                  Invoice
                </Button>
                <Button
                  type="button"
                  onClick={() => setDetailsOrder(null)}
                  className="rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white cursor-pointer"
                >
                  Close
                </Button>
              </SheetFooter>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* Collect Due Payment Modal */}
      <Dialog
        open={payOrder !== null}
        onOpenChange={(open) => {
          if (!open) setPayOrder(null);
        }}
      >
        <DialogContent className="sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-extrabold">
              <DollarSign className="w-4 h-4 text-amber-600" />
              Collect Due Payment
            </DialogTitle>
            <DialogDescription className="text-xs">
              Invoice #{payOrder?.orderNumber} • {payOrder?.customerName}
            </DialogDescription>
          </DialogHeader>

          {payOrder ? (
            <div className="space-y-3 text-xs">
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 flex items-center justify-between">
                <span className="font-bold text-rose-700">Outstanding Due</span>
                <span className="text-lg font-black text-[#DC2626] tabular-nums">
                  {fmtBDT(payOrder.dueAmount)}
                </span>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Payment Amount (৳)
                </label>
                <Input
                  type="number"
                  min={1}
                  max={payOrder.dueAmount}
                  step="0.01"
                  value={payAmountInput}
                  onChange={(e) => setPayAmountInput(e.target.value)}
                  className="h-10 rounded-xl font-bold"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPayAmountInput(String(payOrder.dueAmount))}
                  className="h-7 px-3 rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50 font-bold text-[11px] cursor-pointer"
                >
                  Full ({fmtBDT(payOrder.dueAmount)})
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPayAmountInput(
                      String(Math.round((payOrder.dueAmount / 2) * 100) / 100)
                    )
                  }
                  className="h-7 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 font-bold text-[11px] cursor-pointer"
                >
                  50%
                </button>
              </div>
            </div>
          ) : null}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPayOrder(null)}
              className="rounded-xl cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={collectPaymentMutation.isPending}
              onClick={() => {
                if (!payOrder) return;
                const amount = Number(payAmountInput);
                if (!Number.isFinite(amount) || amount <= 0) {
                  toast.error("Enter a valid payment amount");
                  return;
                }
                collectPaymentMutation.mutate({ order: payOrder, amount });
              }}
              className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
            >
              {collectPaymentMutation.isPending
                ? "Recording..."
                : "Record Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Order Confirmation Dialog */}
      <Dialog
        open={cancelOrder !== null}
        onOpenChange={(open) => {
          if (!open) setCancelOrder(null);
        }}
      >
        <DialogContent className="sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold text-[#DC2626]">
              Cancel Order #{cancelOrder?.orderNumber}?
            </DialogTitle>
            <DialogDescription className="text-xs">
              This will mark the order as <strong>CANCELLED</strong> and restore
              sold item quantities back into branch stock.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancelOrder(null)}
              className="rounded-xl cursor-pointer"
            >
              Keep Order
            </Button>
            <Button
              type="button"
              disabled={statusMutation.isPending}
              onClick={() => {
                if (!cancelOrder) return;
                statusMutation.mutate({
                  id: cancelOrder._id,
                  status: "CANCELLED",
                });
              }}
              className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer"
            >
              Confirm Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
