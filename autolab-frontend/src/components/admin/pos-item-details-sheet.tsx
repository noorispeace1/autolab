"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Box,
  Calculator,
  Check,
  CheckCircle2,
  Link2,
  Package,
  Sparkles,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

export interface PosInspectableCartItem {
  id: string;
  productId: string | null;
  sku: string;
  title: string;
  brand: string;
  qty: number;
  maxStock: number | null;
  retailPrice: number;
  wholesalePrice: number;
  buyingPrice: number;
  customUnitPrice: number | null;
  isCustom: boolean;
}

interface PosItemDetailsSheetProps {
  item: PosInspectableCartItem | null;
  rateMode: "retail" | "wholesale";
  category?: string;
  onClose: () => void;
  onApplyPrice: (itemId: string, newUnitPrice: number) => void;
  onResetPrice: (itemId: string) => void;
}

type PrimaryTab = "discount" | "ic_markup";
type DiscountSubMode = "percent" | "fixed" | "direct";

const QUICK_DISCOUNT_PERCENTS = [5, 10, 15, 20, 25, 30, 50];
const QUICK_FIXED_OFFS = [20, 50, 100, 200, 500];
const QUICK_MARKUP_PERCENTS = [15, 20, 25, 30, 35, 40, 50];

const fmtMoney = (value: number) => {
  const num = Number(value || 0);
  return `৳${num.toLocaleString("en-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export function PosItemDetailsSheet({
  item,
  rateMode,
  category,
  onClose,
  onApplyPrice,
  onResetPrice,
}: PosItemDetailsSheetProps) {
  return (
    <Sheet
      open={item !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        side="right"
        className="w-full sm:!max-w-[500px] p-0 gap-0 bg-white border-l border-slate-200 flex flex-col"
      >
        {item ? (
          <PosItemDetailsSheetInner
            key={`${item.id}-${item.customUnitPrice ?? "default"}-${rateMode}`}
            item={item}
            rateMode={rateMode}
            category={category}
            onClose={onClose}
            onApplyPrice={onApplyPrice}
            onResetPrice={onResetPrice}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function PosItemDetailsSheetInner({
  item,
  rateMode,
  category,
  onClose,
  onApplyPrice,
  onResetPrice,
}: {
  item: PosInspectableCartItem;
  rateMode: "retail" | "wholesale";
  category?: string;
  onClose: () => void;
  onApplyPrice: (itemId: string, newUnitPrice: number) => void;
  onResetPrice: (itemId: string) => void;
}) {
  const baseRefPrice =
    rateMode === "wholesale" ? item.wholesalePrice : item.retailPrice;
  const currentAppliedPrice = item.customUnitPrice ?? baseRefPrice;

  // Base IC anchor derived cleanly from purchase rate when no explicit IC field exists
  // (Purchase = IC + 22%, e.g. 1388.36 / 1.22 = 1138.00)
  const icRate = useMemo(() => {
    if (item.buyingPrice > 0) return round2(item.buyingPrice / 1.22);
    return round2(baseRefPrice * 0.75);
  }, [item.buyingPrice, baseRefPrice]);

  const purchaseVsIcPct =
    icRate > 0 ? ((item.buyingPrice - icRate) / icRate) * 100 : 0;
  const refVsIcPct =
    icRate > 0 ? ((baseRefPrice - icRate) / icRate) * 100 : 0;

  // Initial draft synced via key remount (no cascading useEffect state resets)
  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>("discount");
  const [subMode, setSubMode] = useState<DiscountSubMode>("percent");
  const [percentInput, setPercentInput] = useState("0");
  const [fixedOffInput, setFixedOffInput] = useState("0");
  const [directPriceInput, setDirectPriceInput] = useState(
    String(currentAppliedPrice)
  );
  const [markupInput, setMarkupInput] = useState(() =>
    refVsIcPct > 0 ? String(round2(refVsIcPct)) : "35"
  );

  // Live preview calculation
  const preview = useMemo(() => {
    let newPrice = baseRefPrice;
    let deltaLabel = "Discount/Unit";
    let deltaValue = 0;

    if (primaryTab === "discount") {
      if (subMode === "percent") {
        const pct = Math.max(0, Math.min(100, Number(percentInput || 0)));
        newPrice = round2(Math.max(0, baseRefPrice * (1 - pct / 100)));
        deltaValue = round2(newPrice - baseRefPrice); // negative or 0
        deltaLabel = "Discount/Unit";
      } else if (subMode === "fixed") {
        const off = Math.max(0, Number(fixedOffInput || 0));
        newPrice = round2(Math.max(0, baseRefPrice - off));
        deltaValue = round2(newPrice - baseRefPrice);
        deltaLabel = "Discount/Unit";
      } else {
        const direct = Number(directPriceInput);
        newPrice = Number.isFinite(direct) ? round2(Math.max(0, direct)) : 0;
        deltaValue = round2(newPrice - baseRefPrice);
        deltaLabel = deltaValue > 0 ? "Adjust/Unit" : "Discount/Unit";
      }
    } else {
      const markupPct = Math.max(0, Number(markupInput || 0));
      newPrice = round2(Math.max(0, icRate * (1 + markupPct / 100)));
      deltaValue = round2(newPrice - icRate);
      deltaLabel = "Markup/Unit";
    }

    const lineTotal = round2(newPrice * item.qty);
    const belowCost = item.buyingPrice > 0 && newPrice < item.buyingPrice;

    return {
      newPrice,
      deltaValue,
      deltaLabel,
      lineTotal,
      belowCost,
    };
  }, [
    primaryTab,
    subMode,
    percentInput,
    fixedOffInput,
    directPriceInput,
    markupInput,
    baseRefPrice,
    icRate,
    item.qty,
    item.buyingPrice,
  ]);

  const handleApply = () => {
    onApplyPrice(item.id, preview.newPrice);
    toast.success(
      `Applied ${fmtMoney(preview.newPrice)}/unit to ${item.sku}`
    );
    onClose();
  };

  const handleReset = () => {
    setPercentInput("0");
    setFixedOffInput("0");
    setDirectPriceInput(String(baseRefPrice));
    setMarkupInput(refVsIcPct > 0 ? String(round2(refVsIcPct)) : "35");
    onResetPrice(item.id);
    toast.info(`Reset price for ${item.sku} to default ${rateMode} rate`);
  };

  const isWholesale = rateMode === "wholesale";
  const isOut = item.maxStock !== null && item.maxStock <= 0;
  const isLow = item.maxStock !== null && item.maxStock > 0 && item.maxStock <= 5;

  return (
    <>
      {/* Header */}
      <SheetHeader className="px-5 py-4 border-b border-slate-100 shrink-0 pr-12">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-100 text-[#DC2626] flex items-center justify-center shrink-0">
            <Box className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <SheetTitle className="text-base font-extrabold text-slate-900 leading-tight">
              Product Details (পণ্যের বিবরণ)
            </SheetTitle>
            <SheetDescription className="text-xs text-slate-400">
              Cart Item Quick Overview
            </SheetDescription>
          </div>
        </div>
      </SheetHeader>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {/* Product Summary */}
        <div className="flex items-start gap-4">
          <div className="w-24 h-24 rounded-2xl bg-slate-100 border border-slate-200/80 flex items-center justify-center shrink-0 text-slate-300">
            <Package className="w-9 h-9" />
          </div>
          <div className="min-w-0 space-y-2 pt-0.5">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                item.isCustom
                  ? "bg-amber-50 text-amber-700 border-amber-200"
                  : isOut
                    ? "bg-red-50 text-red-700 border-red-200"
                    : isLow
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : "bg-emerald-50 text-emerald-700 border-emerald-200"
              }`}
            >
              <CheckCircle2 className="w-3 h-3" />
              {item.isCustom
                ? "Custom Item"
                : `Stock: ${item.maxStock ?? "∞"} pcs available`}
            </span>

            <h3 className="text-sm sm:text-[15px] font-extrabold text-slate-900 uppercase leading-snug">
              {item.title}
            </h3>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200/70 text-[11px] font-semibold text-slate-600">
                Part No:{" "}
                <strong className="font-mono text-slate-900">{item.sku}</strong>
              </span>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200/70 text-[11px] font-semibold text-slate-600 inline-flex items-center gap-1">
                <Tag className="w-3 h-3 text-slate-400" />
                Brand: <strong className="text-slate-900">{item.brand}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* PRICING RATES OVERVIEW Card */}
        <section className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-[#DC2626] mt-0.5 shrink-0" />
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-700 leading-snug">
                Pricing Rates Overview (রেট বিবরণী ও IC তুলনামূলক %)
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 text-[10px] font-extrabold whitespace-nowrap shrink-0">
              Base IC: {fmtMoney(icRate)}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {/* IC Rate */}
            <div className="rounded-xl border-2 border-amber-200 bg-amber-50/60 p-2.5 text-center flex flex-col justify-between gap-1.5">
              <p className="text-[10px] font-bold text-amber-800 leading-tight">
                IC Rate (আইসি রেট)
              </p>
              <p className="text-sm font-black text-amber-900 tabular-nums">
                {fmtMoney(icRate)}
              </p>
              <span className="mx-auto px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[9px] font-bold">
                Base Anchor
              </span>
            </div>

            {/* Purchase Rate */}
            <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center flex flex-col justify-between gap-1.5">
              <p className="text-[10px] font-bold text-slate-600 leading-tight">
                Purchase Rate (ক্রয়)
              </p>
              <p className="text-sm font-black text-slate-900 tabular-nums">
                {fmtMoney(item.buyingPrice)}
              </p>
              <span className="mx-auto px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9px] font-extrabold tabular-nums">
                {purchaseVsIcPct >= 0 ? "+" : ""}
                {purchaseVsIcPct.toFixed(1)}%
              </span>
            </div>

            {/* Active Cart Rate (Wholesale or Retail) */}
            <div
              className={`relative rounded-xl border-2 p-2.5 text-center flex flex-col justify-between gap-1.5 ${
                isWholesale
                  ? "border-purple-300 bg-purple-50/60"
                  : "border-red-300 bg-red-50/50"
              }`}
            >
              <span
                className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ${
                  isWholesale ? "bg-[#7C3AED]" : "bg-[#DC2626]"
                }`}
              />
              <p
                className={`text-[10px] font-bold leading-tight ${
                  isWholesale ? "text-[#7C3AED]" : "text-[#DC2626]"
                }`}
              >
                {isWholesale
                  ? "Wholesale Rate (পাইকারি মূল্য)"
                  : "Retail Rate (খুচরা মূল্য)"}
              </p>
              <p
                className={`text-sm font-black tabular-nums ${
                  isWholesale ? "text-[#6D28D9]" : "text-[#DC2626]"
                }`}
              >
                {fmtMoney(baseRefPrice)}
              </p>
              <span className="mx-auto px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9px] font-extrabold tabular-nums">
                {refVsIcPct >= 0 ? "+" : ""}
                {refVsIcPct.toFixed(1)}%
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600 font-medium">
              Applied in Cart (
              {isWholesale ? "Wholesale (পাইকারি)" : "Retail (খুচরা)"}):
            </span>
            <span className="font-black text-[#DC2626] tabular-nums">
              {fmtMoney(currentAppliedPrice)} × {item.qty} ={" "}
              {fmtMoney(round2(currentAppliedPrice * item.qty))}
            </span>
          </div>
        </section>

        {/* Set Product Price / Discount Card */}
        <section className="rounded-2xl border border-rose-200 bg-rose-50/25 p-4 space-y-3">
          <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
            <Tag className="w-4 h-4 text-[#DC2626]" />
            <span>Set Product Price / Discount (মূল্য ও ডিসকাউন্ট নির্ধারণ)</span>
          </h4>

          {/* Primary 2-Tab Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/60">
            <button
              type="button"
              onClick={() => setPrimaryTab("discount")}
              className={`h-9 px-2 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                primaryTab === "discount"
                  ? "bg-white text-[#DC2626] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span className="truncate">১. ডিসকাউন্ট / সরাসরি রেট</span>
            </button>
            <button
              type="button"
              onClick={() => setPrimaryTab("ic_markup")}
              className={`h-9 px-2 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                primaryTab === "ic_markup"
                  ? "bg-white text-amber-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="truncate">২. IC Rate + % Markup</span>
            </button>
          </div>

          {primaryTab === "discount" ? (
            <div className="space-y-3">
              {/* Base Reference Row */}
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 font-medium">
                  Base Reference Price:
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-lg border font-extrabold text-[11px] tabular-nums ${
                    isWholesale
                      ? "bg-purple-50 text-[#7C3AED] border-purple-200"
                      : "bg-red-50 text-[#DC2626] border-red-200"
                  }`}
                >
                  {isWholesale ? "Wholesale Rate" : "Retail Rate"}:{" "}
                  {fmtMoney(baseRefPrice)}
                </span>
              </div>

              {/* 3-Way Sub-Mode Switcher */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/60">
                <button
                  type="button"
                  onClick={() => setSubMode("percent")}
                  className={`h-8 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    subMode === "percent"
                      ? "bg-white text-[#DC2626] shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  % Percentage
                </button>
                <button
                  type="button"
                  onClick={() => setSubMode("fixed")}
                  className={`h-8 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    subMode === "fixed"
                      ? "bg-white text-[#DC2626] shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  ৳ Fixed Off
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSubMode("direct");
                    setDirectPriceInput(String(preview.newPrice));
                  }}
                  className={`h-8 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer ${
                    subMode === "direct"
                      ? "bg-white text-[#DC2626] shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Calculator className="w-3 h-3" />
                  Direct Price
                </button>
              </div>

              {/* Input Row */}
              <div className="flex items-center gap-3">
                <label className="text-xs font-extrabold text-slate-800 whitespace-nowrap shrink-0">
                  {subMode === "percent"
                    ? "Discount Percent:"
                    : subMode === "fixed"
                      ? "Fixed Discount:"
                      : "Direct Price:"}
                </label>
                <div className="relative flex-1">
                  <input
                    type="number"
                    min={0}
                    max={subMode === "percent" ? 100 : undefined}
                    step="0.01"
                    value={
                      subMode === "percent"
                        ? percentInput
                        : subMode === "fixed"
                          ? fixedOffInput
                          : directPriceInput
                    }
                    onChange={(e) => {
                      if (subMode === "percent") setPercentInput(e.target.value);
                      else if (subMode === "fixed")
                        setFixedOffInput(e.target.value);
                      else setDirectPriceInput(e.target.value);
                    }}
                    className="w-full h-10 pl-3.5 pr-8 rounded-xl border border-slate-200 bg-white text-sm font-extrabold text-slate-900 tabular-nums focus:outline-none focus:border-red-400 focus:ring-2 focus:ring-red-500/10"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                    {subMode === "percent" ? "%" : "৳"}
                  </span>
                </div>
              </div>

              {/* Quick Chips */}
              {subMode === "percent" ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500 mr-0.5">
                    Quick:
                  </span>
                  {QUICK_DISCOUNT_PERCENTS.map((pct) => {
                    const active = Number(percentInput) === pct;
                    return (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setPercentInput(String(pct))}
                        className={`h-7 px-2.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                          active
                            ? "bg-[#DC2626] border-[#DC2626] text-white"
                            : "bg-white border-slate-200 text-slate-700 hover:border-red-300 hover:text-[#DC2626]"
                        }`}
                      >
                        {pct}%
                      </button>
                    );
                  })}
                </div>
              ) : subMode === "fixed" ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500 mr-0.5">
                    Quick:
                  </span>
                  {QUICK_FIXED_OFFS.map((amt) => {
                    const active = Number(fixedOffInput) === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setFixedOffInput(String(amt))}
                        className={`h-7 px-2.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                          active
                            ? "bg-[#DC2626] border-[#DC2626] text-white"
                            : "bg-white border-slate-200 text-slate-700 hover:border-red-300 hover:text-[#DC2626]"
                        }`}
                      >
                        -৳{amt}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 font-medium">
                  Base IC Rate Anchor:
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-800 font-extrabold text-[11px] tabular-nums">
                  IC Rate: {fmtMoney(icRate)}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <label className="text-xs font-extrabold text-slate-800 whitespace-nowrap shrink-0">
                  IC Markup %:
                </label>
                <div className="relative flex-1">
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={markupInput}
                    onChange={(e) => setMarkupInput(e.target.value)}
                    className="w-full h-10 pl-3.5 pr-8 rounded-xl border border-amber-300 bg-white text-sm font-extrabold text-slate-900 tabular-nums focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                    %
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500 mr-0.5">
                  Quick:
                </span>
                {QUICK_MARKUP_PERCENTS.map((pct) => {
                  const active = Number(markupInput) === pct;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setMarkupInput(String(pct))}
                      className={`h-7 px-2.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                        active
                          ? "bg-amber-600 border-amber-600 text-white"
                          : "bg-white border-slate-200 text-slate-700 hover:border-amber-300 hover:text-amber-700"
                      }`}
                    >
                      +{pct}%
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] font-semibold text-amber-800 bg-amber-50/70 border border-amber-200 rounded-lg px-2.5 py-1.5 tabular-nums">
                Formula: IC {fmtMoney(icRate)} + {Number(markupInput || 0)}% ={" "}
                <strong>{fmtMoney(preview.newPrice)}</strong>
              </p>
            </div>
          )}

          {/* 4-Column Preview Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-2 py-2.5 text-center">
              <p className="text-[9px] font-bold text-slate-500">
                {primaryTab === "ic_markup" ? "IC Base" : "Base Price"}
              </p>
              <p className="text-xs font-black text-slate-900 tabular-nums mt-0.5">
                {fmtMoney(primaryTab === "ic_markup" ? icRate : baseRefPrice)}
              </p>
            </div>

            <div className="rounded-xl bg-rose-50/80 border border-rose-200/70 px-2 py-2.5 text-center">
              <p className="text-[9px] font-bold text-rose-600">
                {preview.deltaLabel}
              </p>
              <p className="text-xs font-black text-[#DC2626] tabular-nums mt-0.5">
                {preview.deltaValue > 0 ? "+" : "-"}
                {fmtMoney(Math.abs(preview.deltaValue))}
              </p>
            </div>

            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-2 py-2.5 text-center">
              <p className="text-[9px] font-bold text-emerald-700">
                New Unit Price
              </p>
              <p className="text-xs font-black text-emerald-700 tabular-nums mt-0.5">
                {fmtMoney(preview.newPrice)}
              </p>
            </div>

            <div className="rounded-xl bg-rose-50/80 border border-rose-200 px-2 py-2.5 text-center">
              <p className="text-[9px] font-bold text-rose-700">
                Line Total ({item.qty} pcs)
              </p>
              <p className="text-xs font-black text-[#DC2626] tabular-nums mt-0.5">
                {fmtMoney(preview.lineTotal)}
              </p>
            </div>
          </div>

          {preview.belowCost ? (
            <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              Warning: New price ({fmtMoney(preview.newPrice)}) is below
              purchase cost ({fmtMoney(item.buyingPrice)}).
            </p>
          ) : null}

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleApply}
              className="flex-1 h-11 rounded-xl bg-[#C81E1E] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 px-4 shadow-md shadow-red-500/20 transition cursor-pointer"
            >
              <Check className="w-4 h-4 shrink-0" />
              <span className="truncate">
                Apply Price to Cart (কার্টে মূল্য প্রয়োগ করুন)
              </span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="h-11 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold whitespace-nowrap transition cursor-pointer shrink-0"
            >
              Reset Price
            </button>
          </div>
        </section>

        {/* Product Details / Description */}
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold text-slate-800">
            Product Details / Description:
          </p>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-600 leading-relaxed">
            {item.title}
            {category ? ` | Category: ${category}` : ""} | Brand: {item.brand} |
            Code: {item.sku}
          </div>
        </div>
      </div>

      {/* Footer */}
      <SheetFooter className="px-5 py-3.5 border-t border-slate-100 bg-white shrink-0 flex-row justify-end">
        <button
          type="button"
          onClick={onClose}
          className="h-10 px-6 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-extrabold transition cursor-pointer"
        >
          Close (বন্ধ করুন)
        </button>
      </SheetFooter>
    </>
  );
}
