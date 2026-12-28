export interface Category {
  _id: string;
  title: string;
  name?: string;
  slug: string;
  images?: string[];
  description?: string;
  status: "ACTIVE" | "HIDDEN";
  level?: number;
  parentId?: string | null;
}

export interface Banner {
  _id: string;
  image: string;
  title?: string;
  subtitle?: string;
  discount?: string;
  position: "hero" | "side";
  status: "ACTIVE" | "HIDDEN";
  sort?: number;
  link?: string;
  categorySlug?: string;
}

export interface Product {
  _id: string;
  title: string;
  slug: string;
  partNumber?: string;
  price: number;
  compareAtPrice?: number;
  image?: string;
  images?: string[];
  stock?: number;
  availableStock?: number;
  brand?: string | null;
  manufacturer?: string | null;
  description?: string;
  categorySlug?: string;
  featured?: boolean;
  isDiscounted?: boolean;
  status: "ACTIVE" | "DRAFT" | "HIDDEN";
}

export interface Manufacturer {
  _id: string;
  name: string;
  slug: string;
  image?: string;
  description?: string;
}

export interface SocialLink {
  _id: string;
  platform: string;
  value: string;
  label?: string;
  resolvedLink?: string;
}

export interface SiteSettings {
  siteName: string;
  logoUrl: string;
  hotline: string;
  phones: string[];
  emails: string[];
  address: string;
  socialLinks: SocialLink[];
}

export interface CartItem {
  _id: string;
  title: string;
  slug: string;
  price: number;
  image: string;
  quantity: number;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  role?: string;
  provider?: "credentials" | "google" | "admin";
}

export type Language = "en" | "bn";
