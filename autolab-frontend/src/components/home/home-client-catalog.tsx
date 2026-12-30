"use client";

import React, { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { CategoryShowcase } from "@/components/home/category-showcase";
import { FlashDeals } from "@/components/home/flash-deals";
import { ManufacturersSection } from "@/components/home/manufacturers-section";
import { ProductGridSection } from "@/components/home/product-grid-section";
import type { Category, Manufacturer, Product } from "@/types/catalog";

interface HomeClientCatalogProps {
  categories: Category[];
  manufacturers: Manufacturer[];
  products: Product[];
  totalProducts: number;
}

export function HomeClientCatalog({
  categories,
  manufacturers,
  products,
  totalProducts,
}: HomeClientCatalogProps) {
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get("category") || undefined;
  const subCategoryParam = searchParams.get("subcategory") || undefined;
  const childCategoryParam = searchParams.get("childCategory") || undefined;
  const brandParam = searchParams.get("brand") || undefined;

  const activeFilterLabel =
    brandParam || childCategoryParam || subCategoryParam || categoryParam || null;

  const initialSelection = useMemo(() => {
    const level: "category" | "subcategory" | "childCategory" | null =
      childCategoryParam
        ? "childCategory"
        : subCategoryParam
          ? "subcategory"
          : categoryParam
            ? "category"
            : null;
    const slug = childCategoryParam || subCategoryParam || categoryParam;
    if (!level || !slug) return null;
    const match = categories.find(
      (c) => c.slug.toLowerCase() === slug.toLowerCase()
    );
    return {
      level,
      slug,
      title: match?.title || slug.replace(/-/g, " ").toUpperCase(),
    };
  }, [categories, categoryParam, childCategoryParam, subCategoryParam]);

  const filteredProducts = useMemo(() => {
    if (!activeFilterLabel) return products;
    const needle = activeFilterLabel.toLowerCase();

    const matched = products.filter((p) => {
      if (brandParam && p.brand?.toLowerCase() === brandParam.toLowerCase()) {
        return true;
      }
      if (
        categoryParam &&
        (p.categorySlug?.toLowerCase() === categoryParam.toLowerCase() ||
          p.title.toLowerCase().includes(needle))
      ) {
        return true;
      }
      return (
        p.title.toLowerCase().includes(needle) ||
        (p.brand && p.brand.toLowerCase().includes(needle))
      );
    });

    return matched.length > 0 ? matched : products;
  }, [activeFilterLabel, brandParam, categoryParam, products]);

  return (
    <>
      <CategoryShowcase
        categories={categories}
        selectedCategory={categoryParam}
      />
      <FlashDeals products={products} />
      <ManufacturersSection
        manufacturers={manufacturers}
        selectedBrand={brandParam}
      />
      <ProductGridSection
        key={activeFilterLabel || "all"}
        products={filteredProducts}
        categories={categories}
        selectedCategory={categoryParam}
        initialSelection={initialSelection}
        totalProducts={activeFilterLabel ? filteredProducts.length : totalProducts}
        activeFilterLabel={activeFilterLabel}
      />
    </>
  );
}
