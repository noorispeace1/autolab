"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  CheckCircle2,
  Clock,
  Eye,
  Mail,
  MapPin,
  Phone,
  Search,
  ShieldAlert,
  Trash2,
  TrendingUp,
  Users,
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
import { AutoLabSpinner } from "@/components/ui/spinner";
import { adminApi } from "@/lib/admin-api";
import type { InvestorApplicationRecord, InvestorStatus } from "@/types/admin";

const fmtTk = (v: number) =>
  `৳${Number(v || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 0,
  })}`;

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const STATUS_BADGE: Record<InvestorStatus, { label: string; cls: string }> = {
  PENDING: {
    label: "পেন্ডিং",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
  },
  APPROVED: {
    label: "অনুমোদিত",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  BANNED: {
    label: "ব্যানড",
    cls: "bg-red-50 text-red-700 border-red-200",
  },
  REJECTED: {
    label: "রিজেক্টেড",
    cls: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

export function InvestorsManagementView() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selected, setSelected] = useState<InvestorApplicationRecord | null>(
    null
  );
  const [adminNote, setAdminNote] = useState("");

  const investorsQuery = useQuery({
    queryKey: ["admin-investors", { status: statusFilter, q: search }],
    queryFn: () =>
      adminApi.getInvestors({
        status: statusFilter,
        q: search.trim() || undefined,
      }),
  });

  const applications = investorsQuery.data?.applications ?? [];
  const summary = investorsQuery.data?.summary ?? {
    total: 0,
    pending: 0,
    approved: 0,
    banned: 0,
    rejected: 0,
    totalCommitted: 0,
  };

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["admin-investors"] });
  };

  const statusMut = useMutation({
    mutationFn: ({
      id,
      status,
      note,
    }: {
      id: string;
      status: InvestorStatus;
      note?: string;
    }) => adminApi.updateInvestorStatus(id, status, note),
    onSuccess: (updated) => {
      toast.success(
        `${updated.referenceNo} স্ট্যাটাস → ${STATUS_BADGE[updated.status].label}`
      );
      setSelected(updated);
      invalidate();
    },
    onError: (err) => {
      toast.error((err as Error).message || "স্ট্যাটাস আপডেট ব্যর্থ হয়েছে");
    },
  });

  const deleteMut = useMutation({
    mutationFn: adminApi.deleteInvestor,
    onSuccess: () => {
      toast.success("ইনভেস্টর আবেদন মুছে ফেলা হয়েছে");
      setSelected(null);
      invalidate();
    },
    onError: (err) => {
      toast.error((err as Error).message || "ডিলিট ব্যর্থ হয়েছে");
    },
  });

  const handleDelete = (app: InvestorApplicationRecord) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`আবেদন ${app.referenceNo} (${app.fullName}) মুছে ফেলতে চান?`)
    ) {
      return;
    }
    deleteMut.mutate(app._id);
  };

  const openView = (app: InvestorApplicationRecord) => {
    setSelected(app);
    setAdminNote(app.adminNote || "");
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5 text-[#DC2626]" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
              Investor Applications (ইনভেস্টর ব্যবস্থাপনা)
            </h1>
            <p className="text-xs text-slate-500">
              শুধুমাত্র অ্যাডমিন আবেদনকারীদের তথ্য দেখতে, অনুমোদন, ব্যান বা ডিলিট করতে পারবেন
            </p>
          </div>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-500">মোট আবেদন</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {summary.total}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600">
            <Users className="w-4.5 h-4.5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-amber-600">পেন্ডিং</p>
            <p className="text-2xl font-extrabold text-amber-600 mt-1">
              {summary.pending}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
            <Clock className="w-4.5 h-4.5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-emerald-600">
              অনুমোদিত ({summary.approved})
            </p>
            <p className="text-xl font-extrabold text-emerald-700 mt-1">
              {fmtTk(summary.totalCommitted)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
            <CheckCircle2 className="w-4.5 h-4.5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-[#DC2626]">
              ব্যানড / রিজেক্টেড
            </p>
            <p className="text-2xl font-extrabold text-[#DC2626] mt-1">
              {summary.banned + summary.rejected}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center text-[#DC2626]">
            <ShieldAlert className="w-4.5 h-4.5" />
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="আবেদনকারীর নাম, ফোন, ইমেইল বা রেফারেন্স দিয়ে খুঁজুন..."
            className="pl-9 h-9.5 rounded-xl bg-slate-50/70 border-slate-200 text-xs sm:text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter investor status"
          className="h-9.5 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <option value="ALL">সকল স্ট্যাটাস</option>
          <option value="PENDING">পেন্ডিং (Pending)</option>
          <option value="APPROVED">অনুমোদিত (Approved)</option>
          <option value="BANNED">ব্যানড (Banned)</option>
          <option value="REJECTED">রিজেক্টেড (Rejected)</option>
        </select>
      </div>

      {/* Error Alert if Admin JWT missing */}
      {investorsQuery.isError ? (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-5 text-xs sm:text-sm text-red-800">
          <p className="font-bold">অ্যাডমিন অনুমোদন প্রয়োজন</p>
          <p className="mt-0.5">
            {(investorsQuery.error as Error).message ||
              "ইনভেস্টর তালিকা দেখতে Super Admin হিসেবে আবার সাইন ইন করুন।"}
          </p>
        </div>
      ) : (
        /* List Table */
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[780px]">
              <thead className="bg-slate-50 border-b border-slate-200/70 text-[11px] font-bold text-slate-500">
                <tr>
                  <th className="px-4 py-3">রেফ / তারিখ</th>
                  <th className="px-4 py-3">আবেদনকারী</th>
                  <th className="px-4 py-3">যোগাযোগ ও শহর</th>
                  <th className="px-4 py-3">বিনিয়োগ ও প্ল্যান</th>
                  <th className="px-4 py-3">স্ট্যাটাস</th>
                  <th className="px-4 py-3 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {investorsQuery.isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center">
                      <AutoLabSpinner
                        size="sm"
                        label="ইনভেস্টর আবেদন লোড হচ্ছে..."
                      />
                    </td>
                  </tr>
                ) : applications.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-14 text-center text-slate-400"
                    >
                      এখনো কোনো ইনভেস্টর আবেদন পাওয়া যায়নি।
                    </td>
                  </tr>
                ) : (
                  applications.map((app) => {
                    const badge = STATUS_BADGE[app.status];
                    return (
                      <tr key={app._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="font-extrabold text-[#DC2626]">
                            {app.referenceNo}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {fmtDate(app.createdAt)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-bold text-slate-900">
                            {app.fullName}
                          </p>
                          {app.organization && (
                            <p className="text-[11px] text-slate-500">
                              {app.organization}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-slate-700 font-medium">
                            {app.phone}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {app.email} • {app.city}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="font-extrabold text-slate-900">
                            {fmtTk(app.investmentAmount)}
                          </p>
                          <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
                            {app.plan}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openView(app)}
                              title="সম্পূর্ণ বিস্তারিত দেখুন"
                              className="w-8 h-8 rounded-lg hover:bg-blue-50 text-blue-600 flex items-center justify-center cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                statusMut.mutate({
                                  id: app._id,
                                  status: "APPROVED",
                                })
                              }
                              title="Approve করুন"
                              className="w-8 h-8 rounded-lg hover:bg-emerald-50 text-emerald-600 flex items-center justify-center cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                statusMut.mutate({
                                  id: app._id,
                                  status: "BANNED",
                                })
                              }
                              title="Ban করুন"
                              className="w-8 h-8 rounded-lg hover:bg-amber-50 text-amber-600 flex items-center justify-center cursor-pointer"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(app)}
                              title="Delete করুন"
                              className="w-8 h-8 rounded-lg hover:bg-red-50 text-[#DC2626] flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Full Investor Details View Modal (Admin-only actions) */}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="sm:max-w-[580px] rounded-2xl max-h-[90vh] overflow-y-auto">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <span>{selected.fullName}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${STATUS_BADGE[selected.status].cls}`}
                  >
                    {STATUS_BADGE[selected.status].label}
                  </span>
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500">
                  রেফারেন্স: {selected.referenceNo} • আবেদন:{" "}
                  {fmtDate(selected.createdAt)}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                  <div className="space-y-1.5">
                    <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                      <Phone className="w-3.5 h-3.5 text-[#DC2626]" />
                      {selected.phone}
                    </p>
                    <p className="flex items-center gap-1.5 text-slate-700 break-all">
                      <Mail className="w-3.5 h-3.5 text-[#DC2626]" />
                      {selected.email}
                    </p>
                    <p className="flex items-center gap-1.5 text-slate-700">
                      <MapPin className="w-3.5 h-3.5 text-[#DC2626]" />
                      {selected.city}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-slate-500">
                      বিনিয়োগ পরিমাণ:{" "}
                      <span className="font-extrabold text-[#DC2626] text-sm">
                        {fmtTk(selected.investmentAmount)}
                      </span>
                    </p>
                    <p className="text-slate-500">
                      প্ল্যান:{" "}
                      <span className="font-bold text-indigo-700">
                        {selected.plan}
                      </span>
                    </p>
                    {selected.organization && (
                      <p className="text-slate-500">
                        প্রতিষ্ঠান:{" "}
                        <span className="font-semibold text-slate-800">
                          {selected.organization}
                        </span>
                      </p>
                    )}
                    {selected.nidNumber && (
                      <p className="text-slate-500">
                        NID/Passport:{" "}
                        <span className="font-mono font-semibold text-slate-800">
                          {selected.nidNumber}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-1">
                  <p className="text-[11px] font-bold text-slate-400 uppercase">
                    প্রস্তাবনা / মেসেজ
                  </p>
                  <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {selected.message}
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    অ্যাডমিন নোট (ঐচ্ছিক)
                  </label>
                  <Input
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="মন্তব্য লিখুন..."
                    className="h-9 rounded-xl text-xs"
                  />
                </div>
              </div>

              <DialogFooter className="flex flex-wrap justify-between gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={deleteMut.isPending}
                  onClick={() => handleDelete(selected)}
                  className="rounded-xl h-9 text-xs font-bold text-[#DC2626] border-red-200 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 mr-1" />
                  Delete
                </Button>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={statusMut.isPending}
                    onClick={() =>
                      statusMut.mutate({
                        id: selected._id,
                        status: "REJECTED",
                        note: adminNote,
                      })
                    }
                    className="rounded-xl h-9 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5 mr-1" />
                    Reject
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={statusMut.isPending}
                    onClick={() =>
                      statusMut.mutate({
                        id: selected._id,
                        status: "BANNED",
                        note: adminNote,
                      })
                    }
                    className="rounded-xl h-9 text-xs font-bold text-amber-700 border-amber-200 hover:bg-amber-50 cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5 mr-1" />
                    Ban
                  </Button>
                  <Button
                    type="button"
                    disabled={statusMut.isPending}
                    onClick={() =>
                      statusMut.mutate({
                        id: selected._id,
                        status: "APPROVED",
                        note: adminNote,
                      })
                    }
                    className="rounded-xl h-9 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                    Approve
                  </Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
