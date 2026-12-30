import { Suspense } from "react";
import { Navbar } from "@/components/layout/navbar";
import { CatalogCtaAndFooter } from "@/components/layout/footer";
import { HeroSection } from "@/components/home/hero-section";
import { AutolabVideoText } from "@/components/home/autolab-video-text";
import { ServiceFeatures } from "@/components/home/service-features";
import { CategoryShowcase } from "@/components/home/category-showcase";
import { FlashDeals } from "@/components/home/flash-deals";
import { ManufacturersSection } from "@/components/home/manufacturers-section";
import { ProductGridSection } from "@/components/home/product-grid-section";
import { HomeClientCatalog } from "@/components/home/home-client-catalog";
import {
  getBanners,
  getCategories,
  getManufacturers,
  getProductsCatalog,
  getSiteSettings,
} from "@/lib/api";

export default async function HomePage() {
  const [settings, categories, banners, manufacturers, productCatalog] =
    await Promise.all([
      getSiteSettings(),
      getCategories(),
      getBanners(),
      getManufacturers(),
      getProductsCatalog(48),
    ]);
  const products = productCatalog.items;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Navbar
        categories={categories}
        settings={settings}
        initialProducts={products}
      />

      <main className="flex-1 w-full">
        <div className="max-w-7xl mx-auto px-0 sm:px-6 lg:px-8 pt-0 sm:pt-6 pb-8 space-y-6 lg:space-y-8">
          {/* Hero Carousel + 2 Side Promo Cards */}
          <HeroSection
            heroBanners={banners.heroBanners}
            sideBanners={banners.sideBanners}
          />

          {/* Content Sections */}
          <div className="px-3 sm:px-0 space-y-6 lg:space-y-8">
            {/* Cinematic AUTOLAB Repair Video-in-Text Showcase */}
            <AutolabVideoText />

            {/* 4-Column Service Highlights */}
            <ServiceFeatures />

            {/* Shop by Categories, Flash Deals, Manufacturers & Featured Products */}
            <Suspense
              fallback={
                <>
                  <CategoryShowcase categories={categories} />
                  <FlashDeals products={products} />
                  <ManufacturersSection manufacturers={manufacturers} />
                  <ProductGridSection
                    products={products}
                    categories={categories}
                    totalProducts={productCatalog.total}
                  />
                </>
              }
            >
              <HomeClientCatalog
                categories={categories}
                manufacturers={manufacturers}
                products={products}
                totalProducts={productCatalog.total}
              />
            </Suspense>
          </div>
        </div>

        {/* Premium Catalog CTA + Footer + Floating Chat */}
        <CatalogCtaAndFooter settings={settings} />
      </main>
    </div>
  );
}
