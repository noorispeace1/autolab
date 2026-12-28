import { cacheLife } from "next/cache";
import {
  API_BASE_URL,
  normalizeProductItem,
  resolveImageUrl,
} from "@/lib/image-utils";
import {
  FALLBACK_CATEGORIES,
  FALLBACK_HERO_BANNERS,
  FALLBACK_MANUFACTURERS,
  FALLBACK_PRODUCTS,
  FALLBACK_SETTINGS,
  FALLBACK_SIDE_BANNERS,
} from "@/lib/fallback-data";
import type {
  Banner,
  Category,
  Manufacturer,
  Product,
  SiteSettings,
} from "@/types/catalog";

async function safeGetJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      headers: { "content-type": "application/json" },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function getSiteSettings(): Promise<SiteSettings> {
  "use cache";
  cacheLife("minutes");

  const json = await safeGetJson<{
    ok?: boolean;
    data?: {
      siteName?: string;
      hotline?: string;
      logos?: Array<{ logoUrl?: string; isActive?: boolean }>;
      contactInfo?: {
        phones?: string[];
        emails?: string[];
        address?: string;
      };
      socialLinks?: SiteSettings["socialLinks"];
    };
  }>("/settings");

  const d = json?.data;
  if (!d) return FALLBACK_SETTINGS;

  const activeLogo =
    d.logos?.find((l) => l.isActive && l.logoUrl)?.logoUrl ||
    d.logos?.[0]?.logoUrl ||
    FALLBACK_SETTINGS.logoUrl;

  return {
    siteName: d.siteName ? "AutoLab" : FALLBACK_SETTINGS.siteName,
    logoUrl: resolveImageUrl(activeLogo) || FALLBACK_SETTINGS.logoUrl,
    hotline: d.hotline || FALLBACK_SETTINGS.hotline,
    phones: d.contactInfo?.phones?.length
      ? d.contactInfo.phones
      : FALLBACK_SETTINGS.phones,
    emails: d.contactInfo?.emails?.length
      ? d.contactInfo.emails
      : FALLBACK_SETTINGS.emails,
    address: d.contactInfo?.address || FALLBACK_SETTINGS.address,
    socialLinks: d.socialLinks?.length
      ? d.socialLinks
      : FALLBACK_SETTINGS.socialLinks,
  };
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("minutes");

  const json = await safeGetJson<{ data?: Category[] }>("/categories");
  const list = Array.isArray(json?.data)
    ? json.data.filter((c) => c.status === "ACTIVE")
    : [];

  return list.length > 0 ? list : FALLBACK_CATEGORIES;
}

export async function getBanners(): Promise<{
  heroBanners: Banner[];
  sideBanners: Banner[];
}> {
  "use cache";
  cacheLife("minutes");

  const json = await safeGetJson<{ data?: Banner[] }>("/banners");
  const list = Array.isArray(json?.data)
    ? json.data.filter((b) => !b.status || b.status === "ACTIVE")
    : [];

  const heroBanners = list
    .filter((b) => b.position === "hero" && b.image)
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));

  const sideBanners = list
    .filter((b) => b.position === "side" && b.image)
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));

  return {
    heroBanners: heroBanners.length > 0 ? heroBanners : FALLBACK_HERO_BANNERS,
    sideBanners: sideBanners.length > 0 ? sideBanners : FALLBACK_SIDE_BANNERS,
  };
}

export async function getManufacturers(): Promise<Manufacturer[]> {
  "use cache";
  cacheLife("minutes");

  const json = await safeGetJson<{ data?: Manufacturer[] }>("/manufacturers");
  const list = Array.isArray(json?.data) ? json.data : [];
  return list.length > 0 ? list : FALLBACK_MANUFACTURERS;
}

export async function getProducts(limit = 48): Promise<Product[]> {
  const catalog = await getProductsCatalog(limit);
  return catalog.items;
}

export async function getProductsCatalog(
  limit = 48
): Promise<{ items: Product[]; total: number }> {
  "use cache";
  cacheLife("minutes");

  const json = await safeGetJson<{
    total?: number;
    data?:
      | Product[]
      | {
          items?: Product[];
          total?: number;
        };
  }>(`/products?limit=${limit}`);

  let items: Product[] = [];
  let total = 0;

  if (Array.isArray(json?.data)) {
    items = json.data;
    total = json?.total ?? items.length;
  } else if (json?.data && Array.isArray(json.data.items)) {
    items = json.data.items;
    total = json.data.total ?? json?.total ?? items.length;
  }

  const active = items.filter(
    (p) => p.status === "ACTIVE" && (p.stock ?? 1) > 0
  );
  if (active.length === 0) {
    return {
      items: FALLBACK_PRODUCTS,
      total: FALLBACK_PRODUCTS.length,
    };
  }

  return {
    items: active.map((item, idx) => normalizeProductItem(item, idx)),
    total: Math.max(total, active.length),
  };
}
