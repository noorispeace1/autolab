import type { Product } from "@/types/catalog";

export const API_BASE_URL = "https://motolab-backend.vercel.app/api/v1";

export const DEFAULT_PART_IMAGES = [
  "https://res.cloudinary.com/yp7qrlha/image/upload/v1787580449/motolab/banners/5f175145-b634-4995-aba7-987739e324ea.webp",
  "https://res.cloudinary.com/yp7qrlha/image/upload/v1789484976/motolab/categories/62e5d6b8-d178-414b-a7ae-de0fe4d4912c.webp",
  "https://res.cloudinary.com/yp7qrlha/image/upload/v1787581717/motolab/categories/58aea492-0853-4e9e-8952-b1c2026eec92.webp",
  "https://res.cloudinary.com/yp7qrlha/image/upload/v1787581746/motolab/categories/208d8530-e7be-43da-85b5-068a42e43a4c.webp",
  "https://res.cloudinary.com/yp7qrlha/image/upload/v1789484617/motolab/categories/2c6106b4-7ba4-4c31-8770-03b87f0dee06.webp",
  "https://res.cloudinary.com/yp7qrlha/image/upload/v1791431839/autolabbd/categories/6dd34649-42e9-4b92-93cc-c0bdad210615.webp",
  "https://res.cloudinary.com/yp7qrlha/image/upload/v1789485046/motolab/categories/cd2109f2-42ed-48eb-a4ea-4012b87f2dda.webp",
  "https://res.cloudinary.com/yp7qrlha/image/upload/v1789485260/motolab/categories/59862d30-a4ee-4490-b7b9-941df75ede1c.webp",
];

export function resolveImageUrl(src?: string | null): string {
  if (!src || src === "null" || src === "undefined" || !src.trim()) {
    return "";
  }
  if (src.startsWith("/uploads/")) {
    return `https://motolab-backend.vercel.app${src}`;
  }
  return src;
}

export function normalizeProductItem(item: Product, idx: number): Product {
  const primaryImage =
    resolveImageUrl(item.image) ||
    resolveImageUrl(item.images?.[0]) ||
    DEFAULT_PART_IMAGES[idx % DEFAULT_PART_IMAGES.length];

  return {
    ...item,
    image: primaryImage,
    compareAtPrice:
      item.compareAtPrice && item.compareAtPrice > item.price
        ? item.compareAtPrice
        : Math.round(item.price * 1.15),
  };
}
