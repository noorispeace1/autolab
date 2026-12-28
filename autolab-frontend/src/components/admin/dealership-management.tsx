"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  Building2,
  Check,
  FileText,
  KeyRound,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Receipt,
  Search,
  Shield,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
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
  DealerSettlementRecord,
  DealerTier,
  DealerTierSetting,
  ManagedDealerRecord,
} from "@/types/admin";

type DealershipTab = "dealers" | "settlements" | "sales-officers";

interface DealershipManagementProps {
  initialTab?: DealershipTab;
  openSettingsOnMount?: boolean;
}

const fmtTk = (v: number) =>
  `৳${Number(v || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 0,
  })}`;

export function DealershipManagement({
  initialTab = "dealers",
  openSettingsOnMount = false,
}: DealershipManagementProps) {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<DealershipTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState("");
  const [tierFilter, setTierFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [zoneFilter, setZoneFilter] = useState("ALL");

  const [settlementSearch, setSettlementSearch] = useState("");
  const [settlementStatusFilter, setSettlementStatusFilter] = useState("ALL");

  // Modals
  const [dealerModalOpen, setDealerModalOpen] = useState(false);
  const [editingDealer, setEditingDealer] =
    useState<ManagedDealerRecord | null>(null);
  const [soTransferOpen, setSoTransferOpen] = useState(false);
  const [settlementModalOpen, setSettlementModalOpen] = useState(false);
  const [tierSettingsOpen, setTierSettingsOpen] = useState(openSettingsOnMount);
  const [ledgerDealer, setLedgerDealer] =
    useState<ManagedDealerRecord | null>(null);

  // Forms
  const [dealerForm, setDealerForm] = useState({
    shopName: "",
    name: "",
    phone: "",
    email: "",
    district: "Dhaka",
    zone: "DHAKA_SOUTH",
    salesOfficerId: "so-dipu",
    tier: "PLATINUM" as DealerTier,
    creditLimit: "500000",
    commissionPercent: "5",
  });

  const [transferForm, setTransferForm] = useState({
    dealerId: "",
    toSalesOfficerId: "so-dipu",
  });

  const [settlementForm, setSettlementForm] = useState({
    dealerId: "",
    submittedBy: "",
    amount: "",
    paymentMethod: "BANK" as DealerSettlementRecord["paymentMethod"],
    referenceNo: "",
    note: "",
  });

  const [tierDraft, setTierDraft] = useState<DealerTierSetting[]>([]);

  // TanStack Query fetch
  const overviewQuery = useQuery({
    queryKey: [
      "admin",
      "dealership",
      searchQuery,
      tierFilter,
      statusFilter,
      zoneFilter,
    ],
    queryFn: () =>
      adminApi.getDealershipOverview({
        q: searchQuery,
        tier: tierFilter,
        status: statusFilter,
        zone: zoneFilter,
      }),
  });

  const data = overviewQuery.data;
  const summary = data?.summary ?? {
    totalDealers: 0,
    totalDue: 0,
    totalWholesale: 0,
    pendingSettlements: 0,
  };
  const dealers = data?.dealers ?? [];
  const allDealers = data?.allDealers ?? [];
  const salesOfficers = data?.salesOfficers ?? [];
  const zones = data?.zones ?? ["DHAKA_SOUTH", "DHAKA_NORTH", "JASHORE"];

  const filteredSettlements = useMemo(() => {
    const list = data?.settlements ?? [];
    return list.filter((s) => {
      if (settlementStatusFilter !== "ALL" && s.status !== settlementStatusFilter)
        return false;
      if (settlementSearch.trim()) {
        const q = settlementSearch.trim().toLowerCase();
        return (
          s.dealerName.toLowerCase().includes(q) ||
          s.referenceNo.toLowerCase().includes(q) ||
          s.submittedBy.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data?.settlements, settlementSearch, settlementStatusFilter]);

  const invalidateDealership = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "dealership"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
  };

  // Mutations
  const saveDealerMut = useMutation({
    mutationFn: async () => {
      const payload = {
        shopName: dealerForm.shopName,
        name: dealerForm.name,
        phone: dealerForm.phone,
        email: dealerForm.email,
        district: dealerForm.district,
        zone: dealerForm.zone,
        salesOfficerId: dealerForm.salesOfficerId,
        tier: dealerForm.tier,
        creditLimit: Number(dealerForm.creditLimit || 500000),
        commissionPercent: Number(dealerForm.commissionPercent || 5),
      };
      if (editingDealer) {
        return adminApi.updateManagedDealer(editingDealer._id, payload);
      }
      return adminApi.createManagedDealer(payload);
    },
    onSuccess: () => {
      invalidateDealership();
      setDealerModalOpen(false);
      setEditingDealer(null);
      toast.success(
        editingDealer ? "ডিলার তথ্য আপডেট হয়েছে!" : "নতুন ডিলার তৈরি হয়েছে!"
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteDealerMut = useMutation({
    mutationFn: adminApi.deleteManagedDealer,
    onSuccess: () => {
      invalidateDealership();
      toast.success("ডিলার তালিকা থেকে মুছে ফেলা হয়েছে");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const transferSoMut = useMutation({
    mutationFn: adminApi.transferSalesOfficer,
    onSuccess: () => {
      invalidateDealership();
      setSoTransferOpen(false);
      toast.success("সেলস অফিসার (SO) সফলভাবে ট্রান্সফার হয়েছে!");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createSettlementMut = useMutation({
    mutationFn: adminApi.createSettlement,
    onSuccess: () => {
      invalidateDealership();
      setSettlementModalOpen(false);
      setSettlementForm({
        dealerId: "",
        submittedBy: "",
        amount: "",
        paymentMethod: "BANK",
        referenceNo: "",
        note: "",
      });
      toast.success("সেটেলমেন্ট রিকোয়েস্ট জমা দেওয়া হয়েছে!");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const settlementStatusMut = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: DealerSettlementRecord["status"];
    }) => adminApi.updateSettlementStatus(id, status),
    onSuccess: (_res, vars) => {
      invalidateDealership();
      toast.success(
        vars.status === "APPROVED"
          ? "সেটেলমেন্ট অনুমোদিত হয়েছে!"
          : "সেটেলমেন্ট বাতিল করা হয়েছে"
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const saveTierSettingsMut = useMutation({
    mutationFn: adminApi.updateTierSettings,
    onSuccess: () => {
      invalidateDealership();
      setTierSettingsOpen(false);
      toast.success("টায়ার ও কমিশন সেটিংস সংরক্ষণ করা হয়েছে!");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const openCreateDealer = () => {
    setEditingDealer(null);
    setDealerForm({
      shopName: "",
      name: "",
      phone: "",
      email: "",
      district: "Dhaka",
      zone: "DHAKA_SOUTH",
      salesOfficerId: salesOfficers[0]?._id || "so-dipu",
      tier: "PLATINUM",
      creditLimit: "500000",
      commissionPercent: "5",
    });
    setDealerModalOpen(true);
  };

  const openEditDealer = (d: ManagedDealerRecord) => {
    setEditingDealer(d);
    setDealerForm({
      shopName: d.shopName,
      name: d.name,
      phone: d.phone,
      email: d.email,
      district: d.district,
      zone: d.zone,
      salesOfficerId: d.salesOfficerId || salesOfficers[0]?._id || "so-dipu",
      tier: d.tier,
      creditLimit: String(d.creditLimit),
      commissionPercent: String(d.commissionPercent),
    });
    setDealerModalOpen(true);
  };

  const openSoTransfer = (dealer?: ManagedDealerRecord) => {
    setTransferForm({
      dealerId: dealer?._id || allDealers[0]?._id || "",
      toSalesOfficerId:
        dealer?.salesOfficerId || salesOfficers[0]?._id || "so-dipu",
    });
    setSoTransferOpen(true);
  };

  const openSettlementModal = (dealer?: ManagedDealerRecord) => {
    setSettlementForm({
      dealerId: dealer?._id || allDealers[0]?._id || "",
      submittedBy: dealer?.name || "",
      amount: "",
      paymentMethod: "BANK",
      referenceNo: "",
      note: "",
    });
    setSettlementModalOpen(true);
  };

  const openTierSettings = () => {
    setTierDraft(data?.tierSettings ?? []);
    setTierSettingsOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* Header Row matching Screenshot */}
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-100 text-[#DC2626] flex items-center justify-center shrink-0 mt-0.5">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl lg:text-[28px] font-extrabold text-slate-900 tracking-tight leading-tight">
              ডিলারশিপ ব্যবস্থাপনা (Dealership Management)
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              ডিলার তালিকা, সেলস অফিসার অ্যাসাইনমেন্ট/ট্রান্সফার, কমিশন ও ওয়ালেট
              সেটেলমেন্ট অনুমোদন
            </p>
          </div>
        </div>

        {/* Action Buttons matching Screenshot */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 xl:max-w-[500px] xl:justify-end">
          <button
            type="button"
            onClick={() => openSoTransfer()}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-bold transition cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>SO ট্রান্সফার করুন</span>
          </button>

          <button
            type="button"
            onClick={() => openSettlementModal()}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-bold transition cursor-pointer"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>সেটেলমেন্ট জমা দিন</span>
          </button>

          <button
            type="button"
            onClick={openTierSettings}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer shadow-2xs"
          >
            <Shield className="w-3.5 h-3.5 text-red-500" />
            <span>টায়ার ও কমিশন সেটিংস</span>
          </button>

          <button
            type="button"
            onClick={openCreateDealer}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold shadow-sm transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>নতুন ডিলার তৈরি করুন</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards matching Screenshots */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-500">
              মোট ডিলার
            </p>
            <p className="text-xl sm:text-2xl font-extrabold text-slate-900">
              {summary.totalDealers} জন
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-500">
              মোট বকেয়া (CURRENT DUE)
            </p>
            <p className="text-xl sm:text-2xl font-extrabold text-amber-600">
              {fmtTk(summary.totalDue)}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-500">
              মোট পাইকারি বিক্রি
            </p>
            <p className="text-xl sm:text-2xl font-extrabold text-emerald-600">
              {fmtTk(summary.totalWholesale)}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-500">
              অপেক্ষমাণ সেটেলমেন্ট
            </p>
            <p className="text-xl sm:text-2xl font-extrabold text-indigo-700">
              {summary.pendingSettlements} টি রিকোয়েস্ট
            </p>
          </div>
        </div>
      </div>

      {/* 3 Segmented Pill Tabs matching Screenshots */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("dealers")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
            activeTab === "dealers"
              ? "bg-[#0F172A] text-white border-[#0F172A] shadow-sm"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>ডিলার তালিকা (Dealers List)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("settlements")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
            activeTab === "settlements"
              ? "bg-[#0F172A] text-white border-[#0F172A] shadow-sm"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Wallet className="w-4 h-4" />
          <span>সেটেলমেন্ট ও ওয়ালেট ক্লিয়ারেন্স</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("sales-officers")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
            activeTab === "sales-officers"
              ? "bg-[#0F172A] text-white border-[#0F172A] shadow-sm"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <UserPlus className="w-4 h-4" />
          <span>সেলস অফিসার তালিকা ও ট্রান্সফার</span>
        </button>
      </div>

      {/* TAB 1: Dealers List */}
      {activeTab === "dealers" ? (
        <div className="space-y-3.5">
          {/* Filter Bar */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-3 flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5 shadow-2xs">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ডিলার/শোরুমের নাম, মোবাইল, জেলা দিয়ে খুঁজুন..."
                className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-red-400"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
              >
                <option value="ALL">সকল টায়ার (All Tiers)</option>
                <option value="PLATINUM">PLATINUM</option>
                <option value="GOLD">GOLD</option>
                <option value="SILVER">SILVER</option>
                <option value="BRONZE">BRONZE</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
              >
                <option value="ALL">সকল স্ট্যাটাস</option>
                <option value="ACTIVE">সক্রিয়</option>
                <option value="INACTIVE">নিষ্ক্রিয়</option>
              </select>

              <select
                value={zoneFilter}
                onChange={(e) => setZoneFilter(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
              >
                <option value="ALL">সকল জোন (All Zones)</option>
                {zones.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Dealers Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[920px]">
                <thead className="bg-slate-50/80 border-b border-slate-100 text-[12px] font-bold text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">ডিলার / শোরুম</th>
                    <th className="px-4 py-3.5">যোগাযোগ ও জোন</th>
                    <th className="px-4 py-3.5">দায়িত্বরত সেলস অফিসার (SO)</th>
                    <th className="px-4 py-3.5">টায়ার ও কমিশন</th>
                    <th className="px-4 py-3.5">ক্রেডিট লিমিট</th>
                    <th className="px-4 py-3.5">বর্তমান বাকি (Due)</th>
                    <th className="px-4 py-3.5">স্ট্যাটাস</th>
                    <th className="px-4 py-3.5 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {dealers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-10 text-center text-slate-400"
                      >
                        কোনো ডিলার পাওয়া যায়নি।
                      </td>
                    </tr>
                  ) : (
                    dealers.map((d) => (
                      <tr key={d._id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className="w-9 h-9 rounded-full bg-[#DC2626] text-white font-bold text-sm flex items-center justify-center shrink-0">
                              {d.shopName.charAt(0).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 text-sm truncate">
                                {d.shopName}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                স্বত্বাধিকারী: {d.name}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 space-y-1">
                          <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                            <Phone className="w-3 h-3 text-slate-400" />
                            {d.phone}
                          </p>
                          {d.email ? (
                            <p className="flex items-center gap-1.5 text-slate-500">
                              <Mail className="w-3 h-3 text-slate-400" />
                              {d.email}
                            </p>
                          ) : null}
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100 text-[10px] font-bold">
                            <MapPin className="w-2.5 h-2.5" />
                            Zone: {d.zone}
                          </span>
                        </td>

                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => openSoTransfer(d)}
                            className="w-full max-w-[175px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200/80 hover:border-indigo-200 transition cursor-pointer text-left"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate">
                                {d.salesOfficerName}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                {d.salesOfficerPhone}
                              </p>
                            </div>
                            <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          </button>
                        </td>

                        <td className="px-4 py-3.5 space-y-1.5">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-extrabold">
                            <Shield className="w-3 h-3" />
                            {d.tier}
                          </span>
                          <div>
                            <span className="inline-block px-2 py-0.5 rounded-md bg-red-50 text-red-600 text-[10px] font-bold">
                              কমিশন: {d.commissionPercent}%
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 font-extrabold text-slate-900 text-sm">
                          {fmtTk(d.creditLimit)}
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-full font-extrabold text-xs ${
                              d.dueBalance > 0
                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            {fmtTk(d.dueBalance)}
                          </span>
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              d.status === "ACTIVE"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-red-50 text-red-600"
                            }`}
                          >
                            {d.status === "ACTIVE" ? "সক্রিয়" : "নিষ্ক্রিয়"}
                          </span>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1.5 text-slate-500">
                            <button
                              type="button"
                              onClick={() => setLedgerDealer(d)}
                              title="Dealer Ledger"
                              className="p-1.5 rounded-lg hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                            >
                              <FileText className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openSettlementModal(d)}
                              title="Add Settlement"
                              className="p-1.5 rounded-lg hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
                            >
                              <Receipt className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                toast.success(
                                  `Password reset link prepared for ${d.phone}`
                                )
                              }
                              title="Reset Dealer Password"
                              className="p-1.5 rounded-lg hover:bg-amber-50 hover:text-amber-700 cursor-pointer"
                            >
                              <KeyRound className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditDealer(d)}
                              title="Edit Dealer"
                              className="p-1.5 rounded-lg hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteDealerMut.mutate(d._id)}
                              title="Delete Dealer"
                              className="p-1.5 rounded-lg hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 2: Settlements & Wallet Clearance */}
      {activeTab === "settlements" ? (
        <div className="space-y-3.5">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shadow-2xs">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={settlementSearch}
                onChange={(e) => setSettlementSearch(e.target.value)}
                placeholder="ডিলারের নাম, রেফারেন্স বা জমা প্রদানকারী দিয়ে খুঁজুন..."
                className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <select
              value={settlementStatusFilter}
              onChange={(e) => setSettlementStatusFilter(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
            >
              <option value="ALL">সকল স্ট্যাটাস (All)</option>
              <option value="PENDING">PENDING</option>
              <option value="APPROVED">APPROVED</option>
              <option value="REJECTED">REJECTED</option>
            </select>

            <button
              type="button"
              onClick={() => openSettlementModal()}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন সেটেলমেন্ট জমা</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[780px]">
                <thead className="bg-slate-50/80 border-b border-slate-100 text-[12px] font-bold text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">তারিখ ও রেফারেন্স</th>
                    <th className="px-4 py-3.5">ডিলার ও জমা প্রদানকারী</th>
                    <th className="px-4 py-3.5">জমার পরিমাণ (৳)</th>
                    <th className="px-4 py-3.5">পেমেন্ট মেথড</th>
                    <th className="px-4 py-3.5">স্ট্যাটাস</th>
                    <th className="px-4 py-3.5">অনুমোদনকারী / বিবরণ</th>
                    <th className="px-4 py-3.5 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredSettlements.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-14 text-center text-sm text-slate-400"
                      >
                        কোনো সেটেলমেন্ট রেকর্ড পাওয়া যায়নি।
                      </td>
                    </tr>
                  ) : (
                    filteredSettlements.map((s) => (
                      <tr key={s._id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3.5">
                          <p className="font-mono font-bold text-slate-900">
                            {s.referenceNo}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {new Date(s.createdAt).toLocaleDateString("en-BD")}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-bold text-slate-900">
                            {s.dealerName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            জমা: {s.submittedBy}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 font-extrabold text-emerald-700 text-sm">
                          {fmtTk(s.amount)}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[10px]">
                            {s.paymentMethod}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              s.status === "APPROVED"
                                ? "bg-emerald-50 text-emerald-700"
                                : s.status === "REJECTED"
                                  ? "bg-red-50 text-red-600"
                                  : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          {s.approvedBy || s.note}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {s.status === "PENDING" ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  settlementStatusMut.mutate({
                                    id: s._id,
                                    status: "APPROVED",
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                              >
                                <Check className="w-3 h-3" /> অনুমোদন
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  settlementStatusMut.mutate({
                                    id: s._id,
                                    status: "REJECTED",
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 font-bold cursor-pointer"
                              >
                                <X className="w-3 h-3" /> বাতিল
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              সম্পন্ন
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 3: Sales Officers List & Transfer */}
      {activeTab === "sales-officers" ? (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-indigo-600" />
                <span>সেলস অফিসার (SO) অ্যাসাইনমেন্ট ও ট্রান্সফার ব্যবস্থাপনা</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                প্রত্যেক সেলস অফিসার কোন কোন ডিলারের সাথে যুক্ত আছেন তা দেখুন এবং
                প্রয়োজনে এক ডিলার থেকে অন্য ডিলারে তাৎক্ষণিক ট্রান্সফার করুন
              </p>
            </div>
            <button
              type="button"
              onClick={() => openSoTransfer()}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>নতুন SO ট্রান্সফার করুন</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {salesOfficers.map((so) => (
              <div
                key={so._id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex flex-col gap-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-700 font-extrabold text-sm flex items-center justify-center shrink-0">
                      {so.name.charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <p className="font-bold text-slate-900 text-sm">
                        {so.name}
                      </p>
                      <p className="text-[11px] text-slate-500">{so.role}</p>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      so.assignedDealers.length > 0
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {so.assignedDealers.length > 0 ? "অ্যাসাইনকৃত" : "ফ্রি"}
                  </span>
                </div>

                <p className="text-xs text-slate-600 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  {so.phone}
                </p>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-500">
                    বর্তমান ডিলার অ্যাসাইনমেন্ট:
                  </p>
                  {so.assignedDealers.length === 0 ? (
                    <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-400">
                      কোনো ডিলার অ্যাসাইন করা নেই
                    </div>
                  ) : (
                    so.assignedDealers.map((d) => (
                      <div
                        key={d._id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70"
                      >
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {d.shopName}
                        </span>
                        <button
                          type="button"
                          onClick={() => openSoTransfer(d)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline shrink-0 cursor-pointer"
                        >
                          <ArrowLeftRight className="w-3 h-3" /> ট্রান্সফার
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => openSoTransfer(so.assignedDealers[0])}
                  className="mt-auto w-full h-9 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/70 text-indigo-700 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>অন্য ডিলারে ট্রান্সফার করুন</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* MODAL: Create / Edit Dealer */}
      <Dialog open={dealerModalOpen} onOpenChange={setDealerModalOpen}>
        <DialogContent className="sm:max-w-lg bg-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-bold text-slate-900">
              {editingDealer ? "ডিলার তথ্য এডিট করুন" : "নতুন ডিলার তৈরি করুন"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              ডিলার শোরুমের বিবরণ, টায়ার, কমিশন ও ক্রেডিট লিমিট সেট করুন।
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveDealerMut.mutate();
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1"
          >
            <Input
              required
              placeholder="শোরুমের নাম *"
              value={dealerForm.shopName}
              onChange={(e) =>
                setDealerForm((f) => ({ ...f, shopName: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              required
              placeholder="স্বত্বাধিকারীর নাম *"
              value={dealerForm.name}
              onChange={(e) =>
                setDealerForm((f) => ({ ...f, name: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              required
              placeholder="মোবাইল নম্বর *"
              value={dealerForm.phone}
              onChange={(e) =>
                setDealerForm((f) => ({ ...f, phone: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              type="email"
              placeholder="ইমেইল"
              value={dealerForm.email}
              onChange={(e) =>
                setDealerForm((f) => ({ ...f, email: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <select
              value={dealerForm.zone}
              onChange={(e) =>
                setDealerForm((f) => ({ ...f, zone: e.target.value }))
              }
              className="h-10 px-3 rounded-xl border border-input bg-white text-sm"
            >
              {zones.map((z) => (
                <option key={z} value={z}>
                  Zone: {z}
                </option>
              ))}
            </select>
            <select
              value={dealerForm.salesOfficerId}
              onChange={(e) =>
                setDealerForm((f) => ({ ...f, salesOfficerId: e.target.value }))
              }
              className="h-10 px-3 rounded-xl border border-input bg-white text-sm"
            >
              {salesOfficers.map((so) => (
                <option key={so._id} value={so._id}>
                  SO: {so.name}
                </option>
              ))}
            </select>
            <select
              value={dealerForm.tier}
              onChange={(e) =>
                setDealerForm((f) => ({
                  ...f,
                  tier: e.target.value as DealerTier,
                }))
              }
              className="h-10 px-3 rounded-xl border border-input bg-white text-sm"
            >
              <option value="PLATINUM">PLATINUM</option>
              <option value="GOLD">GOLD</option>
              <option value="SILVER">SILVER</option>
              <option value="BRONZE">BRONZE</option>
            </select>
            <Input
              type="number"
              placeholder="কমিশন (%)"
              value={dealerForm.commissionPercent}
              onChange={(e) =>
                setDealerForm((f) => ({
                  ...f,
                  commissionPercent: e.target.value,
                }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              type="number"
              placeholder="ক্রেডিট লিমিট (৳)"
              value={dealerForm.creditLimit}
              onChange={(e) =>
                setDealerForm((f) => ({ ...f, creditLimit: e.target.value }))
              }
              className="h-10 rounded-xl sm:col-span-2"
            />
            <DialogFooter className="sm:col-span-2 pt-2">
              <Button
                type="submit"
                disabled={saveDealerMut.isPending}
                className="w-full h-10 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white font-bold cursor-pointer"
              >
                {editingDealer ? "আপডেট করুন" : "ডিলার তৈরি করুন"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: SO Transfer */}
      <Dialog open={soTransferOpen} onOpenChange={setSoTransferOpen}>
        <DialogContent className="sm:max-w-md bg-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-bold text-slate-900">
              সেলস অফিসার (SO) ট্রান্সফার করুন
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              যেকোনো ডিলারের দায়িত্বপ্রাপ্ত সেলস অফিসার পরিবর্তন করুন।
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              transferSoMut.mutate(transferForm);
            }}
            className="space-y-3 pt-1"
          >
            <div>
              <label className="text-xs font-bold text-slate-700 mb-1 block">
                ডিলার নির্বাচন করুন
              </label>
              <select
                value={transferForm.dealerId}
                onChange={(e) =>
                  setTransferForm((f) => ({ ...f, dealerId: e.target.value }))
                }
                className="w-full h-10 px-3 rounded-xl border border-input bg-white text-sm"
              >
                {allDealers.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.shopName} (বর্তমান SO: {d.salesOfficerName})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 mb-1 block">
                নতুন সেলস অফিসার (SO)
              </label>
              <select
                value={transferForm.toSalesOfficerId}
                onChange={(e) =>
                  setTransferForm((f) => ({
                    ...f,
                    toSalesOfficerId: e.target.value,
                  }))
                }
                className="w-full h-10 px-3 rounded-xl border border-input bg-white text-sm"
              >
                {salesOfficers.map((so) => (
                  <option key={so._id} value={so._id}>
                    {so.name} ({so.phone})
                  </option>
                ))}
              </select>
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="submit"
                disabled={transferSoMut.isPending}
                className="w-full h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
              >
                ট্রান্সফার সম্পন্ন করুন
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: Submit Settlement */}
      <Dialog open={settlementModalOpen} onOpenChange={setSettlementModalOpen}>
        <DialogContent className="sm:max-w-md bg-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-bold text-slate-900">
              নতুন সেটেলমেন্ট জমা দিন
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              অনুমোদন করার পর স্বয়ংক্রিয়ভাবে ডিলারের বকেয়া সমন্বয় হবে।
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createSettlementMut.mutate({
                dealerId: settlementForm.dealerId,
                submittedBy: settlementForm.submittedBy,
                amount: Number(settlementForm.amount || 0),
                paymentMethod: settlementForm.paymentMethod,
                referenceNo: settlementForm.referenceNo,
                note: settlementForm.note,
              });
            }}
            className="space-y-3 pt-1"
          >
            <select
              value={settlementForm.dealerId}
              onChange={(e) =>
                setSettlementForm((f) => ({ ...f, dealerId: e.target.value }))
              }
              className="w-full h-10 px-3 rounded-xl border border-input bg-white text-sm"
            >
              {allDealers.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.shopName} (বাকি: {fmtTk(d.dueBalance)})
                </option>
              ))}
            </select>
            <Input
              required
              type="number"
              min={1}
              placeholder="জমার পরিমাণ (৳) *"
              value={settlementForm.amount}
              onChange={(e) =>
                setSettlementForm((f) => ({ ...f, amount: e.target.value }))
              }
              className="h-10 rounded-xl"
            />
            <select
              value={settlementForm.paymentMethod}
              onChange={(e) =>
                setSettlementForm((f) => ({
                  ...f,
                  paymentMethod: e.target
                    .value as DealerSettlementRecord["paymentMethod"],
                }))
              }
              className="w-full h-10 px-3 rounded-xl border border-input bg-white text-sm"
            >
              <option value="BANK">BANK</option>
              <option value="CASH">CASH</option>
              <option value="BKASH">BKASH</option>
              <option value="NAGAD">NAGAD</option>
            </select>
            <Input
              placeholder="রেফারেন্স নম্বর (ঐচ্ছিক)"
              value={settlementForm.referenceNo}
              onChange={(e) =>
                setSettlementForm((f) => ({
                  ...f,
                  referenceNo: e.target.value,
                }))
              }
              className="h-10 rounded-xl"
            />
            <Input
              placeholder="জমা প্রদানকারী / বিবরণ"
              value={settlementForm.submittedBy}
              onChange={(e) =>
                setSettlementForm((f) => ({
                  ...f,
                  submittedBy: e.target.value,
                }))
              }
              className="h-10 rounded-xl"
            />
            <DialogFooter className="pt-2">
              <Button
                type="submit"
                disabled={createSettlementMut.isPending}
                className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
              >
                সেটেলমেন্ট জমা দিন
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: Tier & Commission Settings */}
      <Dialog open={tierSettingsOpen} onOpenChange={setTierSettingsOpen}>
        <DialogContent className="sm:max-w-lg bg-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-bold text-slate-900">
              টায়ার ও কমিশন সেটিংস
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              প্রতিটি ডিলার টায়ারের জন্য ডিফল্ট কমিশন ও ক্রেডিট লিমিট আপডেট করুন।
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 pt-1">
            {tierDraft.map((item, idx) => (
              <div
                key={item.tier}
                className="grid grid-cols-3 gap-2 items-center p-2.5 rounded-xl bg-slate-50 border border-slate-200/80"
              >
                <span className="font-extrabold text-xs text-purple-700">
                  {item.tier}
                </span>
                <Input
                  type="number"
                  value={item.commissionPercent}
                  onChange={(e) => {
                    const next = [...tierDraft];
                    next[idx] = {
                      ...item,
                      commissionPercent: Number(e.target.value),
                    };
                    setTierDraft(next);
                  }}
                  aria-label={`${item.tier} commission`}
                  className="h-9 rounded-lg text-xs"
                />
                <Input
                  type="number"
                  value={item.defaultCreditLimit}
                  onChange={(e) => {
                    const next = [...tierDraft];
                    next[idx] = {
                      ...item,
                      defaultCreditLimit: Number(e.target.value),
                    };
                    setTierDraft(next);
                  }}
                  aria-label={`${item.tier} credit limit`}
                  className="h-9 rounded-lg text-xs"
                />
              </div>
            ))}
          </div>
          <DialogFooter className="pt-2">
            <Button
              onClick={() => saveTierSettingsMut.mutate(tierDraft)}
              disabled={saveTierSettingsMut.isPending}
              className="w-full h-10 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white font-bold cursor-pointer"
            >
              সেটিংস সংরক্ষণ করুন
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: Dealer Ledger Snapshot */}
      <Dialog
        open={Boolean(ledgerDealer)}
        onOpenChange={(open) => !open && setLedgerDealer(null)}
      >
        <DialogContent className="sm:max-w-md bg-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-bold text-slate-900">
              {ledgerDealer?.shopName} — লেজার
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              স্বত্বাধিকারী: {ledgerDealer?.name} • {ledgerDealer?.phone}
            </DialogDescription>
          </DialogHeader>
          {ledgerDealer ? (
            <div className="space-y-2.5 text-sm pt-1">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">ক্রেডিট লিমিট</span>
                <span className="font-bold">{fmtTk(ledgerDealer.creditLimit)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">মোট পাইকারি বিক্রি</span>
                <span className="font-bold text-emerald-600">
                  {fmtTk(ledgerDealer.totalWholesale)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">বর্তমান বাকি (Due)</span>
                <span className="font-bold text-amber-600">
                  {fmtTk(ledgerDealer.dueBalance)}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500">দায়িত্বরত SO</span>
                <span className="font-bold text-indigo-700">
                  {ledgerDealer.salesOfficerName}
                </span>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
