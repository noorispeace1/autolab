"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Building2 } from "lucide-react";
import { useStore } from "@/context/store-context";
import { resolveImageUrl } from "@/lib/image-utils";
import type { Manufacturer } from "@/types/catalog";

interface ManufacturersSectionProps {
  manufacturers: Manufacturer[];
  selectedBrand?: string;
}

export function ManufacturersSection({
  manufacturers,
  selectedBrand,
}: ManufacturersSectionProps) {
  const { lang } = useStore();

  if (!manufacturers.length) return null;

  return (
    <section id="manufacturers" aria-label="Trusted Manufacturers" className="py-1 sm:py-2">
      <div className="flex items-center justify-between gap-2 mb-4 sm:mb-5">
        <div className="min-w-0">
          <h2 className="text-base sm:text-2xl font-bold text-neutral-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 sm:w-6 sm:h-6 text-red-600 shrink-0" />
            <span className="truncate">
              {lang === "bn" ? "জনপ্রিয় ব্র্যান্ড সমূহ" : "Manufacturers"}
            </span>
          </h2>
          <p className="text-neutral-500 text-xs sm:text-sm mt-0.5 line-clamp-1">
            {lang === "bn"
              ? "বিশ্বস্ত ও অরিজিনাল ম্যানুফ্যাকচারারদের পার্টস"
              : "Discover genuine parts from trusted motorcycle manufacturers"}
          </p>
        </div>

        <Link
          href={selectedBrand ? "/#manufacturers" : "/#featured"}
          className="inline-flex items-center gap-1 text-red-600 hover:text-red-700 font-semibold text-xs sm:text-sm transition-colors shrink-0"
        >
          <span>
            {selectedBrand
              ? lang === "bn"
                ? "সব ব্র্যান্ড"
                : "Clear Brand"
              : lang === "bn"
                ? "সব দেখুন"
                : "See All"}
          </span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-2.5 sm:gap-4">
        {manufacturers.slice(0, 12).map((mfg) => {
          const logo = resolveImageUrl(mfg.image);
          const isSelected =
            selectedBrand?.toLowerCase() === mfg.name.toLowerCase() ||
            selectedBrand?.toLowerCase() === mfg.slug.toLowerCase();

          return (
            <Link
              key={mfg._id}
              href={`/?brand=${encodeURIComponent(mfg.name)}#featured`}
              className="group block transition-transform hover:-translate-y-1"
            >
              <div
                className={`relative w-full aspect-[2/1] bg-white rounded-xl overflow-hidden shadow-2xs border transition-all flex items-center justify-center p-2.5 ${
                  isSelected
                    ? "border-red-500 ring-2 ring-red-500/15"
                    : "border-neutral-200/80 group-hover:border-red-300 group-hover:shadow-md"
                }`}
              >
                {logo ? (
                  <div className="relative w-full h-full">
                    <Image
                      src={logo}
                      alt={mfg.name}
                      fill
                      sizes="(max-width: 640px) 45vw, 180px"
                      className="object-contain p-1 transition-transform duration-200 group-hover:scale-105"
                    />
                  </div>
                ) : (
                  <Building2 className="w-7 h-7 text-neutral-400 group-hover:text-red-600" />
                )}
              </div>
              <p className="mt-2 text-xs sm:text-sm font-semibold text-neutral-800 text-center truncate group-hover:text-red-600 transition-colors">
                {mfg.name}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
