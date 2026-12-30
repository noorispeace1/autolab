"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { adminApi } from "@/lib/admin-api";
import type { InvestorApplicationRecord, InvestorPlan } from "@/types/admin";

const PLANS: Array<{
  key: InvestorPlan;
  title: string;
  range: string;
  desc: string;
}> = [
  {
    key: "STARTER",
    title: "Starter Investor",
    range: "৳1L – ৳5L",
    desc: "Entry tier with quarterly performance reports.",
  },
  {
    key: "GROWTH",
    title: "Growth Partner",
    range: "৳5L – ৳20L",
    desc: "Priority dealership expansion & profit sharing.",
  },
  {
    key: "STRATEGIC",
    title: "Strategic Partner",
    range: "৳20L+",
    desc: "Direct advisory seat & multi-branch equity options.",
  },
];

export function InvestorApplicationForm() {
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    city: "",
    investmentAmount: "",
    plan: "GROWTH" as InvestorPlan,
    organization: "",
    nidNumber: "",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<InvestorApplicationRecord | null>(
    null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !form.fullName.trim() ||
      !form.phone.trim() ||
      !form.email.trim() ||
      !form.city.trim() ||
      !form.message.trim()
    ) {
      toast.error("Please fill in all required fields.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await adminApi.applyInvestor({
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        city: form.city.trim(),
        investmentAmount: Math.max(0, Number(form.investmentAmount || 0)),
        plan: form.plan,
        organization: form.organization.trim(),
        nidNumber: form.nidNumber.trim(),
        message: form.message.trim(),
      });
      setSubmitted(created);
      toast.success(
        `Application ${created.referenceNo} submitted! Pending admin review.`
      );
    } catch (err) {
      toast.error(
        (err as Error).message || "Could not submit application right now."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="w-full max-w-lg bg-white rounded-3xl border border-emerald-200 shadow-[0_12px_40px_rgba(15,23,42,0.08)] p-8 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9 text-emerald-600" />
          </div>
          <div className="space-y-1.5">
            <span className="inline-block px-3 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
              Ref: {submitted.referenceNo}
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900">
              আবেদন সফলভাবে জমা হয়েছে!
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              ধন্যবাদ, <strong className="text-slate-800">{submitted.fullName}</strong>! আপনার ইনভেস্টর আবেদনটি এখন অ্যাডমিন প্যানেলে পেন্ডিং অবস্থায় আছে। যাচাই শেষে আমাদের টিম আপনার সাথে যোগাযোগ করবে।
            </p>
          </div>

          <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center h-10 px-6 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-bold transition"
            >
              হোম পেইজে ফিরুন
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center h-10 px-6 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold transition"
            >
              My Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-8 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Back link */}
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#DC2626] transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to AutoLab Home</span>
        </Link>

        {/* Hero Banner */}
        <div className="relative rounded-3xl overflow-hidden bg-[#09090B] text-white p-6 sm:p-9 border border-neutral-800 shadow-lg">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-red-600/25 blur-3xl"
          />
          <div className="relative max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-600/20 border border-red-500/30 text-red-300 text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              AutoLab Investor Program
            </span>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Become an Investor (ইনভেস্টর হন)
            </h1>
            <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed">
              Partner with Bangladesh&apos;s fast-growing motorcycle &amp; auto
              spare parts supply network. Submit your application below — our
              admin team reviews every request privately.
            </p>
          </div>
        </div>

        {/* Plans Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {PLANS.map((p) => {
            const active = form.plan === p.key;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, plan: p.key }))}
                className={`text-left rounded-2xl border p-4 transition cursor-pointer ${
                  active
                    ? "bg-red-50/70 border-[#DC2626] ring-2 ring-red-100"
                    : "bg-white border-slate-200/80 hover:border-red-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase text-slate-900">
                    {p.title}
                  </span>
                  <TrendingUp
                    className={`w-4 h-4 ${
                      active ? "text-[#DC2626]" : "text-slate-400"
                    }`}
                  />
                </div>
                <p className="text-lg font-extrabold text-[#DC2626] mt-1">
                  {p.range}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">{p.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Application Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-8 space-y-5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#DC2626]" />
                <span>Investor Application Form</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Fields marked with * are required. Only AutoLab Admin can view &amp; approve applications.
              </p>
            </div>
            <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0 hidden sm:block" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 block">
                Full Name <span className="text-[#DC2626]">*</span>
              </label>
              <Input
                required
                value={form.fullName}
                onChange={(e) =>
                  setForm((f) => ({ ...f, fullName: e.target.value }))
                }
                placeholder="e.g. Md. Rafiqul Islam"
                className="h-10.5 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 block">
                Phone Number <span className="text-[#DC2626]">*</span>
              </label>
              <Input
                required
                value={form.phone}
                onChange={(e) =>
                  setForm((f) => ({ ...f, phone: e.target.value }))
                }
                placeholder="017XXXXXXXX"
                className="h-10.5 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 block">
                Email Address <span className="text-[#DC2626]">*</span>
              </label>
              <Input
                required
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm((f) => ({ ...f, email: e.target.value }))
                }
                placeholder="investor@email.com"
                className="h-10.5 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 block">
                District / City <span className="text-[#DC2626]">*</span>
              </label>
              <Input
                required
                value={form.city}
                onChange={(e) =>
                  setForm((f) => ({ ...f, city: e.target.value }))
                }
                placeholder="e.g. Dhaka / Jashore"
                className="h-10.5 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 block">
                Estimated Investment Amount (৳){" "}
                <span className="text-[#DC2626]">*</span>
              </label>
              <Input
                required
                type="number"
                min={10000}
                value={form.investmentAmount}
                onChange={(e) =>
                  setForm((f) => ({ ...f, investmentAmount: e.target.value }))
                }
                placeholder="e.g. 500000"
                className="h-10.5 rounded-xl font-bold text-[#DC2626]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 block">
                Organization / Business (Optional)
              </label>
              <Input
                value={form.organization}
                onChange={(e) =>
                  setForm((f) => ({ ...f, organization: e.target.value }))
                }
                placeholder="e.g. Rahman Motors Ltd."
                className="h-10.5 rounded-xl"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-slate-800 block">
                NID / Passport Number (Optional)
              </label>
              <Input
                value={form.nidNumber}
                onChange={(e) =>
                  setForm((f) => ({ ...f, nidNumber: e.target.value }))
                }
                placeholder="For verification (kept strictly confidential)"
                className="h-10.5 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800 block">
              Proposal / Message <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              required
              rows={4}
              value={form.message}
              onChange={(e) =>
                setForm((f) => ({ ...f, message: e.target.value }))
              }
              placeholder="Tell us about your investment goals, preferred region, or questions..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-200"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <p className="text-[11px] text-slate-500">
              All submitted details are strictly confidential and reviewed only by AutoLab Super Admin.
            </p>
            <Button
              type="submit"
              disabled={submitting}
              className="h-11 px-7 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-bold shadow-md cursor-pointer shrink-0"
            >
              {submitting ? (
                <>
                  <Spinner size="xs" className="mr-2" />
                  Submitting...
                </>
              ) : (
                "Submit Investor Application"
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
