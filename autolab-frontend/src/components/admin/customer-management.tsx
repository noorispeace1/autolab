"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronDown,
  DollarSign,
  Globe,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  Shield,
  Smartphone,
  UserCheck,
  Users,
  Wallet,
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
import type { AdminCustomer } from "@/types/admin";

export type CustomerTabKey =
  | "all"
  | "apps"
  | "website"
  | "wholesale"
  | "retail"
  | "dealer";

interface CustomerRow {
  _id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  channel: "apps" | "website" | "wholesale" | "retail" | "dealer";
  source: "customer" | "dealer";
  totalOrders: number;
  totalSpent: number;
  dueAmount: number;
  shopName?: string;
}

interface CustomerManagementProps {
  initialTab?: CustomerTabKey;
  onOpenPos?: () => void;
  onDataChanged?: () => void;
}

const fmtTk = (v: number) =>
  `৳${Number(v || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 0,
  })}`;

const TAB_ITEMS: Array<{
  key: CustomerTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: "purple";
}> = [
  { key: "all", label: "All Customers", icon: Users },
  { key: "apps", label: "Apps Customer", icon: Smartphone },
  { key: "website", label: "Website Customer", icon: Globe },
  { key: "wholesale", label: "Whole Sale Customer", icon: Building2 },
  { key: "retail", label: "Retail Customer", icon: UserCheck },
  {
    key: "dealer",
    label: "Dealer Customer",
    icon: Shield,
    accent: "purple",
  },
];

export function CustomerManagement({
  initialTab = "all",
  onOpenPos,
  onDataChanged,
}: CustomerManagementProps) {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<CustomerTabKey>(initialTab);
  const [search, setSearch] = useState("");
  const [onlyDues, setOnlyDues] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [payInputs, setPayInputs] = useState<Record<string, string>>({});

  // Add Customer Modal
  const [addOpen, setAddOpen] = useState(false);
  const [newCustomer, setNewCustomer] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    type: "retail" as AdminCustomer["type"],
    dueAmount: "0",
  });

  // TanStack Queries
  const customersQuery = useQuery({
    queryKey: ["admin-customers-all"],
    queryFn: () => adminApi.getCustomers("all"),
  });

  const dealersQuery = useQuery({
    queryKey: ["dealership-overview-for-customers"],
    queryFn: () => adminApi.getDealershipOverview({}),
  });

  const ordersQuery = useQuery({
    queryKey: ["admin-orders-for-customer-ledger"],
    queryFn: () => adminApi.getOrders("all", "ALL"),
  });

  // Merge Customers + Dealers into unified ledger list
  const unifiedRows = useMemo<CustomerRow[]>(() => {
    const customerRows: CustomerRow[] = (customersQuery.data ?? []).map(
      (c) => ({
        _id: c._id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        address: c.address,
        channel: c.type,
        source: "customer",
        totalOrders: c.totalOrders,
        totalSpent: c.totalSpent,
        dueAmount: c.dueAmount,
      })
    );

    const dealerRows: CustomerRow[] = (
      dealersQuery.data?.allDealers ?? []
    ).map((d) => ({
      _id: `dealer-row-${d._id}`,
      name: `${d.shopName}`,
      email: d.email,
      phone: d.phone,
      address: `${d.name} • Zone: ${d.zone}`,
      channel: "dealer",
      source: "dealer",
      totalOrders: d.totalOrders,
      totalSpent: d.totalWholesale,
      dueAmount: d.dueBalance,
      shopName: d.shopName,
    }));

    return [...customerRows, ...dealerRows];
  }, [customersQuery.data, dealersQuery.data?.allDealers]);

  // Filter by tab + search
  const tabAndSearchRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unifiedRows.filter((row) => {
      if (activeTab !== "all" && row.channel !== activeTab) return false;
      if (q) {
        return (
          row.name.toLowerCase().includes(q) ||
          row.phone.toLowerCase().includes(q) ||
          row.email.toLowerCase().includes(q) ||
          row.address.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [unifiedRows, activeTab, search]);

  const displayedRows = useMemo(
    () =>
      onlyDues
        ? tabAndSearchRows.filter((r) => r.dueAmount > 0)
        : tabAndSearchRows,
    [tabAndSearchRows, onlyDues]
  );

  // KPI metrics (over current tab/search scope)
  const totalCustomers = tabAndSearchRows.length;
  const customersWithDue = tabAndSearchRows.filter(
    (r) => r.dueAmount > 0
  ).length;
  const totalOutstandingDue = tabAndSearchRows.reduce(
    (sum, r) => sum + Math.max(0, r.dueAmount),
    0
  );

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ["admin-customers-all"] });
    void qc.invalidateQueries({ queryKey: ["dealership-overview"] });
    void qc.invalidateQueries({
      queryKey: ["dealership-overview-for-customers"],
    });
    onDataChanged?.();
  };

  // Mutations
  const createCustomerMut = useMutation({
    mutationFn: adminApi.createCustomer,
    onSuccess: () => {
      toast.success("নতুন কাস্টমার সফলভাবে যুক্ত হয়েছে!");
      setAddOpen(false);
      setNewCustomer({
        name: "",
        phone: "",
        email: "",
        address: "",
        type: "retail",
        dueAmount: "0",
      });
      invalidateAll();
    },
    onError: (err) => {
      toast.error((err as Error).message || "কাস্টমার যুক্ত করা যায়নি");
    },
  });

  const payCustomerMut = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: number }) =>
      adminApi.payCustomer(id, amount),
    onSuccess: (_data, vars) => {
      toast.success(`${fmtTk(vars.amount)} বকেয়া আদায় সফল হয়েছে!`);
      setPayInputs((prev) => {
        const next = { ...prev };
        delete next[vars.id];
        return next;
      });
      invalidateAll();
    },
    onError: (err) => {
      toast.error((err as Error).message || "পেমেন্ট রেকর্ড করা যায়নি");
    },
  });

  const payDealerMut = useMutation({
    mutationFn: ({
      dealerId,
      amount,
      dealerName,
    }: {
      dealerId: string;
      amount: number;
      dealerName: string;
    }) =>
      adminApi.createSettlement({
        dealerId,
        amount,
        paymentMethod: "CASH",
        submittedBy: dealerName,
        note: "Collected from Customer Management Ledger",
      }),
    onSuccess: () => {
      toast.success("ডিলারের সেটেলমেন্ট রিকোয়েস্ট জমা হয়েছে!");
      invalidateAll();
    },
    onError: (err) => {
      toast.error((err as Error).message || "সেটেলমেন্ট জমা ব্যর্থ হয়েছে");
    },
  });

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomer.name.trim() || !newCustomer.phone.trim()) {
      toast.error("নাম ও মোবাইল নম্বর আবশ্যক");
      return;
    }
    createCustomerMut.mutate({
      name: newCustomer.name.trim(),
      phone: newCustomer.phone.trim(),
      email: newCustomer.email.trim(),
      address: newCustomer.address.trim() || "Shop Counter / Local Sale",
      type: newCustomer.type,
      totalOrders: 0,
      totalSpent: 0,
      dueAmount: Math.max(0, Number(newCustomer.dueAmount || 0)),
    });
  };

  const handleCollectDue = (row: CustomerRow) => {
    const rawVal = payInputs[row._id] ?? String(row.dueAmount);
    const amount = Math.min(row.dueAmount, Math.max(0, Number(rawVal || 0)));
    if (amount <= 0) {
      toast.error("সঠিক টাকার পরিমাণ লিখুন");
      return;
    }
    if (row.source === "customer") {
      payCustomerMut.mutate({ id: row._id, amount });
    } else {
      const realDealerId = row._id.replace("dealer-row-", "");
      payDealerMut.mutate({
        dealerId: realDealerId,
        amount,
        dealerName: row.name,
      });
    }
  };

  const getCustomerOrders = (row: CustomerRow) => {
    const all = ordersQuery.data ?? [];
    return all.filter(
      (o) =>
        (row.phone && o.customerPhone === row.phone) ||
        o.customerName.toLowerCase() === row.name.toLowerCase()
    );
  };

  const renderChannelBadges = (channel: CustomerRow["channel"]) => {
    if (channel === "apps") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100 text-[10px] font-bold">
          <Smartphone className="w-2.5 h-2.5" />
          Apps
        </span>
      );
    }
    if (channel === "website") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100 text-[10px] font-bold">
          <Globe className="w-2.5 h-2.5" />
          Website
        </span>
      );
    }
    if (channel === "wholesale") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200/80 text-[10px] font-bold">
          <Building2 className="w-2.5 h-2.5" />
          Wholesale
        </span>
      );
    }
    if (channel === "dealer") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200/80 text-[10px] font-bold">
          <Shield className="w-2.5 h-2.5" />
          Dealer
        </span>
      );
    }
    return (
      <>
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">
          Walk-in / Auto
        </span>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold">
          <UserCheck className="w-2.5 h-2.5" />
          Retail
        </span>
      </>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Customer Management &amp; Ledgers
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            গ্রাহকদের তালিকা, মোট ক্রয় এবং বকেয়া (Customer Due) হিসাব ও কালেকশন
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => setAddOpen(true)}
            className="rounded-xl h-10 px-3.5 text-xs font-bold border-slate-200 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            Add Customer
          </Button>

          <Button
            type="button"
            onClick={onOpenPos}
            className="bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded-xl h-10 px-4 text-xs sm:text-sm font-bold shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4 mr-1" />
            New POS Sale (নতুন বিক্রি)
          </Button>
        </div>
      </div>

      {/* 6 Channel Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {TAB_ITEMS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          const isPurple = tab.accent === "purple";
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                setExpandedId(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                isActive
                  ? isPurple
                    ? "bg-purple-600 text-white border-purple-600 shadow-sm"
                    : "bg-[#0F172A] text-white border-[#0F172A] shadow-sm"
                  : isPurple
                    ? "bg-white text-purple-700 border-purple-200 hover:bg-purple-50"
                    : "bg-white text-slate-700 border-slate-200/90 hover:bg-slate-50"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 3 KPI Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              TOTAL CUSTOMERS
            </p>
            <p className="text-3xl font-extrabold text-slate-900 mt-2 leading-none">
              {totalCustomers}
            </p>
            <p className="text-[11px] text-slate-500 mt-2">
              নিবন্ধিত ও ওয়াক-ইন গ্রাহক
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
            <Users className="w-4.5 h-4.5 text-blue-600" />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOnlyDues((prev) => !prev)}
          className={`text-left bg-white rounded-2xl border shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-5 flex items-start justify-between gap-3 transition cursor-pointer ${
            onlyDues
              ? "border-amber-400 ring-2 ring-amber-100"
              : "border-slate-200/80 hover:border-amber-300"
          }`}
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-amber-600">
              CUSTOMERS WITH DUE
            </p>
            <p className="text-3xl font-extrabold text-amber-600 mt-2 leading-none">
              {customersWithDue}
            </p>
            <p className="text-[11px] text-slate-500 mt-2">
              বকেয়া থাকা কাস্টমার দেখতে ক্লিক করুন
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center shrink-0">
            <AlertCircle className="w-4.5 h-4.5 text-amber-600" />
          </div>
        </button>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#DC2626]">
              TOTAL OUTSTANDING DUES
            </p>
            <p className="text-3xl font-extrabold text-[#DC2626] mt-2 leading-none">
              {fmtTk(totalOutstandingDue)}
            </p>
            <p className="text-[11px] text-slate-500 mt-2">
              কাস্টমারদের মোট পাওনা বকেয়া
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center shrink-0">
            <DollarSign className="w-4.5 h-4.5 text-[#DC2626]" />
          </div>
        </div>
      </div>

      {/* Search & Due Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, mobile number, or email..."
            className="pl-9 h-9.5 rounded-xl bg-slate-50/70 border-slate-200 text-xs sm:text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setOnlyDues(false)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              !onlyDues
                ? "bg-[#0F172A] text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            All Customers ({totalCustomers})
          </button>

          <button
            type="button"
            onClick={() => setOnlyDues(true)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
              onlyDues
                ? "bg-amber-500 text-white border-amber-500 shadow-sm"
                : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
            }`}
          >
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Only with Dues ({customersWithDue})</span>
          </button>
        </div>
      </div>

      {/* Customer Ledger Cards List */}
      <div className="space-y-2.5">
        {customersQuery.isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10">
            <AutoLabSpinner
              size="md"
              label="গ্রাহকদের তালিকা লোড হচ্ছে..."
            />
          </div>
        ) : displayedRows.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs font-medium text-slate-400">
            কোনো গ্রাহক পাওয়া যায়নি।
          </div>
        ) : (
          displayedRows.map((row) => {
            const hasDue = row.dueAmount > 0;
            const isExpanded = expandedId === row._id;
            const initial = (row.name.trim()[0] || "C").toUpperCase();
            const matchedOrders = isExpanded ? getCustomerOrders(row) : [];
            const isPaying =
              payCustomerMut.isPending || payDealerMut.isPending;

            return (
              <div
                key={row._id}
                className={`rounded-2xl border transition overflow-hidden ${
                  hasDue
                    ? "bg-amber-50/45 border-amber-200/90"
                    : "bg-white border-slate-200/80"
                } shadow-[0_1px_6px_rgba(15,23,42,0.03)]`}
              >
                {/* Card Summary Row */}
                <button
                  type="button"
                  onClick={() =>
                    setExpandedId((prev) =>
                      prev === row._id ? null : row._id
                    )
                  }
                  className="w-full px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left cursor-pointer hover:bg-black/[0.015] transition"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full font-extrabold text-sm flex items-center justify-center shrink-0 ${
                        hasDue
                          ? "bg-amber-200/80 text-amber-900"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {initial}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-extrabold text-slate-900 truncate">
                          {row.name}
                        </span>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        {renderChannelBadges(row.channel)}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 font-medium">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          {row.phone || "N/A"}
                        </span>
                        {row.email ? (
                          <span className="inline-flex items-center gap-1 truncate max-w-[240px]">
                            <Mail className="w-3 h-3 text-slate-400" />
                            {row.email}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 truncate max-w-[240px]">
                            <MapPin className="w-3 h-3 text-slate-400" />
                            {row.address || "Shop Counter / Local Sale"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Side: Orders + Total Due + Chevron */}
                  <div className="flex items-center justify-between sm:justify-end gap-5 sm:gap-7 shrink-0 pl-[54px] sm:pl-0">
                    <div className="text-left sm:text-right">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                        ORDERS
                      </p>
                      <p className="text-sm font-extrabold text-slate-900">
                        {row.totalOrders}
                      </p>
                    </div>

                    <div className="text-left sm:text-right min-w-[92px]">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                        TOTAL DUE
                      </p>
                      {hasDue ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-red-50 border border-red-200/80 text-[#DC2626] text-xs font-extrabold">
                          {fmtTk(row.dueAmount)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[11px] font-bold">
                          ✓ No Due
                        </span>
                      )}
                    </div>

                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                    />
                  </div>
                </button>

                {/* Expanded Ledger & Collection Drawer */}
                {isExpanded && (
                  <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-slate-200/60 bg-white/80 space-y-3.5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">
                          Total Spent
                        </p>
                        <p className="font-extrabold text-slate-900 mt-0.5">
                          {fmtTk(row.totalSpent)}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
                        <p className="text-[10px] font-bold text-emerald-600 uppercase">
                          Total Paid
                        </p>
                        <p className="font-extrabold text-emerald-700 mt-0.5">
                          {fmtTk(Math.max(0, row.totalSpent - row.dueAmount))}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-red-50/60 border border-red-100">
                        <p className="text-[10px] font-bold text-[#DC2626] uppercase">
                          Current Due
                        </p>
                        <p className="font-extrabold text-[#DC2626] mt-0.5">
                          {fmtTk(row.dueAmount)}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">
                          Address / Zone
                        </p>
                        <p className="font-semibold text-slate-700 mt-0.5 truncate">
                          {row.address || "Shop Counter"}
                        </p>
                      </div>
                    </div>

                    {/* Inline Due Collection */}
                    {hasDue && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-amber-50/80 border border-amber-200/80">
                        <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                          <Wallet className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>
                            {row.source === "dealer"
                              ? "ডিলারের সেটেলমেন্ট জমা দিন (Pending রিকোয়েস্ট)"
                              : "বকেয়া আদায় করুন (Collect Due Payment)"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            min={1}
                            max={row.dueAmount}
                            value={payInputs[row._id] ?? String(row.dueAmount)}
                            onChange={(e) =>
                              setPayInputs((prev) => ({
                                ...prev,
                                [row._id]: e.target.value,
                              }))
                            }
                            aria-label="আদায়ের পরিমাণ"
                            className="w-28 h-8.5 rounded-lg bg-white text-xs font-extrabold"
                          />
                          <Button
                            type="button"
                            size="sm"
                            disabled={isPaying}
                            onClick={() => handleCollectDue(row)}
                            className="h-8.5 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                          >
                            {isPaying ? "..." : "আদায় করুন"}
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Matched Orders Ledger */}
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                        Recent Order Ledger ({matchedOrders.length})
                      </p>
                      {matchedOrders.length === 0 ? (
                        <p className="text-xs text-slate-400 italic py-2">
                          এই গ্রাহকের কোনো অর্ডার রেকর্ড এখনো যুক্ত হয়নি।
                        </p>
                      ) : (
                        <div className="rounded-xl border border-slate-200 overflow-hidden">
                          <table className="w-full text-xs">
                            <thead className="bg-slate-50 text-slate-500 font-bold">
                              <tr>
                                <th className="px-3 py-2 text-left">Invoice</th>
                                <th className="px-3 py-2 text-right">Total</th>
                                <th className="px-3 py-2 text-right">Paid</th>
                                <th className="px-3 py-2 text-right">Due</th>
                                <th className="px-3 py-2 text-right">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {matchedOrders.map((o) => (
                                <tr key={o._id}>
                                  <td className="px-3 py-2 font-bold text-[#DC2626]">
                                    {o.orderNumber}
                                  </td>
                                  <td className="px-3 py-2 text-right font-semibold">
                                    {fmtTk(o.totalAmount)}
                                  </td>
                                  <td className="px-3 py-2 text-right text-emerald-700 font-semibold">
                                    {fmtTk(o.paidAmount)}
                                  </td>
                                  <td className="px-3 py-2 text-right text-[#DC2626] font-bold">
                                    {fmtTk(o.dueAmount)}
                                  </td>
                                  <td className="px-3 py-2 text-right">
                                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                                      {o.status}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add Customer Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-[460px] rounded-2xl">
          <form onSubmit={handleAddCustomer} className="space-y-3.5">
            <DialogHeader>
              <DialogTitle className="text-lg font-extrabold text-slate-900">
                নতুন গ্রাহক যুক্ত করুন
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                কাস্টমারের নাম, মোবাইল নম্বর এবং প্রাথমিক বকেয়া (যদি থাকে) লিখুন
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">
                গ্রাহকের নাম *
              </label>
              <Input
                required
                value={newCustomer.name}
                onChange={(e) =>
                  setNewCustomer((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="e.g. Md. Karim"
                className="h-9.5 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  মোবাইল নম্বর *
                </label>
                <Input
                  required
                  value={newCustomer.phone}
                  onChange={(e) =>
                    setNewCustomer((p) => ({ ...p, phone: e.target.value }))
                  }
                  placeholder="017XXXXXXXX"
                  className="h-9.5 rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  কাস্টমার টাইপ
                </label>
                <select
                  value={newCustomer.type}
                  onChange={(e) =>
                    setNewCustomer((p) => ({
                      ...p,
                      type: e.target.value as AdminCustomer["type"],
                    }))
                  }
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
                >
                  <option value="retail">Retail</option>
                  <option value="wholesale">Wholesale</option>
                  <option value="apps">Apps</option>
                  <option value="website">Website</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  ইমেইল (ঐচ্ছিক)
                </label>
                <Input
                  type="email"
                  value={newCustomer.email}
                  onChange={(e) =>
                    setNewCustomer((p) => ({ ...p, email: e.target.value }))
                  }
                  placeholder="mail@example.com"
                  className="h-9.5 rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  প্রাথমিক বকেয়া (৳)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={newCustomer.dueAmount}
                  onChange={(e) =>
                    setNewCustomer((p) => ({ ...p, dueAmount: e.target.value }))
                  }
                  className="h-9.5 rounded-xl font-bold text-[#DC2626]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">
                ঠিকানা / শপ লোকেশন
              </label>
              <Input
                value={newCustomer.address}
                onChange={(e) =>
                  setNewCustomer((p) => ({ ...p, address: e.target.value }))
                }
                placeholder="Shop Counter / Local Sale"
                className="h-9.5 rounded-xl"
              />
            </div>

            <DialogFooter className="flex flex-row justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddOpen(false)}
                className="rounded-xl h-9 text-xs font-bold cursor-pointer"
              >
                বাতিল
              </Button>
              <Button
                type="submit"
                disabled={createCustomerMut.isPending}
                className="bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded-xl h-9 px-5 text-xs font-bold cursor-pointer"
              >
                {createCustomerMut.isPending ? "যুক্ত হচ্ছে..." : "সংরক্ষণ করুন"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
