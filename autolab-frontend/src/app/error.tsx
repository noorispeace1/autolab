"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[AutoLab Route Error]", error);
  }, [error]);

  return (
    <div className="min-h-[75vh] bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-red-100 shadow-[0_12px_40px_rgba(15,23,42,0.06)] p-7 text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center">
          <AlertTriangle className="w-8 h-8 text-[#DC2626]" />
        </div>

        <div className="space-y-1.5">
          <span className="inline-block px-3 py-0.5 rounded-full bg-red-50 text-[#DC2626] text-[11px] font-bold uppercase tracking-wider">
            Something Went Wrong
          </span>
          <h2 className="text-xl font-extrabold text-slate-900">
            পেজটি লোড করা যায়নি
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
            {error?.message ||
              "সার্ভার বা নেটওয়ার্ক সমস্যার কারণে অনুরোধটি সম্পন্ন করা যায়নি।"}
          </p>
          {error?.digest ? (
            <p className="text-[11px] font-mono text-slate-400 pt-1">
              Ref: {error.digest}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
          <Button
            type="button"
            onClick={() => reset()}
            className="w-full sm:w-auto rounded-xl h-10 px-5 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-bold cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 mr-1.5" />
            পুনরায় চেষ্টা করুন
          </Button>
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold transition"
          >
            <Home className="w-4 h-4" />
            হোম পেইজ
          </Link>
        </div>
      </div>
    </div>
  );
}
