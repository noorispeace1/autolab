"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Minus,
  Plus,
  ShoppingBag,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useStore } from "@/context/store-context";
import { resolveImageUrl } from "@/lib/image-utils";
import type { Product } from "@/types/catalog";

interface FlashDealsProps {
  products: Product[];
}

export function FlashDeals({ products }: FlashDealsProps) {
  const { addItem, setIsCartOpen, lang } = useStore();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [timer, setTimer] = useState({
    hours: "08",
    minutes: "44",
    seconds: "59",
  });

  useEffect(() => {
    const target = Date.now() + (8 * 3600 + 45 * 60) * 1000;
    const interval = setInterval(() => {
      const diff = Math.max(0, target - Date.now());
      const h = Math.floor((diff / 3600000) % 24);
      const m = Math.floor((diff / 60000) % 60);
      const s = Math.floor((diff / 1000) % 60);
      setTimer({
        hours: String(h).padStart(2, "0"),
        minutes: String(m).padStart(2, "0"),
        seconds: String(s).padStart(2, "0"),
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const getQty = (id: string) => quantities[id] ?? 1;
  const setQty = (id: string, next: number, max = 20) => {
    setQuantities((prev) => ({
      ...prev,
      [id]: Math.max(1, Math.min(max, next)),
    }));
  };

  const scrollTrack = (dir: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: dir === "left" ? -280 : 280,
      behavior: "smooth",
    });
  };

  if (!products.length) return null;

  return (
    <section id="flash-deals" aria-label="Flash Deals">
      <div className="bg-gradient-to-r from-red-50/75 via-white to-red-50/50 rounded-2xl border border-red-100 p-3.5 sm:p-6 shadow-2xs">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 mb-4 sm:mb-5 pb-3 border-b border-red-100/80">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-red-600 flex items-center justify-center text-white shadow-md shadow-red-500/20 shrink-0">
              <Zap className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-xl md:text-2xl font-black text-neutral-900 tracking-tight truncate">
                  {lang === "bn" ? "⚡ ফ্ল্যাশ ডিলস" : "⚡ Flash Deals"}
                </h2>
                <Badge className="bg-red-600 text-white text-[10px] font-bold uppercase tracking-wider px-1.5 sm:px-2 shrink-0">
                  Live
                </Badge>
              </div>
              <p className="text-[11px] sm:text-sm text-neutral-600 mt-0.5 line-clamp-1">
                {lang === "bn"
                  ? "সীমিত সময়ের অফার — স্টক শেষ হওয়ার আগেই অর্ডার করুন!"
                  : "Limited time offers — grab genuine parts before stock runs out!"}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2">
            {/* Countdown */}
            <div className="flex items-center gap-1.5 bg-white border border-red-200 rounded-xl px-2.5 py-1.5 shadow-2xs">
              <Clock className="w-3.5 h-3.5 text-red-600" />
              <span className="text-[11px] font-semibold text-neutral-600">
                {lang === "bn" ? "বাকি:" : "Ends in:"}
              </span>
              <div className="flex items-center gap-0.5 font-mono text-xs font-bold text-red-600">
                <span className="bg-red-600 text-white px-1.5 py-0.5 rounded text-[11px]">
                  {timer.hours}
                </span>
                <span>:</span>
                <span className="bg-red-600 text-white px-1.5 py-0.5 rounded text-[11px]">
                  {timer.minutes}
                </span>
                <span>:</span>
                <span className="bg-red-600 text-white px-1.5 py-0.5 rounded text-[11px]">
                  {timer.seconds}
                </span>
              </div>
            </div>

            {/* Carousel Controls (Visible on mobile & desktop) */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollTrack("left")}
                aria-label="Previous deals"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white hover:bg-red-50 text-neutral-700 hover:text-red-600 border border-neutral-200 hover:border-red-300 flex items-center justify-center transition cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollTrack("right")}
                aria-label="Next deals"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white hover:bg-red-50 text-neutral-700 hover:text-red-600 border border-neutral-200 hover:border-red-300 flex items-center justify-center transition cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Horizontal Deals Cards */}
        <div
          ref={scrollRef}
          className="flex gap-2.5 sm:gap-3.5 overflow-x-auto scroll-smooth snap-x snap-mandatory no-scrollbar pb-1"
        >
          {products.slice(0, 8).map((product) => {
            const qty = getQty(product._id);
            const stock = product.stock ?? 12;
            const thumb =
              resolveImageUrl(product.image) ||
              resolveImageUrl(product.images?.[0]);
            const compare = product.compareAtPrice ?? 0;
            const discount =
              compare > product.price
                ? Math.round(((compare - product.price) / compare) * 100)
                : 0;

            return (
              <div
                key={product._id}
                className="snap-start group bg-white rounded-2xl border border-neutral-200 hover:border-red-300 hover:shadow-lg transition-all duration-300 w-[195px] sm:w-[240px] lg:w-[250px] shrink-0 flex flex-col p-2.5 sm:p-3"
              >
                <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-neutral-50 border border-neutral-100 mb-2.5">
                  {discount > 0 ? (
                    <span className="absolute top-2 left-2 bg-red-600 text-white px-2 py-0.5 rounded-full text-[10px] font-extrabold z-10 flex items-center gap-0.5 shadow-xs">
                      <Zap className="w-2.5 h-2.5 fill-white" />
                      {discount}% OFF
                    </span>
                  ) : null}
                  {thumb ? (
                    <Image
                      src={thumb}
                      alt={product.title}
                      fill
                      sizes="240px"
                      className="object-contain p-2.5 group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : null}
                </div>

                <h3
                  title={product.title}
                  className="text-xs sm:text-sm font-semibold text-neutral-800 group-hover:text-red-600 line-clamp-2 min-h-[2.5rem] leading-snug mb-1.5 transition-colors"
                >
                  {product.title}
                </h3>

                <div className="flex items-baseline gap-2 mb-2.5">
                  <span className="text-base sm:text-lg font-black text-red-600">
                    ৳{Math.round(product.price * qty).toLocaleString("en-BD")}
                  </span>
                  {compare > product.price ? (
                    <span className="text-xs text-neutral-400 line-through">
                      ৳{Math.round(compare * qty).toLocaleString("en-BD")}
                    </span>
                  ) : null}
                </div>

                <div className="mt-auto space-y-2 pt-2 border-t border-neutral-100">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-emerald-600">
                      {lang === "bn" ? "স্টকে আছে" : "In Stock"}
                    </span>
                    <div className="flex items-center gap-0.5 bg-neutral-100 rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => setQty(product._id, qty - 1, stock)}
                        disabled={qty <= 1}
                        aria-label="Decrease quantity"
                        className="w-5 h-5 rounded bg-white text-neutral-800 shadow-2xs flex items-center justify-center disabled:opacity-40 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-5 text-center text-xs font-bold text-neutral-900">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQty(product._id, qty + 1, stock)}
                        disabled={qty >= stock}
                        aria-label="Increase quantity"
                        className="w-5 h-5 rounded bg-white text-neutral-800 shadow-2xs flex items-center justify-center disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <Button
                      size="sm"
                      onClick={() =>
                        addItem({
                          _id: product._id,
                          title: product.title,
                          slug: product.slug,
                          price: product.price,
                          image: thumb,
                          quantity: qty,
                        })
                      }
                      className="bg-neutral-900 hover:bg-black text-white rounded-xl text-xs font-semibold h-8 cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 mr-1" />
                      {lang === "bn" ? "ব্যাগে" : "Add"}
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        addItem({
                          _id: product._id,
                          title: product.title,
                          slug: product.slug,
                          price: product.price,
                          image: thumb,
                          quantity: qty,
                        });
                        setIsCartOpen(true);
                      }}
                      className="bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold h-8 cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5 mr-1 fill-white" />
                      {lang === "bn" ? "কিনুন" : "Buy"}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
