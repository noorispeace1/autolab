"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Barcode as BarcodeIcon,
  Check,
  Eye,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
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

interface BarcodeManagementViewProps {
  branchId: string;
}

interface BarcodeQueueItem {
  id: string;
  title: string;
  brand: string;
  sku: string;
  barcodeValue: string;
  mrp: number;
  stock: number;
  copies: number;
}

const PAPER_SIZES = [
  { key: "thermal", label: "Single Roll (থার্মাল)", display: "Thermal Roll" },
  { key: "a4", label: "A4 Sheet", display: "A4 Sheet" },
  { key: "letter", label: "Letter", display: "Letter" },
  { key: "a5", label: "A5", display: "A5" },
  { key: "pos80", label: "POS 80mm", display: "POS 80mm" },
] as const;

const STICKER_SIZES = [
  { key: "38x25", label: "38×25mm (Default)", display: "38mm × 25mm" },
  { key: "40x30", label: "40×30mm", display: "40mm × 30mm" },
  { key: "50x25", label: "50×25mm", display: "50mm × 25mm" },
  { key: "50x30", label: "50×30mm", display: "50mm × 30mm" },
  { key: "60x40", label: "60×40mm", display: "60mm × 40mm" },
] as const;

const fmtBDT = (v: number) =>
  `৳${Number(v || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

function BarcodeSvg({ value }: { value: string }) {
  const safe = value || "000000";
  const bars = useMemo(() => {
    const out: Array<{ x: number; w: number }> = [];
    let x = 2;
    for (let i = 0; i < safe.length; i++) {
      const code = safe.charCodeAt(i);
      const w1 = (code % 2) + 1;
      const g1 = ((code >> 1) % 2) + 1;
      const w2 = ((code >> 2) % 2) + 1;
      const g2 = ((code >> 3) % 2) + 1;
      out.push({ x, w: w1 });
      x += w1 + g1;
      out.push({ x, w: w2 });
      x += w2 + g2;
    }
    return { out, totalWidth: Math.max(x + 2, 60) };
  }, [safe]);

  return (
    <svg
      viewBox={`0 0 ${bars.totalWidth} 28`}
      className="w-full h-7"
      preserveAspectRatio="none"
      aria-label={`Barcode ${safe}`}
    >
      {bars.out.map((b, idx) => (
        <rect key={idx} x={b.x} y={0} width={b.w} height={28} fill="#0f172a" />
      ))}
    </svg>
  );
}

export function BarcodeManagementView({
  branchId,
}: BarcodeManagementViewProps) {
  const [paperSize, setPaperSize] =
    useState<(typeof PAPER_SIZES)[number]["key"]>("thermal");
  const [stickerSize, setStickerSize] =
    useState<(typeof STICKER_SIZES)[number]["key"]>("38x25");
  const [tableSearch, setTableSearch] = useState("");

  // Queue state
  const [queue, setQueue] = useState<BarcodeQueueItem[]>([]);
  const [selectedQueueIds, setSelectedQueueIds] = useState<
    Record<string, boolean>
  >({});

  // Select Products Modal
  const [selectModalOpen, setSelectModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<"catalog" | "custom">("catalog");
  const [modalSearch, setModalSearch] = useState("");
  const [modalCategory, setModalCategory] = useState("ALL");
  const [pickedProductIds, setPickedProductIds] = useState<
    Record<string, boolean>
  >({});

  // Custom Barcode Form
  const [customTitle, setCustomTitle] = useState("");
  const [customBrand, setCustomBrand] = useState("");
  const [customCode, setCustomCode] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [customCopies, setCustomCopies] = useState("1");

  // Print Preview Modal
  const [previewOpen, setPreviewOpen] = useState(false);

  const productsQuery = useQuery({
    queryKey: ["admin", "products", branchId],
    queryFn: () => adminApi.getProducts(branchId),
  });

  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set).sort();
  }, [products]);

  const matchingModalProducts = useMemo(() => {
    const q = modalSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (modalCategory !== "ALL" && p.category !== modalCategory) return false;
      if (q) {
        return (
          p.title.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, modalSearch, modalCategory]);

  const filteredQueue = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return queue;
    return queue.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.barcodeValue.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q)
    );
  }, [queue, tableSearch]);

  const totalStickers = useMemo(
    () => queue.reduce((s, item) => s + item.copies, 0),
    [queue]
  );

  const selectedCount = useMemo(
    () => queue.filter((i) => selectedQueueIds[i.id]).length,
    [queue, selectedQueueIds]
  );

  const pickedCount = Object.values(pickedProductIds).filter(Boolean).length;
  const activePaperMeta =
    PAPER_SIZES.find((p) => p.key === paperSize) ?? PAPER_SIZES[0];
  const activeStickerMeta =
    STICKER_SIZES.find((s) => s.key === stickerSize) ?? STICKER_SIZES[0];

  const handleAddPickedToQueue = (openPrintAfter = false) => {
    if (modalTab === "custom") {
      if (!customTitle.trim() || !customCode.trim()) {
        toast.error("Item name and barcode value are required");
        return;
      }
      const newItem: BarcodeQueueItem = {
        id: `custom-${Date.now()}`,
        title: customTitle.trim(),
        brand: customBrand.trim() || "AutoLab",
        sku: customCode.trim(),
        barcodeValue: customCode.trim(),
        mrp: Number(customPrice || 0),
        stock: Math.max(1, Number(customCopies || 1)),
        copies: Math.max(1, Number(customCopies || 1)),
      };
      setQueue((prev) => [newItem, ...prev]);
      setSelectedQueueIds((prev) => ({ ...prev, [newItem.id]: true }));
      setCustomTitle("");
      setCustomBrand("");
      setCustomCode("");
      setCustomPrice("");
      setCustomCopies("1");
      setSelectModalOpen(false);
      toast.success("Custom barcode added to queue");
      if (openPrintAfter) setPreviewOpen(true);
      return;
    }

    const picked = products.filter((p) => pickedProductIds[p._id]);
    if (picked.length === 0) {
      toast.error("Select at least one product");
      return;
    }
    setQueue((prev) => {
      const next = [...prev];
      for (const p of picked) {
        const exists = next.find((i) => i.id === p._id);
        if (!exists) {
          next.push({
            id: p._id,
            title: p.title,
            brand: p.brand || "Generic",
            sku: p.sku,
            barcodeValue: p.sku,
            mrp: p.sellingPrice,
            stock: p.stock,
            copies: Math.max(1, p.stock || 1),
          });
        }
      }
      return next;
    });
    setSelectedQueueIds((prev) => {
      const next = { ...prev };
      for (const p of picked) next[p._id] = true;
      return next;
    });
    setPickedProductIds({});
    setSelectModalOpen(false);
    toast.success(`Added ${picked.length} product(s) to barcode list`);
    if (openPrintAfter) setPreviewOpen(true);
  };

  const handleSetAllCopiesToStock = () => {
    setQueue((prev) =>
      prev.map((item) => ({ ...item, copies: Math.max(1, item.stock || 1) }))
    );
    toast.success("Updated all copies to match stock");
  };

  const handleSetAllCopiesToOne = () => {
    setQueue((prev) => prev.map((item) => ({ ...item, copies: 1 })));
    toast.success("Updated all copies to 1");
  };

  const handleDeleteSelected = () => {
    setQueue((prev) => prev.filter((item) => !selectedQueueIds[item.id]));
    setSelectedQueueIds({});
    toast.info("Removed selected items from queue");
  };

  const printLabels = useMemo(() => {
    const labels: BarcodeQueueItem[] = [];
    for (const item of queue) {
      for (let i = 0; i < item.copies; i++) {
        labels.push(item);
      }
    }
    return labels;
  }, [queue]);

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-[#7F1D1D] text-white flex items-center justify-center shrink-0">
            <BarcodeIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight">
                Barcode System &amp; Label Printer
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                Paper: {activePaperMeta.display} | Sticker:{" "}
                {activeStickerMeta.display}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Select products, create barcodes to the list, choose paper size
              &amp; sticker size, and print labels.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setSelectModalOpen(true)}
            className="h-10 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm shadow-red-500/20 cursor-pointer transition"
          >
            <Plus className="w-4 h-4" />
            <span>+ Create Barcode (পণ্য থেকে বারকোড তৈরি)</span>
          </button>

          <button
            type="button"
            disabled={totalStickers === 0}
            onClick={() => setPreviewOpen(true)}
            className="h-10 px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition"
          >
            <Printer className="w-4 h-4" />
            <span>Print Labels ({totalStickers})</span>
          </button>
        </div>
      </section>

      {/* Paper & Sticker Size Bar */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-slate-600">Paper Size (কাগজ):</span>
            {PAPER_SIZES.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setPaperSize(p.key)}
                className={`h-8 px-2.5 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                  paperSize === p.key
                    ? "bg-[#DC2626] text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-slate-600">Sticker (স্টিকার):</span>
            {STICKER_SIZES.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setStickerSize(s.key)}
                className={`h-8 px-2.5 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                  stickerSize === s.key
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={totalStickers === 0}
          onClick={() => setPreviewOpen(true)}
          className="h-9 px-3.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:bg-slate-300 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Open Print Preview Modal (প্রিন্ট প্রিভিউ)</span>
        </button>
      </section>

      {/* Barcode List Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <BarcodeIcon className="w-4 h-4 text-[#DC2626]" />
            <h3 className="text-sm font-extrabold text-slate-900">
              Barcode List (তৈরিকৃত বারকোড তালিকা)
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
              {queue.length} items ({totalStickers} stickers)
            </span>
            {selectedCount > 0 ? (
              <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[#DC2626] text-[10px] font-bold">
                {selectedCount} selected
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Filter table by Part No, Name, SKU..."
                className="h-8 pl-8 pr-3 w-56 rounded-lg border border-slate-200 bg-slate-50/50 text-xs focus:outline-none focus:border-red-400"
              />
            </div>

            {queue.length > 0 ? (
              <>
                <button
                  type="button"
                  onClick={handleSetAllCopiesToStock}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  Copies = Stock
                </button>
                <button
                  type="button"
                  onClick={handleSetAllCopiesToOne}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  All Copies = 1
                </button>
                <button
                  type="button"
                  aria-label="Delete selected"
                  disabled={selectedCount === 0}
                  onClick={handleDeleteSelected}
                  className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-rose-50 hover:text-[#DC2626] text-slate-500 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            ) : null}
          </div>
        </div>

        {queue.length === 0 ? (
          <div className="py-16 px-4 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 border border-rose-100 text-[#DC2626] flex items-center justify-center">
              <BarcodeIcon className="w-7 h-7" />
            </div>
            <p className="text-sm font-extrabold text-slate-800">
              বারকোড তালিকা খালি (No Barcodes Found)
            </p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              প্রোডাক্ট সিলেক্ট করে নতুন বারকোড তৈরি করতে &ldquo;+ Create
              Barcode&rdquo; বাটনে ক্লিক করুন। তৈরি হওয়া বারকোড এই তালিকায় জমা
              হবে এবং {activeStickerMeta.display} পেপারে প্রিন্ট করা যাবে।
            </p>
            <button
              type="button"
              onClick={() => setSelectModalOpen(true)}
              className="h-10 px-5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm shadow-red-500/20 cursor-pointer transition"
            >
              <Plus className="w-4 h-4" />
              <span>+ Create Barcodes from Products</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead className="bg-slate-50 border-b border-slate-200/80">
                <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      checked={
                        filteredQueue.length > 0 &&
                        filteredQueue.every((i) => selectedQueueIds[i.id])
                      }
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const next: Record<string, boolean> = {};
                        for (const i of filteredQueue) next[i.id] = checked;
                        setSelectedQueueIds(next);
                      }}
                      className="w-4 h-4 accent-[#DC2626] cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-2.5">
                    {activeStickerMeta.display.toUpperCase()} BARCODE PREVIEW
                  </th>
                  <th className="py-3 px-2.5">Item Name &amp; Brand</th>
                  <th className="py-3 px-2.5">Part No</th>
                  <th className="py-3 px-2.5">Barcode Value</th>
                  <th className="py-3 px-2.5 text-right">MRP (৳)</th>
                  <th className="py-3 px-2.5 text-center">Stock</th>
                  <th className="py-3 px-2.5 text-center">
                    Copies (কপি সংখ্যা)
                  </th>
                  <th className="py-3 pl-2.5 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredQueue.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pl-4 pr-2">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedQueueIds[item.id])}
                        onChange={(e) =>
                          setSelectedQueueIds((prev) => ({
                            ...prev,
                            [item.id]: e.target.checked,
                          }))
                        }
                        className="w-4 h-4 accent-[#DC2626] cursor-pointer"
                      />
                    </td>
                    <td className="py-3 px-2.5">
                      <div className="w-32 rounded-lg border border-slate-200 bg-white px-2 py-1 text-center">
                        <p className="text-[7px] font-black text-slate-900 truncate">
                          AUTOLAB
                        </p>
                        <BarcodeSvg value={item.barcodeValue} />
                        <p className="text-[7px] font-mono text-slate-600 truncate">
                          {item.barcodeValue} • MRP: {fmtBDT(item.mrp)}
                        </p>
                      </div>
                    </td>
                    <td className="py-3 px-2.5">
                      <p className="font-bold text-slate-900 uppercase">
                        {item.title}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Brand: {item.brand}
                      </p>
                    </td>
                    <td className="py-3 px-2.5">
                      <span className="px-2 py-0.5 rounded-md border border-blue-200 bg-blue-50 text-blue-700 font-mono text-[11px] font-bold">
                        {item.sku}
                      </span>
                    </td>
                    <td className="py-3 px-2.5 font-mono font-bold text-slate-700">
                      {item.barcodeValue}
                    </td>
                    <td className="py-3 px-2.5 text-right font-extrabold text-[#DC2626] tabular-nums">
                      {fmtBDT(item.mrp)}
                    </td>
                    <td className="py-3 px-2.5 text-center">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                        {item.stock}
                      </span>
                    </td>
                    <td className="py-3 px-2.5">
                      <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
                        <button
                          type="button"
                          onClick={() =>
                            setQueue((prev) =>
                              prev.map((q) =>
                                q.id === item.id
                                  ? { ...q, copies: Math.max(1, q.copies - 1) }
                                  : q
                              )
                            )
                          }
                          className="w-7 h-7 flex items-center justify-center hover:bg-slate-100 cursor-pointer font-bold"
                        >
                          -
                        </button>
                        <span className="w-9 text-center font-extrabold tabular-nums">
                          {item.copies}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setQueue((prev) =>
                              prev.map((q) =>
                                q.id === item.id
                                  ? { ...q, copies: q.copies + 1 }
                                  : q
                              )
                            )
                          }
                          className="w-7 h-7 flex items-center justify-center hover:bg-slate-100 cursor-pointer font-bold"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className="py-3 pl-2.5 pr-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title="Print preview"
                          onClick={() => setPreviewOpen(true)}
                          className="w-8 h-8 rounded-lg border border-rose-200 bg-rose-50 text-[#DC2626] flex items-center justify-center cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Remove from list"
                          onClick={() =>
                            setQueue((prev) =>
                              prev.filter((q) => q.id !== item.id)
                            )
                          }
                          className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-rose-50 hover:text-[#DC2626] text-slate-500 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Select Products Modal */}
      <Dialog open={selectModalOpen} onOpenChange={setSelectModalOpen}>
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-[880px] w-[96vw] p-0 gap-0 rounded-2xl overflow-hidden max-h-[90vh] flex flex-col"
        >
          {/* Dark Header */}
          <div className="bg-[#0F172A] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#DC2626] flex items-center justify-center shrink-0">
                <BarcodeIcon className="w-5 h-5 text-white" />
              </div>
              <div>
                <DialogTitle className="text-sm sm:text-base font-extrabold text-white">
                  Select Products to Create Barcodes (পণ্য থেকে বারকোড তৈরি)
                </DialogTitle>
                <DialogDescription className="text-[11px] text-slate-300">
                  Select products from the list below and click &ldquo;Create
                  Barcode&rdquo; to add them to the queue for{" "}
                  {activeStickerMeta.display} printing.
                </DialogDescription>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectModalOpen(false)}
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tabs */}
          <div className="px-5 pt-4 pb-3 border-b border-slate-100 bg-white grid grid-cols-2 gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setModalTab("catalog")}
              className={`h-10 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                modalTab === "catalog"
                  ? "border-slate-900 bg-white text-slate-900 shadow-xs"
                  : "border-slate-200 bg-slate-50 text-slate-500"
              }`}
            >
              <BarcodeIcon className="w-3.5 h-3.5 text-[#DC2626]" />
              Product Catalog List (পণ্য তালিকা থেকে নির্বাচন)
            </button>
            <button
              type="button"
              onClick={() => setModalTab("custom")}
              className={`h-10 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                modalTab === "custom"
                  ? "border-purple-600 bg-purple-50 text-purple-700"
                  : "border-slate-200 bg-slate-50 text-slate-500"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-purple-600" />
              Custom Item / Freeform (কাস্টম বারকোড তৈরি)
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5 bg-white space-y-3">
            {modalTab === "catalog" ? (
              <>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      value={modalSearch}
                      onChange={(e) => setModalSearch(e.target.value)}
                      placeholder="Search product by Part Number, Name, Brand, SKU..."
                      className="pl-9 h-10 rounded-xl border-red-300 focus-visible:border-red-500"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const next: Record<string, boolean> = {
                        ...pickedProductIds,
                      };
                      for (const p of matchingModalProducts) next[p._id] = true;
                      setPickedProductIds(next);
                    }}
                    className="h-10 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Select All Matching
                  </Button>
                </div>

                {/* Category Filter Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setModalCategory("ALL")}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                      modalCategory === "ALL"
                        ? "bg-[#DC2626] text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    All Categories
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setModalCategory(cat)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                        modalCategory === cat
                          ? "bg-[#DC2626] text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="rounded-xl border border-slate-200 overflow-hidden max-h-[300px] overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                      <tr className="text-[10px] font-extrabold uppercase text-slate-500">
                        <th className="py-2.5 pl-3 pr-2 w-10">
                          <input
                            type="checkbox"
                            checked={
                              matchingModalProducts.length > 0 &&
                              matchingModalProducts.every(
                                (p) => pickedProductIds[p._id]
                              )
                            }
                            onChange={(e) => {
                              const checked = e.target.checked;
                              const next: Record<string, boolean> = {};
                              for (const p of matchingModalProducts) {
                                next[p._id] = checked;
                              }
                              setPickedProductIds(next);
                            }}
                            className="w-4 h-4 accent-[#DC2626] cursor-pointer"
                          />
                        </th>
                        <th className="py-2.5 px-2">
                          Product Name &amp; Brand
                        </th>
                        <th className="py-2.5 px-2">Part No (পার্ট নং)</th>
                        <th className="py-2.5 pl-2 pr-3">Barcode Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {matchingModalProducts.map((p) => (
                        <tr
                          key={p._id}
                          onClick={() =>
                            setPickedProductIds((prev) => ({
                              ...prev,
                              [p._id]: !prev[p._id],
                            }))
                          }
                          className="hover:bg-slate-50 cursor-pointer"
                        >
                          <td className="py-2.5 pl-3 pr-2">
                            <input
                              type="checkbox"
                              checked={Boolean(pickedProductIds[p._id])}
                              onChange={() => {}}
                              className="w-4 h-4 accent-[#DC2626] cursor-pointer"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <p className="font-bold text-slate-900 uppercase">
                              {p.title}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              {p.brand}
                            </p>
                          </td>
                          <td className="py-2.5 px-2">
                            <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-700 font-mono text-[11px] font-bold">
                              {p.sku}
                            </span>
                          </td>
                          <td className="py-2.5 pl-2 pr-3">
                            <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[11px] font-bold text-slate-700">
                              {p.sku}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Item Name *
                  </label>
                  <Input
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="e.g. Universal Brake Cable"
                    className="h-10 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Brand
                  </label>
                  <Input
                    value={customBrand}
                    onChange={(e) => setCustomBrand(e.target.value)}
                    placeholder="e.g. AutoLab"
                    className="h-10 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Barcode / Part No *
                  </label>
                  <Input
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value)}
                    placeholder="e.g. AL-90452"
                    className="h-10 rounded-xl font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">
                      MRP (৳)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      value={customPrice}
                      onChange={(e) => setCustomPrice(e.target.value)}
                      placeholder="450"
                      className="h-10 rounded-xl"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">
                      Copies
                    </label>
                    <Input
                      type="number"
                      min={1}
                      value={customCopies}
                      onChange={(e) => setCustomCopies(e.target.value)}
                      className="h-10 rounded-xl font-bold"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Modal Footer */}
          <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
            <span className="text-slate-600">
              Selected:{" "}
              <strong className="text-[#DC2626]">
                {modalTab === "custom" ? 1 : pickedCount}
              </strong>{" "}
              product(s)
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectModalOpen(false)}
                className="rounded-xl cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => handleAddPickedToQueue(false)}
                className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                Create Barcodes (Add)
              </Button>
              <Button
                type="button"
                onClick={() => handleAddPickedToQueue(true)}
                className="rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Create &amp; Open Print Modal
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Print Preview Modal */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="sm:max-w-[780px] w-[96vw] max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-extrabold">
              <Printer className="w-4 h-4 text-[#DC2626]" />
              Print Preview — {printLabels.length} Sticker(s)
            </DialogTitle>
            <DialogDescription className="text-xs">
              Paper: {activePaperMeta.display} • Sticker:{" "}
              {activeStickerMeta.display}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 py-2">
            {printLabels.map((label, idx) => (
              <div
                key={`${label.id}-${idx}`}
                className="rounded-lg border border-slate-300 bg-white p-2 text-center space-y-1"
              >
                <p className="text-[9px] font-black text-slate-900 truncate">
                  AUTOLAB
                </p>
                <p className="text-[8px] text-slate-600 truncate">
                  {label.title}
                </p>
                <BarcodeSvg value={label.barcodeValue} />
                <p className="text-[8px] font-mono font-bold text-slate-800">
                  {label.barcodeValue}
                </p>
                <p className="text-[9px] font-black text-[#DC2626]">
                  MRP: {fmtBDT(label.mrp)}
                </p>
              </div>
            ))}
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPreviewOpen(false)}
              className="rounded-xl cursor-pointer"
            >
              Close
            </Button>
            <Button
              type="button"
              onClick={() => window.print()}
              className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              Print Now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
