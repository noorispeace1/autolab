"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { useStore } from "@/context/store-context";
import { resolveImageUrl } from "@/lib/image-utils";
import type { Category } from "@/types/catalog";

interface CategoryShowcaseProps {
  categories: Category[];
  selectedCategory?: string;
}

export function CategoryShowcase({
  categories,
  selectedCategory,
}: CategoryShowcaseProps) {
  const { lang } = useStore();
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const mainCategories = useMemo(
    () =>
      categories.filter(
        (c) => c.status === "ACTIVE" && (c.level === 0 || !c.parentId)
      ),
    [categories]
  );

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 8);
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(updateScrollState);
    window.addEventListener("resize", updateScrollState, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [updateScrollState, mainCategories.length]);

  const scrollByDir = (dir: "left" | "right") => {
    const el = trackRef.current;
    if (!el) return;
    const step = 280;
    el.scrollBy({
      left: dir === "left" ? -step : step,
      behavior: "smooth",
    });
  };

  return (
    <section
      id="categories"
      aria-label="Shop by Categories"
      className="relative rounded-2xl border border-neutral-200/90 bg-white shadow-2xs p-3.5 sm:p-5"
    >
      {/* Section Header */}
      <div className="mb-3.5 sm:mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <Sparkles className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-red-600 shrink-0" />
          <h2 className="text-sm sm:text-lg font-semibold text-red-600 truncate">
            {lang === "bn" ? "ক্যাটাগরি অনুযায়ী শপ করুন" : "Shop by Categories"}
          </h2>
        </div>

        <Link
          href={selectedCategory ? "/#categories" : "/#featured"}
          className="inline-flex items-center gap-0.5 sm:gap-1 text-xs sm:text-sm font-medium text-red-600 hover:text-red-700 transition shrink-0"
        >
          <span>
            {selectedCategory
              ? lang === "bn"
                ? "রিসেট"
                : "Reset Filter"
              : lang === "bn"
                ? "সব দেখুন"
                : "View All"}
          </span>
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Mobile Compact 3-Column Grid */}
      <div className="grid grid-cols-3 gap-2 sm:hidden">
        {mainCategories.map((cat) => {
          const thumb = resolveImageUrl(cat.images?.[0]);
          const isSelected = selectedCategory === cat.slug;
          return (
            <Link
              key={cat._id}
              href={`/?category=${encodeURIComponent(cat.slug)}#featured`}
              className={`group flex flex-col items-center rounded-xl border p-2 transition-all active:scale-95 ${
                isSelected
                  ? "border-red-500 bg-red-50/40 shadow-xs"
                  : "border-neutral-200 bg-white hover:border-red-400"
              }`}
            >
              <div className="relative w-full aspect-square rounded-lg bg-neutral-50 border border-neutral-100 overflow-hidden flex items-center justify-center">
                {thumb ? (
                  <Image
                    src={thumb}
                    alt={cat.title}
                    fill
                    sizes="96px"
                    className="object-contain p-1.5 group-hover:scale-105 transition-transform"
                  />
                ) : (
                  <ShoppingBag className="w-5 h-5 text-red-600" />
                )}
              </div>
              <span className="mt-1.5 text-[10px] font-semibold text-neutral-700 text-center leading-tight line-clamp-2 group-hover:text-red-600">
                {cat.title}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Tablet & Desktop Horizontal Card Strip */}
      <div className="hidden sm:block relative">
        {canScrollLeft ? (
          <button
            type="button"
            onClick={() => scrollByDir("left")}
            aria-label="Scroll categories left"
            className="absolute left-1 top-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full border border-neutral-200 bg-white shadow-md flex items-center justify-center text-red-600 hover:bg-red-50 transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        ) : null}

        {canScrollRight ? (
          <button
            type="button"
            onClick={() => scrollByDir("right")}
            aria-label="Scroll categories right"
            className="absolute right-1 top-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full border border-neutral-200 bg-white shadow-md flex items-center justify-center text-red-600 hover:bg-red-50 transition cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : null}

        <div
          ref={trackRef}
          onScroll={updateScrollState}
          className="overflow-x-auto scroll-smooth no-scrollbar pb-1"
        >
          <div className="flex gap-3.5 min-w-max">
            {mainCategories.map((cat) => {
              const thumb = resolveImageUrl(cat.images?.[0]);
              const isSelected = selectedCategory === cat.slug;

              return (
                <Link
                  key={cat._id}
                  href={`/?category=${encodeURIComponent(cat.slug)}#featured`}
                  className={`w-[126px] md:w-[134px] lg:w-[140px] h-[176px] lg:h-[188px] shrink-0 rounded-2xl border bg-white transition-all duration-200 hover:border-red-500 hover:shadow-md group flex flex-col p-2.5 ${
                    isSelected
                      ? "border-red-500 ring-2 ring-red-500/15 shadow-xs"
                      : "border-neutral-200/90"
                  }`}
                >
                  <div className="relative w-full aspect-square overflow-hidden rounded-xl bg-neutral-50/90 flex items-center justify-center border border-neutral-100">
                    {thumb ? (
                      <Image
                        src={thumb}
                        alt={cat.title}
                        fill
                        sizes="130px"
                        className="object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <ShoppingBag className="w-6 h-6 text-red-600" />
                    )}
                  </div>
                  <p className="mt-2.5 px-1 text-center text-[11px] lg:text-xs font-semibold leading-snug text-neutral-700 group-hover:text-red-600 line-clamp-2 uppercase">
                    {cat.title}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
