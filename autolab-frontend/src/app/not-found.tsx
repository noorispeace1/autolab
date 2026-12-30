import React from "react";
import Link from "next/link";
import { Cog, Home, LayoutDashboard } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/80 shadow-[0_12px_40px_rgba(15,23,42,0.06)] p-8 text-center space-y-5">
        <div className="relative w-20 h-20 mx-auto rounded-2xl bg-neutral-950 text-white flex items-center justify-center shadow-md">
          <Cog className="w-10 h-10 text-[#DC2626] animate-[spin_10s_linear_infinite]" />
          <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full bg-[#DC2626] text-white text-[10px] font-extrabold">
            404
          </span>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-extrabold text-slate-900">
            পেজটি পাওয়া যায়নি
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            আপনি যে পেজটি খুঁজছেন তা সরানো হয়েছে অথবা লিংকটি সঠিক নয়।
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-bold transition"
          >
            <Home className="w-4 h-4" />
            হোম পেইজ
          </Link>
          <Link
            href="/admin"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold transition"
          >
            <LayoutDashboard className="w-4 h-4" />
            অ্যাডমিন প্যানেল
          </Link>
        </div>
      </div>
    </div>
  );
}
