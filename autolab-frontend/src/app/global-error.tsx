"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4 font-sans antialiased">
        <div className="w-full max-w-md bg-white rounded-3xl border border-red-100 shadow-[0_12px_40px_rgba(15,23,42,0.08)] p-7 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center">
            <AlertTriangle className="w-8 h-8 text-[#DC2626]" />
          </div>

          <div className="space-y-1.5">
            <span className="inline-block px-3 py-0.5 rounded-full bg-red-50 text-[#DC2626] text-[11px] font-bold uppercase tracking-wider">
              System Error
            </span>
            <h1 className="text-xl font-extrabold text-slate-900">
              কিছু একটা সমস্যা হয়েছে
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              {error?.message ||
                "অপ্রত্যাশিত একটি এরর হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।"}
            </p>
            {error?.digest ? (
              <p className="text-[11px] font-mono text-slate-400 pt-1">
                Error ID: {error.digest}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => reset()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              আবার চেষ্টা করুন
            </button>
            <Link
              href="/"
              className="w-full sm:w-auto inline-flex items-center justify-center h-10 px-5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold transition"
            >
              হোম পেইজে ফিরুন
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
