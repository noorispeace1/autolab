"use client";

import React, { useMemo } from "react";
import {
  ExternalLink,
  FileText,
  Globe,
  Package,
  Printer,
  ShoppingBag,
  Smartphone,
  Store,
  User,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AdminBranch, AdminOrder, AdminProduct } from "@/types/admin";

interface SalesInvoiceDialogProps {
  order: AdminOrder | null;
  branch?: AdminBranch | null;
  customerAddress?: string;
  logoUrl?: string;
  products?: AdminProduct[];
  soldBy?: string;
  onClose: () => void;
}

const CHANNEL_INFO: Record<
  AdminOrder["channel"],
  {
    label: string;
    bnLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  pos: { label: "POS Counter", bnLabel: "কাউন্টার বিক্রয়", icon: Store },
  website: { label: "Website Order", bnLabel: "অনলাইন ওয়েবসাইট", icon: Globe },
  apps: { label: "Mobile App", bnLabel: "অ্যাপ অর্ডার", icon: Smartphone },
  dealer: { label: "Dealer Order", bnLabel: "ডিলার অর্ডার", icon: Users },
  wholesale: { label: "Wholesale", bnLabel: "পাইকারি বিক্রয়", icon: Package },
  retail: { label: "Retail Sale", bnLabel: "খুচরা বিক্রয়", icon: ShoppingBag },
};

function fmtInvoiceBDT(value: number): string {
  const num = Number(value || 0);
  return `৳${num.toLocaleString("en-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function fmtInvoiceTimestamp(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function escapeHtml(raw: string): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getPaymentStatus(order: AdminOrder): {
  key: "PAID" | "PARTIAL" | "PENDING";
  label: string;
  pillClass: string;
  printBg: string;
  printColor: string;
  printBorder: string;
} {
  if (order.dueAmount <= 0 || order.paidAmount >= order.totalAmount) {
    return {
      key: "PAID",
      label: "PAYMENT: PAID",
      pillClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      printBg: "#ecfdf5",
      printColor: "#047857",
      printBorder: "#a7f3d0",
    };
  }
  if (order.paidAmount > 0) {
    return {
      key: "PARTIAL",
      label: "PAYMENT: PARTIAL",
      pillClass: "bg-amber-50 text-amber-700 border-amber-200",
      printBg: "#fffbeb",
      printColor: "#b45309",
      printBorder: "#fde68a",
    };
  }
  return {
    key: "PENDING",
    label: "PAYMENT: PENDING",
    pillClass: "bg-rose-50 text-[#DC2626] border-rose-200",
    printBg: "#fef2f2",
    printColor: "#dc2626",
    printBorder: "#fecaca",
  };
}

function openStandaloneInvoice(params: {
  order: AdminOrder;
  branchName: string;
  branchAddress: string;
  branchPhone: string;
  customerAddress: string;
  logoUrl: string;
  soldBy: string;
  rows: Array<{
    sl: number;
    sku: string;
    title: string;
    brand: string;
    unitPrice: number;
    qty: number;
    total: number;
  }>;
  deliveryFee: number;
  noteText: string;
  autoPrint: boolean;
}) {
  const {
    order,
    branchName,
    branchAddress,
    branchPhone,
    customerAddress,
    logoUrl,
    soldBy,
    rows,
    deliveryFee,
    noteText,
    autoPrint,
  } = params;

  const w = window.open("", "_blank", "width=900,height=780");
  if (!w) {
    toast.error("Popup blocked. Please allow popups to print or view full page.");
    return;
  }

  const payment = getPaymentStatus(order);
  const channel = CHANNEL_INFO[order.channel] ?? CHANNEL_INFO.pos;
  const formattedDate = fmtInvoiceTimestamp(order.createdAt);

  const logoHtml = logoUrl
    ? `<img src="${escapeHtml(logoUrl)}" alt="AutoLab" style="width:52px;height:52px;object-fit:contain;border-radius:10px;background:#000;padding:4px;" />`
    : `<div style="width:52px;height:52px;border-radius:12px;background:#0f172a;color:#fff;font-weight:900;font-size:16px;display:flex;align-items:center;justify-content:center;">AL</div>`;

  const tableRowsHtml = rows
    .map(
      (r) => `
      <tr>
        <td style="color:#64748b;text-align:center;">${r.sl}</td>
        <td style="color:#64748b;font-family:monospace;">${escapeHtml(r.sku)}</td>
        <td style="font-weight:600;color:#0f172a;">${escapeHtml(r.title)}</td>
        <td style="color:#64748b;">${escapeHtml(r.brand)}</td>
        <td style="text-align:right;font-variant-numeric:tabular-nums;color:#0f172a;">${escapeHtml(fmtInvoiceBDT(r.unitPrice))}</td>
        <td style="text-align:center;font-weight:700;color:#0f172a;">${r.qty}</td>
        <td style="text-align:right;font-weight:800;font-variant-numeric:tabular-nums;color:#0f172a;">${escapeHtml(fmtInvoiceBDT(r.total))}</td>
      </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Sales Invoice #${escapeHtml(order.orderNumber)} — AutoLab</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; font-family: 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif; }
    body { margin: 0; padding: 24px; background: #eef2f6; color: #0f172a; }
    .toolbar { max-width: 794px; margin: 0 auto 14px; display: flex; justify-content: space-between; align-items: center; }
    .btn { background: #dc2626; color: #fff; border: none; border-radius: 10px; padding: 9px 18px; font-weight: 700; font-size: 13px; cursor: pointer; }
    .btn-ghost { background: #fff; color: #334155; border: 1px solid #cbd5e1; }
    .sheet { max-width: 794px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 18px; padding: 34px 36px; box-shadow: 0 8px 30px rgba(15,23,42,0.06); }
    .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; padding-bottom: 18px; border-bottom: 2px solid #dc2626; }
    .brand { display: flex; gap: 14px; align-items: center; }
    .logo-wrap { border: 1px solid #e2e8f0; border-radius: 12px; padding: 4px; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
    .brand h1 { margin: 0; font-size: 26px; font-weight: 900; color: #dc2626; line-height: 1.05; letter-spacing: -0.5px; }
    .brand .sub { margin: 3px 0 0; font-size: 12px; font-weight: 700; color: #334155; }
    .brand .addr { margin: 3px 0 0; font-size: 11px; color: #64748b; }
    .inv-meta { text-align: right; }
    .inv-meta h2 { margin: 0; font-size: 22px; font-weight: 900; color: #0f172a; letter-spacing: -0.4px; }
    .inv-meta .no { margin: 3px 0 0; font-size: 12px; font-weight: 800; color: #dc2626; font-family: monospace; }
    .inv-meta .dt { margin: 3px 0 0; font-size: 11.5px; color: #475569; }
    .pill { display: inline-block; margin-top: 8px; padding: 4px 12px; border-radius: 999px; font-size: 10.5px; font-weight: 800; letter-spacing: 0.4px; border: 1px solid ${payment.printBorder}; background: ${payment.printBg}; color: ${payment.printColor}; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 22px 0; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 16px; font-size: 12px; }
    .card-title { margin: 0 0 8px; padding-bottom: 6px; border-bottom: 1px solid #e2e8f0; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.6px; color: #64748b; }
    .kv { display: flex; justify-content: space-between; gap: 8px; margin: 4px 0; font-size: 12px; }
    .kv span:first-child { color: #64748b; }
    .kv span:last-child { font-weight: 700; color: #0f172a; text-align: right; }
    .tbl-wrap { border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; margin-bottom: 22px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    thead th { background: #f1f5f9; padding: 10px 12px; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #475569; text-align: left; border-bottom: 1px solid #e2e8f0; }
    tbody td { padding: 11px 12px; border-bottom: 1px solid #f1f5f9; }
    tbody tr:last-child td { border-bottom: none; }
    .summary-grid { display: grid; grid-template-columns: 1.05fr 1fr; gap: 16px; align-items: start; }
    .terms ul { margin: 0; padding-left: 16px; font-size: 11.5px; color: #334155; line-height: 1.65; }
    .note { margin-top: 12px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; font-style: italic; }
    .totals { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 16px; }
    .trow { display: flex; justify-content: space-between; align-items: center; padding: 4px 0; font-size: 12px; color: #475569; }
    .trow strong { color: #0f172a; font-variant-numeric: tabular-nums; }
    .current-box { display: flex; justify-content: space-between; align-items: center; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 11px; margin: 8px 0 10px; font-size: 12.5px; font-weight: 800; color: #0f172a; }
    .payable { display: flex; justify-content: space-between; align-items: center; padding: 10px 0 8px; border-top: 2px solid #0f172a; font-size: 16px; font-weight: 900; color: #dc2626; }
    .due-box { display: flex; justify-content: space-between; align-items: center; margin-top: 8px; border-radius: 8px; padding: 7px 11px; font-size: 12px; font-weight: 800; border: 1px solid ${order.dueAmount > 0 ? "#fecaca" : "#a7f3d0"}; background: ${order.dueAmount > 0 ? "#fef2f2" : "#ecfdf5"}; color: ${order.dueAmount > 0 ? "#dc2626" : "#047857"}; }
    .sigs { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 52px; padding-top: 18px; border-top: 1px solid #e2e8f0; font-size: 11.5px; }
    .sig-line { width: 170px; text-align: center; border-top: 1px dashed #64748b; padding-top: 6px; font-weight: 700; color: #334155; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none !important; }
      .sheet { border: none; box-shadow: none; padding: 0; border-radius: 0; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div style="font-size:13px;font-weight:700;color:#334155;">AutoLab — Sales Invoice #${escapeHtml(order.orderNumber)}</div>
    <div style="display:flex;gap:8px;">
      <button class="btn" onclick="window.print()">Print A4 Invoice</button>
      <button class="btn btn-ghost" onclick="window.close()">Close</button>
    </div>
  </div>

  <div class="sheet">
    <div class="top">
      <div class="brand">
        <div class="logo-wrap">${logoHtml}</div>
        <div>
          <h1>AutoLab</h1>
          <p class="sub">Automotive Parts &amp; Accessories Management</p>
          <p class="addr">${escapeHtml(branchAddress)} | Phone: ${escapeHtml(branchPhone)}</p>
        </div>
      </div>
      <div class="inv-meta">
        <h2>SALES INVOICE</h2>
        <p class="no">#${escapeHtml(order.orderNumber)}</p>
        <p class="dt">Date: <strong>${escapeHtml(formattedDate)}</strong></p>
        <span class="pill">${escapeHtml(payment.label)}</span>
      </div>
    </div>

    <div class="grid2">
      <div class="card">
        <p class="card-title">Customer Details (গ্রাহকের তথ্য)</p>
        <p style="margin:0 0 6px;font-size:14px;font-weight:800;color:#0f172a;">${escapeHtml(order.customerName)}</p>
        <p style="margin:3px 0;color:#334155;"><strong>Mobile:</strong> ${escapeHtml(order.customerPhone || "Walk-in")}</p>
        <p style="margin:3px 0;color:#334155;"><strong>Address:</strong> ${escapeHtml(customerAddress)}</p>
      </div>
      <div class="card">
        <p class="card-title">Order Origin &amp; Billing</p>
        <div class="kv"><span>Origin / Source:</span><span>${escapeHtml(channel.label)}</span></div>
        <div class="kv"><span>Sold By / Counter:</span><span>${escapeHtml(soldBy)}</span></div>
        <div class="kv"><span>Branch / Outlet:</span><span>${escapeHtml(branchName)}</span></div>
        <div class="kv"><span>Payment Method:</span><span>${escapeHtml(order.paymentMethod)}</span></div>
      </div>
    </div>

    <div class="tbl-wrap">
      <table>
        <thead>
          <tr>
            <th style="width:44px;text-align:center;">SL</th>
            <th style="width:110px;">PART NO</th>
            <th>PRODUCT NAME</th>
            <th style="width:95px;">BRAND</th>
            <th style="width:95px;text-align:right;">PRICE</th>
            <th style="width:54px;text-align:center;">QTY</th>
            <th style="width:105px;text-align:right;">TOTAL</th>
          </tr>
        </thead>
        <tbody>${tableRowsHtml}</tbody>
      </table>
    </div>

    <div class="summary-grid">
      <div class="card terms">
        <p class="card-title">Terms &amp; Conditions (শর্তাবলী):</p>
        <ul>
          <li>পণ্য ক্রয়ের পর কোনো প্রকার পরিবর্তন বা ওয়ারেন্টির জন্য ইনভয়েসটি সংরক্ষণ করুন।</li>
          <li>ইলেকট্রিক পার্টসের ক্ষেত্রে প্রস্তুতকারক প্রদত্ত শর্তাবলী প্রযোজ্য।</li>
          <li>যেকোনো প্রয়োজনে যোগাযোগ: <strong>${escapeHtml(branchPhone)}</strong></li>
        </ul>
        <p class="note">${escapeHtml(noteText)}</p>
      </div>

      <div class="totals">
        <div class="trow"><span>Cart Subtotal:</span><strong>${escapeHtml(fmtInvoiceBDT(order.subtotal))}</strong></div>
        <div class="trow"><span>Delivery / Shipping Fee:</span><strong>${escapeHtml(fmtInvoiceBDT(deliveryFee))}</strong></div>
        <div class="trow"><span style="color:#047857;font-weight:700;">Special Discount:</span><strong style="color:#047857;">${order.discount > 0 ? `-${escapeHtml(fmtInvoiceBDT(order.discount))}` : "৳0"}</strong></div>
        <div class="current-box"><span>Current Sale Total:</span><span>${escapeHtml(fmtInvoiceBDT(order.totalAmount))}</span></div>
        <div class="payable"><span>TOTAL PAYABLE:</span><span>${escapeHtml(fmtInvoiceBDT(order.totalAmount))}</span></div>
        <div class="trow" style="margin-top:4px;"><span>Paid Amount (পরিশোধ):</span><strong style="color:#047857;">${escapeHtml(fmtInvoiceBDT(order.paidAmount))}</strong></div>
        <div class="due-box"><span>Remaining Due (বকেয়া):</span><span>${escapeHtml(fmtInvoiceBDT(order.dueAmount))}</span></div>
      </div>
    </div>

    <div class="sigs">
      <div class="sig-line">Customer Signature</div>
      <div style="font-style:italic;color:#94a3b8;font-size:11px;">Thank you for choosing AutoLab!</div>
      <div class="sig-line">Authorized Signature</div>
    </div>
  </div>
  ${autoPrint ? "<script>window.onload = () => { window.print(); };</script>" : ""}
</body>
</html>`;

  w.document.open();
  w.document.write(html);
  w.document.close();
}

export function SalesInvoiceDialog({
  order,
  branch,
  customerAddress,
  logoUrl = "",
  products = [],
  soldBy = "Super Admin",
  onClose,
}: SalesInvoiceDialogProps) {
  const productMap = useMemo(() => {
    const map = new Map<string, AdminProduct>();
    for (const p of products) map.set(p._id, p);
    return map;
  }, [products]);

  if (!order) return null;

  const channel = CHANNEL_INFO[order.channel] ?? CHANNEL_INFO.pos;
  const ChannelIcon = channel.icon;
  const payment = getPaymentStatus(order);
  const formattedDate = fmtInvoiceTimestamp(order.createdAt);

  const branchName = branch?.name || "Main Central Outlet";
  const branchAddress =
    branch?.address || "47 Lalboru Super Market, R.N Road, Jashore";
  const branchPhone = branch?.phone || "01851644433";
  const resolvedCustomerAddress =
    customerAddress?.trim() || "Shop Counter / Local Sale";

  const rows = order.items.map((item, idx) => {
    const prod = item.productId ? productMap.get(item.productId) : undefined;
    return {
      sl: idx + 1,
      sku: prod?.sku || "-",
      title: item.title,
      brand: prod?.brand || "-",
      unitPrice: item.unitPrice,
      qty: item.qty,
      total: item.total,
    };
  });

  const deliveryFee = Math.max(
    0,
    Math.round((order.totalAmount - (order.subtotal - order.discount)) * 100) /
      100
  );

  const exchange = Math.max(
    0,
    Math.round((order.paidAmount - order.totalAmount) * 100) / 100
  );

  const noteText = `Note: POS Tender: [${channel.label} / ${channel.bnLabel} Total= ${fmtInvoiceBDT(order.totalAmount)}, Paid= ${fmtInvoiceBDT(order.paidAmount)}, Exchange= ${fmtInvoiceBDT(exchange)}, Due= ${fmtInvoiceBDT(order.dueAmount)} (${order.paymentMethod})]`;

  const triggerOutput = (autoPrint: boolean) => {
    openStandaloneInvoice({
      order,
      branchName,
      branchAddress,
      branchPhone,
      customerAddress: resolvedCustomerAddress,
      logoUrl,
      soldBy,
      rows,
      deliveryFee,
      noteText,
      autoPrint,
    });
  };

  return (
    <Dialog
      open={Boolean(order)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-[920px] w-[calc(100%-1.5rem)] max-h-[92vh] p-0 gap-0 overflow-hidden rounded-2xl border border-slate-700/40 shadow-2xl flex flex-col bg-[#EEF2F6]"
      >
        {/* Dark Modal Header Bar */}
        <div className="bg-[#0F172A] text-white px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#DC2626] flex items-center justify-center shrink-0 shadow-sm">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-sm sm:text-base font-extrabold text-white flex flex-wrap items-center gap-2">
                <span>Sales Invoice / ক্যাশ মেমো</span>
                <span className="text-xs font-mono font-bold text-rose-300">
                  #{order.orderNumber}
                </span>
              </DialogTitle>
              <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                A4 Standard Print Layout • {formattedDate}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              onClick={() => triggerOutput(true)}
              className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold h-9 px-3.5 cursor-pointer"
            >
              <Printer className="w-4 h-4 mr-1.5" />
              Print A4 Invoice
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => triggerOutput(false)}
              className="rounded-xl bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-100 hover:text-white font-bold h-9 px-3 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
              Full Page
            </Button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              className="w-8 h-8 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Slate Backdrop + White A4 Invoice Sheet */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-md p-5 sm:p-8 space-y-6 max-w-[820px] mx-auto">
            {/* Sheet Top Header */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b-2 border-[#DC2626]">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl border border-slate-200 bg-white shadow-xs p-1 flex items-center justify-center shrink-0 overflow-hidden">
                  {logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={logoUrl}
                      alt="AutoLab"
                      className="w-full h-full object-contain rounded-xl bg-black p-1"
                    />
                  ) : (
                    <div className="w-full h-full rounded-xl bg-[#0F172A] text-white font-black text-base flex items-center justify-center">
                      AL
                    </div>
                  )}
                </div>
                <div>
                  <h2 className="text-2xl font-black text-[#DC2626] leading-tight tracking-tight">
                    AutoLab
                  </h2>
                  <p className="text-xs font-bold text-slate-700 mt-0.5">
                    Automotive Parts &amp; Accessories Management
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {branchAddress} | Phone: {branchPhone}
                  </p>
                </div>
              </div>

              <div className="sm:text-right">
                <p className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-tight">
                  SALES INVOICE
                </p>
                <p className="text-xs font-mono font-extrabold text-[#DC2626] mt-0.5">
                  #{order.orderNumber}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Date:{" "}
                  <span className="font-semibold text-slate-800">
                    {formattedDate}
                  </span>
                </p>
                <span
                  className={`inline-block mt-2 px-3 py-0.5 rounded-full border text-[10px] font-extrabold tracking-wide ${payment.pillClass}`}
                >
                  {payment.label}
                </span>
              </div>
            </div>

            {/* 2-Column Metadata Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Customer Details */}
              <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-4 space-y-2">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 pb-2 border-b border-slate-200/80">
                  <User className="w-3.5 h-3.5 text-[#DC2626]" />
                  CUSTOMER DETAILS (গ্রাহকের তথ্য)
                </p>
                <p className="text-sm font-extrabold text-slate-900 pt-0.5">
                  {order.customerName}
                </p>
                <p className="text-xs text-slate-700">
                  <span className="font-bold text-slate-900">Mobile:</span>{" "}
                  {order.customerPhone || "Walk-in"}
                </p>
                <p className="text-xs text-slate-700">
                  <span className="font-bold text-slate-900">Address:</span>{" "}
                  {resolvedCustomerAddress}
                </p>
              </div>

              {/* Order Origin & Billing */}
              <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-4 space-y-2">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 pb-2 border-b border-slate-200/80">
                  <Store className="w-3.5 h-3.5 text-[#DC2626]" />
                  ORDER ORIGIN &amp; BILLING
                </p>
                <div className="space-y-1.5 text-xs pt-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Origin / Source:</span>
                    <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                      <ChannelIcon className="w-3.5 h-3.5 text-indigo-600" />
                      {channel.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Sold By / Counter:</span>
                    <span className="font-bold text-slate-900">{soldBy}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Branch / Outlet:</span>
                    <span className="font-bold text-slate-900">
                      {branchName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Payment Method:</span>
                    <span className="font-extrabold text-slate-900">
                      {order.paymentMethod}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Itemized Table */}
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-100/90 text-slate-500 uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3 text-center w-12 font-extrabold">
                        SL
                      </th>
                      <th className="py-2.5 px-3 text-left font-extrabold w-28">
                        PART NO
                      </th>
                      <th className="py-2.5 px-3 text-left font-extrabold">
                        PRODUCT NAME
                      </th>
                      <th className="py-2.5 px-3 text-left font-extrabold w-24">
                        BRAND
                      </th>
                      <th className="py-2.5 px-3 text-right font-extrabold w-24">
                        PRICE
                      </th>
                      <th className="py-2.5 px-3 text-center font-extrabold w-16">
                        QTY
                      </th>
                      <th className="py-2.5 px-3 text-right font-extrabold w-28">
                        TOTAL
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r) => (
                      <tr key={`${r.sl}-${r.sku}`} className="hover:bg-slate-50/60">
                        <td className="py-3 px-3 text-center text-slate-500">
                          {r.sl}
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-400">
                          {r.sku}
                        </td>
                        <td className="py-3 px-3 font-bold text-slate-900">
                          {r.title}
                        </td>
                        <td className="py-3 px-3 text-slate-500">{r.brand}</td>
                        <td className="py-3 px-3 text-right font-semibold tabular-nums text-slate-800">
                          {fmtInvoiceBDT(r.unitPrice)}
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-slate-900">
                          {r.qty}
                        </td>
                        <td className="py-3 px-3 text-right font-extrabold tabular-nums text-slate-900">
                          {fmtInvoiceBDT(r.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottom Summary Grid */}
            <div className="grid grid-cols-1 md:grid-cols-[1.05fr_1fr] gap-4 items-start">
              {/* Terms & Conditions */}
              <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-4 space-y-2.5">
                <p className="text-[11px] font-extrabold text-slate-900">
                  TERMS &amp; CONDITIONS (শর্তাবলী):
                </p>
                <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-700 leading-relaxed">
                  <li>
                    পণ্য ক্রয়ের পর কোনো প্রকার পরিবর্তন বা ওয়ারেন্টির জন্য ইনভয়েসটি
                    সংরক্ষণ করুন।
                  </li>
                  <li>
                    ইলেকট্রিক পার্টসের ক্ষেত্রে প্রস্তুতকারক প্রদত্ত শর্তাবলী প্রযোজ্য।
                  </li>
                  <li>
                    যেকোনো প্রয়োজনে যোগাযোগ:{" "}
                    <span className="font-bold text-slate-900">
                      {branchPhone}
                    </span>
                  </li>
                </ul>
                <p className="pt-2.5 border-t border-slate-200/80 text-[10.5px] italic text-slate-500 leading-relaxed">
                  {noteText}
                </p>
              </div>

              {/* Totals Card */}
              <div className="rounded-xl bg-white border border-slate-200/90 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Cart Subtotal:</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {fmtInvoiceBDT(order.subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">
                    Delivery / Shipping Fee:
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {fmtInvoiceBDT(deliveryFee)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-700">
                    Special Discount:
                  </span>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    {order.discount > 0
                      ? `-${fmtInvoiceBDT(order.discount)}`
                      : "৳0"}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-slate-100 border border-slate-200/80 px-3 py-2 my-1">
                  <span className="font-extrabold text-slate-900">
                    Current Sale Total:
                  </span>
                  <span className="font-extrabold text-slate-900 tabular-nums">
                    {fmtInvoiceBDT(order.totalAmount)}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t-2 border-slate-900">
                  <span className="text-sm sm:text-base font-black text-[#DC2626]">
                    TOTAL PAYABLE:
                  </span>
                  <span className="text-sm sm:text-base font-black text-[#DC2626] tabular-nums">
                    {fmtInvoiceBDT(order.totalAmount)}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-slate-600 font-semibold">
                    Paid Amount (পরিশোধ):
                  </span>
                  <span className="font-extrabold text-emerald-700 tabular-nums">
                    {fmtInvoiceBDT(order.paidAmount)}
                  </span>
                </div>

                <div
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 font-extrabold ${
                    order.dueAmount > 0
                      ? "bg-rose-50 border-rose-200 text-[#DC2626]"
                      : "bg-emerald-50 border-emerald-200 text-emerald-700"
                  }`}
                >
                  <span>Remaining Due (বকেয়া):</span>
                  <span className="tabular-nums">
                    {fmtInvoiceBDT(order.dueAmount)}
                  </span>
                </div>
              </div>
            </div>

            {/* Signature Footer */}
            <div className="pt-10 mt-4 border-t border-slate-200 flex flex-wrap items-end justify-between gap-4">
              <div className="w-40 text-center border-t border-dashed border-slate-400 pt-1.5 text-[11px] font-bold text-slate-700">
                Customer Signature
              </div>
              <p className="text-[11px] italic text-slate-400">
                Thank you for choosing AutoLab!
              </p>
              <div className="w-40 text-center border-t border-dashed border-slate-400 pt-1.5 text-[11px] font-bold text-slate-700">
                Authorized Signature
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Modal Footer */}
        <div className="bg-white border-t border-slate-200 px-5 py-3 flex items-center justify-end gap-2.5 shrink-0">
          <Button
            type="button"
            onClick={() => triggerOutput(true)}
            className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold h-10 px-5 cursor-pointer"
          >
            <Printer className="w-4 h-4 mr-1.5" />
            Print Invoice
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="rounded-xl bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800 font-bold h-10 px-5 cursor-pointer"
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
