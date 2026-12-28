"use client";

import React, { useState } from "react";
import { TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type SeriesFilter = "all" | "sales" | "purchase" | "profit";

interface ChartPoint {
  label: string;
  sales: number;
  purchase: number;
  profit: number;
}

interface SalesPurchaseChartProps {
  data: ChartPoint[];
  loading?: boolean;
}

const FILTER_OPTIONS: Array<{ id: SeriesFilter; label: string }> = [
  { id: "all", label: "All Series" },
  { id: "sales", label: "Sales Only" },
  { id: "purchase", label: "Purchase Only" },
  { id: "profit", label: "Profit Only" },
];

export function SalesPurchaseChart({
  data,
  loading = false,
}: SalesPurchaseChartProps) {
  const [filter, setFilter] = useState<SeriesFilter>("all");

  const showSales = filter === "all" || filter === "sales";
  const showPurchase = filter === "all" || filter === "purchase";
  const showProfit = filter === "all" || filter === "profit";

  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
        <div className="min-w-0">
          <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-red-600 shrink-0" />
            <span className="truncate">
              Sales &amp; Purchase Overview (বিক্রয় ও ক্রয় বিশ্লেষণ)
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Interactive timeline performance graph comparing Sales, Purchases,
            and Gross Profit
          </p>
        </div>

        {/* Segmented Filter Control matching screenshot */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100/90 border border-slate-200/70 self-start lg:self-auto">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                filter === opt.id
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/70"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Recharts Area Graph */}
      <div
        className={`w-full h-[260px] sm:h-[310px] transition-opacity ${
          loading ? "opacity-55" : "opacity-100"
        }`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 10, right: 16, left: -10, bottom: 0 }}
          >
            <defs>
              <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#EF4444" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#EF4444" stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id="purchaseGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366F1" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#6366F1" stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10B981" stopOpacity={0.24} />
                <stop offset="95%" stopColor="#10B981" stopOpacity={0.01} />
              </linearGradient>
            </defs>

            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="#E2E8F0"
            />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: "#64748B" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "#64748B" }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(val: number) =>
                val >= 1000 ? `৳${Math.round(val / 1000)}k` : `৳${val}`
              }
            />
            <Tooltip
              formatter={(value) => [
                `৳ ${Number(value ?? 0).toLocaleString("en-BD", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}`,
              ]}
              contentStyle={{
                borderRadius: "12px",
                border: "1px solid #E2E8F0",
                boxShadow: "0 10px 25px rgba(15,23,42,0.08)",
                fontSize: "12px",
              }}
            />

            {showSales ? (
              <Area
                type="monotone"
                dataKey="sales"
                name="Sales"
                stroke="#EF4444"
                strokeWidth={2.4}
                fillOpacity={1}
                fill="url(#salesGrad)"
              />
            ) : null}

            {showPurchase ? (
              <Area
                type="monotone"
                dataKey="purchase"
                name="Purchase"
                stroke="#6366F1"
                strokeWidth={2.4}
                fillOpacity={1}
                fill="url(#purchaseGrad)"
              />
            ) : null}

            {showProfit ? (
              <Area
                type="monotone"
                dataKey="profit"
                name="Profit"
                stroke="#10B981"
                strokeWidth={2.4}
                fillOpacity={1}
                fill="url(#profitGrad)"
              />
            ) : null}
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Bottom Right Legend matching screenshot */}
      <div className="mt-4 flex flex-wrap items-center justify-end gap-4 text-xs font-semibold">
        {showProfit ? (
          <span className="inline-flex items-center gap-1.5 text-emerald-600">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            Profit
          </span>
        ) : null}
        {showPurchase ? (
          <span className="inline-flex items-center gap-1.5 text-indigo-600">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
            Purchase
          </span>
        ) : null}
        {showSales ? (
          <span className="inline-flex items-center gap-1.5 text-red-600">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
            Sales
          </span>
        ) : null}
      </div>
    </section>
  );
}
