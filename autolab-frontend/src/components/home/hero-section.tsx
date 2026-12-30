"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { resolveImageUrl } from "@/lib/image-utils";
import type { Banner } from "@/types/catalog";

interface HeroSectionProps {
  heroBanners: Banner[];
  sideBanners: Banner[];
}

export function HeroSection({ heroBanners, sideBanners }: HeroSectionProps) {
  const carouselSlides =
    heroBanners.length > 1
      ? heroBanners
      : [...heroBanners, ...sideBanners].filter(Boolean);
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (carouselSlides.length <= 1 || paused) return;
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % carouselSlides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [carouselSlides.length, paused]);

  const formatSideLabel = (banner: Banner) => {
    if (banner.title && banner.title.trim()) return banner.title;
    if (banner.categorySlug) {
      return (
        banner.categorySlug.charAt(0).toUpperCase() +
        banner.categorySlug.slice(1)
      );
    }
    return "Collection";
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setPaused(true);
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    setPaused(false);
    if (touchStartX.current === null || carouselSlides.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = touchStartX.current - endX;
    if (Math.abs(delta) > 40) {
      if (delta > 0) {
        setCurrent((prev) => (prev + 1) % carouselSlides.length);
      } else {
        setCurrent(
          (prev) => (prev - 1 + carouselSlides.length) % carouselSlides.length
        );
      }
    }
    touchStartX.current = null;
  };

  const safeCurrent = current % Math.max(1, carouselSlides.length);

  return (
    <section
      aria-label="Featured promotions"
      className="w-full px-3 sm:px-0 pt-3 sm:pt-0"
    >
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] xl:grid-cols-[1fr_350px] gap-2.5 sm:gap-3.5 lg:gap-4 items-stretch">
        {/* Main Hero Carousel with Touch Swipe (Auto-slides every 2s) */}
        <div
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative w-full aspect-[16/9] sm:aspect-[21/9] lg:aspect-auto lg:h-[360px] xl:h-[395px] rounded-xl sm:rounded-2xl overflow-hidden bg-neutral-950 shadow-xs group select-none"
        >
          {carouselSlides.map((banner, index) => {
            const isActive = index === safeCurrent;
            const imgUrl = resolveImageUrl(banner.image);
            const targetHref = banner.categorySlug
              ? `/?category=${encodeURIComponent(banner.categorySlug)}#featured`
              : "#featured";

            return (
              <Link
                key={banner._id || index}
                href={targetHref}
                aria-hidden={!isActive}
                tabIndex={isActive ? 0 : -1}
                className={`absolute inset-0 block transition-opacity duration-500 ease-in-out ${
                  isActive
                    ? "opacity-100 z-10"
                    : "opacity-0 z-0 pointer-events-none"
                }`}
              >
                <Image
                  src={imgUrl}
                  alt={banner.title || `AutoLab Banner ${index + 1}`}
                  fill
                  preload={index === 0}
                  sizes="(max-width: 1024px) 100vw, 850px"
                  className="object-cover"
                />
              </Link>
            );
          })}

          {/* Prev / Next Controls */}
          {carouselSlides.length > 1 ? (
            <>
              <button
                type="button"
                onClick={() =>
                  setCurrent(
                    (prev) =>
                      (prev - 1 + carouselSlides.length) % carouselSlides.length
                  )
                }
                aria-label="Previous banner"
                className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/40 hover:bg-black/70 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer backdrop-blur-xs"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setCurrent((prev) => (prev + 1) % carouselSlides.length)
                }
                aria-label="Next banner"
                className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/40 hover:bg-black/70 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer backdrop-blur-xs"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              {/* Indicator Dots */}
              <div className="absolute bottom-2.5 sm:bottom-3 right-3 sm:right-4 z-20 flex items-center gap-1.5">
                {carouselSlides.map((b, idx) => (
                  <button
                    key={b._id || idx}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => setCurrent(idx)}
                    className={`h-1.5 sm:h-2 rounded-full transition-all cursor-pointer ${
                      idx === safeCurrent
                        ? "w-4 sm:w-5 bg-red-600"
                        : "w-1.5 sm:w-2 bg-white/65 hover:bg-white"
                    }`}
                  />
                ))}
              </div>
            </>
          ) : null}
        </div>

        {/* Right Stacked Side Banners */}
        <div className="grid grid-cols-2 lg:grid-cols-1 lg:flex lg:flex-col gap-2.5 sm:gap-3.5 lg:h-[360px] xl:h-[395px]">
          {sideBanners.slice(0, 2).map((side, idx) => {
            const label = formatSideLabel(side);
            const imgUrl = resolveImageUrl(side.image);
            const href = side.categorySlug
              ? `/?category=${encodeURIComponent(side.categorySlug)}#featured`
              : "#featured";

            return (
              <Link
                key={side._id || idx}
                href={href}
                className="group relative aspect-[16/9] lg:aspect-auto lg:flex-1 rounded-xl lg:rounded-2xl overflow-hidden border border-neutral-200 bg-neutral-900 shadow-xs hover:shadow-md transition-all block"
              >
                <Image
                  src={imgUrl}
                  alt={label}
                  fill
                  sizes="(max-width: 1024px) 50vw, 350px"
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-black/10 group-hover:bg-black/5 transition-colors" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent pt-5 sm:pt-7 pb-2 sm:pb-2.5 px-2.5 sm:px-3.5">
                  <p className="text-white font-bold text-[11px] sm:text-sm md:text-base leading-tight drop-shadow truncate">
                    {label}
                  </p>
                  <p className="text-white/85 text-[9px] sm:text-xs mt-0.5 truncate">
                    পণ্য অর্ডার করতে ক্লিক করুন →
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
