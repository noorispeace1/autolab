"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronDown,
  ChevronRight,
  LayoutGrid,
  Loader2,
  Minus,
  PackageSearch,
  Plus,
  Search,
  X,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { useStore } from "@/context/store-context";
import {
  API_BASE_URL,
  normalizeProductItem,
  resolveImageUrl,
} from "@/lib/image-utils";
import type { Category, Product } from "@/types/catalog";

const PAGE_SIZE = 8;

interface ProductGridSectionProps {
  products: Product[];
  categories?: Category[];
  selectedCategory?: string;
  totalProducts?: number;
  activeFilterLabel?: string | null;
}

function buildPageNumbers(current: number, totalPages: number): Array<number | "ellipsis"> {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  if (current > 3) {
    pages.push("ellipsis");
  }
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }
  if (current < totalPages - 2) {
    pages.push("ellipsis");
  }
  pages.push(totalPages);
  return pages;
}

export function ProductGridSection({
  products,
  categories = [],
  selectedCategory: initialCategory = "",
  totalProducts,
  activeFilterLabel,
}: ProductGridSectionProps) {
  const { addItem, setIsCartOpen, lang } = useStore();
  const sectionRef = useRef<HTMLElement>(null);

  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [selectedCategory, setSelectedCategory] = useState(
    initialCategory || "ALL"
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const [remotePageData, setRemotePageData] = useState<{
    key: string;
    items: Product[];
    total: number;
  } | null>(null);
  const [loadingRemote, setLoadingRemote] = useState(false);

  const getQty = (id: string) => quantities[id] ?? 1;
  const setQty = (id: string, next: number, max = 20) => {
    setQuantities((prev) => ({
      ...prev,
      [id]: Math.max(1, Math.min(max, next)),
    }));
  };

  // Debounce search input without synchronous setState in effect
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Unique active category options for dropdown
  const categoryOptions = useMemo(() => {
    const seen = new Set<string>();
    const opts: Array<{ value: string; label: string }> = [];

    for (const cat of categories) {
      if (cat.status === "HIDDEN") continue;
      if (typeof cat.level === "number" && cat.level > 0) continue;
      const val = (cat.slug || cat.title).trim();
      const label = (cat.title || cat.name || cat.slug).trim();
      if (!val || seen.has(val.toLowerCase())) continue;
      seen.add(val.toLowerCase());
      opts.push({ value: val, label });
    }

    // Fallback: collect from product categorySlug if categories list wasn't provided
    if (opts.length === 0) {
      for (const p of products) {
        const val = (p.categorySlug || "").trim();
        if (!val || seen.has(val.toLowerCase())) continue;
        seen.add(val.toLowerCase());
        opts.push({
          value: val,
          label: val.replace(/-/g, " ").toUpperCase(),
        });
      }
    }

    return opts;
  }, [categories, products]);

  const activeCategoryLabel = useMemo(() => {
    if (selectedCategory === "ALL") return null;
    return (
      categoryOptions.find((c) => c.value === selectedCategory)?.label ||
      selectedCategory
    );
  }, [categoryOptions, selectedCategory]);

  const isCategoryFiltered = selectedCategory !== "ALL";
  const effectiveQuery = debouncedSearch || activeFilterLabel || "";
  const shouldFetchRemote =
    currentPage > 1 || debouncedSearch.length > 0 || isCategoryFiltered;
  const requestKey = `${currentPage}::${selectedCategory}::${effectiveQuery}`;

  // Fetch paginated / searched / category-filtered products from live API
  useEffect(() => {
    if (!shouldFetchRemote) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingRemote(true);
      try {
        const params = new URLSearchParams({
          page: String(currentPage),
          limit: String(PAGE_SIZE),
        });
        if (isCategoryFiltered) {
          params.set("category", selectedCategory);
        }
        if (effectiveQuery) {
          params.set("q", effectiveQuery);
        }

        const res = await fetch(
          `${API_BASE_URL}/products?${params.toString()}`,
          {
            cache: "no-store",
            signal: controller.signal,
          }
        );
        if (!res.ok) throw new Error("Failed to fetch page");

        const json = await res.json();
        const rawItems: Product[] = Array.isArray(json?.data)
          ? json.data
          : Array.isArray(json?.data?.items)
            ? json.data.items
            : [];

        const total = Number(
          json?.data?.total ?? json?.total ?? rawItems.length
        );

        const normalized = rawItems.map((item, idx) =>
          normalizeProductItem(item, (currentPage - 1) * PAGE_SIZE + idx)
        );

        setRemotePageData({
          key: requestKey,
          items: normalized,
          total,
        });
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          setRemotePageData(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingRemote(false);
        }
      }
    }, 40);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    currentPage,
    effectiveQuery,
    isCategoryFiltered,
    requestKey,
    selectedCategory,
    shouldFetchRemote,
  ]);

  // Local filtered fallback so instant category/search browsing always feels snappy
  const localFiltered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const catSlug = selectedCategory.toLowerCase();
    const catText = (activeCategoryLabel || "").toLowerCase();

    return products.filter((p) => {
      if (isCategoryFiltered) {
        const matchesCat =
          p.categorySlug?.toLowerCase() === catSlug ||
          p.title.toLowerCase().includes(catText) ||
          p.title.toLowerCase().includes(catSlug.replace(/-/g, " "));
        if (!matchesCat) return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        (p.brand && p.brand.toLowerCase().includes(q)) ||
        (p.partNumber && p.partNumber.toLowerCase().includes(q))
      );
    });
  }, [
    activeCategoryLabel,
    isCategoryFiltered,
    products,
    searchTerm,
    selectedCategory,
  ]);

  const usingFreshRemote =
    shouldFetchRemote && remotePageData && remotePageData.key === requestKey;

  const totalCount = useMemo(() => {
    if (usingFreshRemote) {
      return remotePageData.total;
    }
    if (searchTerm.trim() || isCategoryFiltered || activeFilterLabel) {
      return localFiltered.length;
    }
    return Math.max(totalProducts ?? products.length, products.length);
  }, [
    activeFilterLabel,
    isCategoryFiltered,
    localFiltered.length,
    products.length,
    remotePageData,
    searchTerm,
    totalProducts,
    usingFreshRemote,
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const visibleProducts = useMemo(() => {
    if (usingFreshRemote) {
      return remotePageData.items;
    }
    const start = (safePage - 1) * PAGE_SIZE;
    const slice = localFiltered.slice(start, start + PAGE_SIZE);
    return slice.length > 0 ? slice : localFiltered.slice(0, PAGE_SIZE);
  }, [localFiltered, remotePageData, safePage, usingFreshRemote]);

  const pageNumbers = useMemo(
    () => buildPageNumbers(safePage, totalPages),
    [safePage, totalPages]
  );

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    if (clamped === currentPage) return;
    setCurrentPage(clamped);
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section
      ref={sectionRef}
      id="featured"
      aria-label="Featured Products"
      className="py-2 scroll-mt-20"
    >
      {/* Header Row with Inline Search Input + View All Button */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3.5 mb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg sm:text-2xl lg:text-3xl font-bold text-red-600">
              {lang === "bn"
                ? "⭐ জনপ্রিয় ও ফিচার্ড পণ্য"
                : "⭐ Top Rated & Featured"}
            </h2>
            {activeCategoryLabel ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("ALL");
                  setCurrentPage(1);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 text-red-600 border border-red-200 text-xs font-semibold hover:bg-red-100 transition cursor-pointer"
              >
                <span>{activeCategoryLabel}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            ) : activeFilterLabel ? (
              <Link
                href="/#featured"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 text-red-600 border border-red-200 text-xs font-semibold hover:bg-red-100 transition"
              >
                <span>Filter: {activeFilterLabel}</span>
                <X className="w-3.5 h-3.5" />
              </Link>
            ) : null}
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            {lang === "bn"
              ? "আমাদের অটোমোটিভ এক্সপার্টদের বাছাইকৃত সেরা বাইক পার্টস"
              : "Handpicked genuine spare parts & accessories by our automotive experts"}
          </p>
        </div>

        {/* Right Controls: Category Filter + Inline Search Input + View All */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto">
          {/* Category-wise Filter Dropdown */}
          <div className="relative w-full sm:w-48 lg:w-52 shrink-0">
            <LayoutGrid className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-red-500 pointer-events-none" />
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter products by category"
              className="w-full h-9 pl-9 pr-8 rounded-lg border border-neutral-300 bg-white text-base sm:text-sm font-medium text-neutral-800 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/20 shadow-2xs appearance-none truncate cursor-pointer transition"
            >
              <option value="ALL">
                {lang === "bn" ? "সকল ক্যাটাগরি" : "All Categories"}
              </option>
              {categoryOptions.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 pointer-events-none" />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 min-w-0 sm:w-56 lg:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-red-500 pointer-events-none" />
              <Input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder={
                  lang === "bn"
                    ? "পার্টস বা ব্র্যান্ড খুঁজুন..."
                    : "Search parts or brand..."
                }
                aria-label="Search featured products"
                className="h-9 sm:h-9 pl-9 pr-8 rounded-lg border-neutral-300 bg-white text-base sm:text-sm text-neutral-900 placeholder:text-neutral-400 focus-visible:border-red-500 focus-visible:ring-red-500/20 shadow-2xs"
              />
              {loadingRemote ? (
                <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-red-500 animate-spin" />
              ) : searchTerm ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setDebouncedSearch("");
                    setCurrentPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-red-600 transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedCategory("ALL");
                setSearchTerm("");
                setDebouncedSearch("");
                setCurrentPage(1);
              }}
              className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3.5 bg-neutral-950 hover:bg-neutral-800 text-white rounded-lg text-xs sm:text-sm font-semibold transition-all group cursor-pointer"
            >
              <span>{lang === "bn" ? "সব দেখুন" : "View All"}</span>
              <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>
      </div>

      {/* Product Cards Grid */}
      {visibleProducts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-neutral-200 p-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 border border-red-100 flex items-center justify-center mx-auto mb-3">
            <PackageSearch className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-neutral-900">
            {lang === "bn" ? "কোনো পণ্য পাওয়া যায়নি" : "No matching products found"}
          </h3>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            {lang === "bn"
              ? "অন্য কোনো ক্যাটাগরি, নাম বা ব্র্যান্ড লিখে আবার চেষ্টা করুন।"
              : activeCategoryLabel && searchTerm
                ? `No parts matched "${searchTerm}" in ${activeCategoryLabel}.`
                : activeCategoryLabel
                  ? `No parts found in ${activeCategoryLabel}.`
                  : `No parts matched "${searchTerm}". Try another keyword or reset filters.`}
          </p>
          <Button
            onClick={() => {
              setSelectedCategory("ALL");
              setSearchTerm("");
              setDebouncedSearch("");
              setCurrentPage(1);
            }}
            className="mt-4 bg-red-600 hover:bg-red-700 text-white rounded-xl cursor-pointer"
          >
            {lang === "bn" ? "ফিল্টার রিসেট করুন" : "Reset Filters"}
          </Button>
        </div>
      ) : (
        <div
          className={`grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-5 transition-opacity duration-200 ${
            loadingRemote ? "opacity-65" : "opacity-100"
          }`}
        >
          {visibleProducts.map((product) => {
            const qty = getQty(product._id);
            const stock = product.stock ?? 10;
            const thumb =
              resolveImageUrl(product.image) ||
              resolveImageUrl(product.images?.[0]);
            const compare = product.compareAtPrice ?? 0;
            const discount =
              compare > product.price
                ? Math.round(((compare - product.price) / compare) * 100)
                : 0;

            return (
              <Card
                key={product._id}
                className="group bg-white rounded-xl sm:rounded-2xl border border-neutral-200/90 shadow-2xs hover:shadow-md hover:-translate-y-1 transition-all duration-200 p-2.5 sm:p-4 flex flex-col gap-0 min-w-0"
              >
                <div className="relative w-full aspect-square rounded-lg sm:rounded-xl overflow-hidden bg-neutral-50 border border-neutral-100 mb-2 sm:mb-3">
                  {discount > 0 ? (
                    <Badge className="absolute top-1.5 left-1.5 sm:top-2.5 sm:left-2.5 z-10 bg-red-600 text-white font-bold text-[9px] sm:text-[10px] px-1.5 sm:px-2 py-0.5 rounded-full">
                      -{discount}%
                    </Badge>
                  ) : null}
                  {product.brand ? (
                    <span className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 z-10 bg-white/90 backdrop-blur-xs border border-neutral-200 text-neutral-700 text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full max-w-[70px] truncate">
                      {product.brand}
                    </span>
                  ) : null}
                  {thumb ? (
                    <Image
                      src={thumb}
                      alt={product.title}
                      fill
                      sizes="(max-width: 640px) 48vw, (max-width: 1024px) 32vw, 280px"
                      className="object-contain p-2 sm:p-2.5 transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : null}
                </div>

                <h3 className="font-semibold text-neutral-800 text-[11px] sm:text-sm line-clamp-2 min-h-[2.1rem] sm:min-h-[2.4rem] leading-snug mb-1 sm:mb-1.5 group-hover:text-red-600 transition-colors">
                  {product.title}
                </h3>

                <div className="flex items-baseline flex-wrap gap-1.5 sm:gap-2 mb-2">
                  <span className="font-bold text-neutral-950 text-sm sm:text-lg">
                    ৳{Math.round(product.price * qty).toLocaleString("en-BD")}
                  </span>
                  {compare > product.price ? (
                    <span className="text-[10px] sm:text-xs text-neutral-400 line-through">
                      ৳{Math.round(compare * qty).toLocaleString("en-BD")}
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center justify-between gap-1 mb-2.5 sm:mb-3">
                  <span className="text-[10px] sm:text-[11px] font-semibold text-emerald-600 truncate">
                    {lang === "bn" ? "স্টকে আছে" : "In Stock"}
                  </span>

                  <div className="flex items-center gap-0.5 bg-neutral-100 rounded-md sm:rounded-lg p-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setQty(product._id, qty - 1, stock)}
                      disabled={qty <= 1}
                      aria-label="Decrease quantity"
                      className="w-5 h-5 sm:w-6 sm:h-6 flex items-center justify-center rounded bg-white border border-neutral-200 hover:bg-neutral-50 disabled:opacity-45 cursor-pointer"
                    >
                      <Minus className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                    </button>
                    <span className="w-5 sm:w-6 text-center text-[11px] sm:text-xs font-bold text-neutral-800">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQty(product._id, qty + 1, stock)}
                      disabled={qty >= stock}
                      aria-label="Increase quantity"
                      className="w-5 h-5 sm:w-6 sm:h-6 flex items-center justify-center rounded bg-white border border-neutral-200 hover:bg-neutral-50 disabled:opacity-45 cursor-pointer"
                    >
                      <Plus className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                    </button>
                  </div>
                </div>

                <div className="mt-auto grid grid-cols-2 gap-1 sm:gap-2">
                  <Button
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
                    className="bg-black hover:bg-neutral-800 text-white rounded-lg text-[10px] sm:text-xs font-semibold h-8 sm:h-9 px-1.5 sm:px-2 min-w-0 cursor-pointer"
                  >
                    <span className="sm:hidden truncate">
                      {lang === "bn" ? "ব্যাগে" : "Add"}
                    </span>
                    <span className="hidden sm:inline truncate">
                      {lang === "bn" ? "ব্যাগে যোগ" : "Add to Bag"}
                    </span>
                  </Button>
                  <Button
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
                    className="bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white rounded-lg text-[10px] sm:text-xs font-semibold h-8 sm:h-9 px-1.5 sm:px-2 min-w-0 cursor-pointer"
                  >
                    <span className="sm:hidden truncate">
                      {lang === "bn" ? "কিনুন" : "Buy"}
                    </span>
                    <span className="hidden sm:inline truncate">
                      {lang === "bn" ? "এখনই কিনুন" : "Buy Now"}
                    </span>
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Bottom Pagination Bar (shadcn Pagination) */}
      {totalPages > 1 ? (
        <div className="mt-5 sm:mt-6 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3 bg-white border border-neutral-200/90 rounded-xl px-3 sm:px-4 py-3 shadow-2xs">
          <p className="text-xs sm:text-sm text-neutral-500 text-center sm:text-left">
            {lang === "bn" ? (
              <>
                পৃষ্ঠা <span className="font-semibold text-neutral-900">{safePage}</span> /{" "}
                <span className="font-semibold text-neutral-900">{totalPages}</span>{" "}
                (মোট {totalCount.toLocaleString("en-BD")} টি পণ্য)
              </>
            ) : (
              <>
                Showing page{" "}
                <span className="font-semibold text-neutral-900">{safePage}</span> of{" "}
                <span className="font-semibold text-neutral-900">{totalPages}</span>{" "}
                ({totalCount.toLocaleString("en-BD")} products)
              </>
            )}
          </p>

          <Pagination className="mx-0 w-full sm:w-auto justify-center sm:justify-end">
            <PaginationContent className="flex-wrap justify-center gap-1">
              <PaginationItem>
                <PaginationPrevious
                  href="#featured"
                  text={lang === "bn" ? "পূর্ববর্তী" : "Prev"}
                  onClick={(e) => {
                    e.preventDefault();
                    if (safePage > 1) handlePageChange(safePage - 1);
                  }}
                  aria-disabled={safePage <= 1}
                  className={
                    safePage <= 1
                      ? "pointer-events-none opacity-40"
                      : "hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  }
                />
              </PaginationItem>

              {pageNumbers.map((entry, idx) =>
                entry === "ellipsis" ? (
                  <PaginationItem key={`ellipsis-${idx}`}>
                    <PaginationEllipsis />
                  </PaginationItem>
                ) : (
                  <PaginationItem key={entry}>
                    <PaginationLink
                      href="#featured"
                      isActive={entry === safePage}
                      onClick={(e) => {
                        e.preventDefault();
                        handlePageChange(entry);
                      }}
                      className={
                        entry === safePage
                          ? "bg-red-600 text-white border-red-600 hover:bg-red-700 hover:text-white font-bold shadow-2xs cursor-pointer"
                          : "hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      }
                    >
                      {entry}
                    </PaginationLink>
                  </PaginationItem>
                )
              )}

              <PaginationItem>
                <PaginationNext
                  href="#featured"
                  text={lang === "bn" ? "পরবর্তী" : "Next"}
                  onClick={(e) => {
                    e.preventDefault();
                    if (safePage < totalPages) handlePageChange(safePage + 1);
                  }}
                  aria-disabled={safePage >= totalPages}
                  className={
                    safePage >= totalPages
                      ? "pointer-events-none opacity-40"
                      : "hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  }
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      ) : null}
    </section>
  );
}
