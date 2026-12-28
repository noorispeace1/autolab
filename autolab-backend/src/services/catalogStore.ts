import { randomUUID } from "node:crypto";
import { isDatabaseConnected, prisma } from "../config/database";

export interface CategoryRecord {
  _id: string;
  title: string;
  slug: string;
  level: 0 | 1 | 2;
  parentId: string | null;
  status: "ACTIVE" | "HIDDEN";
}

export interface BrandRecord {
  _id: string;
  name: string;
  slug: string;
  origin: string;
  productCount: number;
  isActive: boolean;
}

export interface CouponRecord {
  _id: string;
  code: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  minSpend: number;
  usageLimit: number;
  usedCount: number;
  expiresAt: string;
  isActive: boolean;
}

export interface ReviewRecord {
  _id: string;
  productTitle: string;
  customerName: string;
  rating: number;
  comment: string;
  status: "APPROVED" | "PENDING" | "HIDDEN";
  createdAt: string;
}

export interface StockTransferRecord {
  _id: string;
  transferNo: string;
  productTitle: string;
  fromBranch: string;
  toBranch: string;
  quantity: number;
  status: "COMPLETED" | "PENDING";
  createdAt: string;
}

export interface SupplierRecord {
  _id: string;
  name: string;
  companyName: string;
  phone: string;
  address: string;
  dueBalance: number;
  totalPurchased: number;
  isActive: boolean;
}

export interface ZoneRecord {
  _id: string;
  name: string;
  code: string;
  districts: string;
  deliveryCharge: number;
  isActive: boolean;
}

const mem = {
  categories: [
    { _id: "cat-1", title: "ALL BIKE SPARE PARTS", slug: "bike-spare-parts", level: 0, parentId: null, status: "ACTIVE" },
    { _id: "cat-2", title: "BIKE ACCESSORIES", slug: "bike-accessories", level: 0, parentId: null, status: "ACTIVE" },
    { _id: "cat-3", title: "ENGINE OIL & LUBRICANTS", slug: "engine-oil", level: 0, parentId: null, status: "ACTIVE" },
    { _id: "cat-4", title: "TIRE & TUBE", slug: "tire-tube", level: 0, parentId: null, status: "ACTIVE" },
    { _id: "sub-1", title: "ALL BAJAJ BIKES", slug: "all-bajaj-bikes", level: 1, parentId: "cat-1", status: "ACTIVE" },
    { _id: "sub-2", title: "ALL TVS BIKES", slug: "all-tvs-bikes", level: 1, parentId: "cat-1", status: "ACTIVE" },
    { _id: "sub-3", title: "ALL HERO BIKES", slug: "all-hero-bikes", level: 1, parentId: "cat-1", status: "ACTIVE" },
    { _id: "chd-1", title: "PULSAR 150 / N160", slug: "pulsar-150-n160", level: 2, parentId: "sub-1", status: "ACTIVE" },
    { _id: "chd-2", title: "APACHE RTR 4V", slug: "apache-rtr-4v", level: 2, parentId: "sub-2", status: "ACTIVE" },
    { _id: "chd-3", title: "DISCOVER 100 / 125", slug: "discover-100-125", level: 2, parentId: "sub-1", status: "ACTIVE" },
  ] as CategoryRecord[],
  brands: [
    { _id: "brd-1", name: "BAJAJ", slug: "bajaj", origin: "India", productCount: 640, isActive: true },
    { _id: "brd-2", name: "TVS", slug: "tvs", origin: "India", productCount: 412, isActive: true },
    { _id: "brd-3", name: "YAMAHA", slug: "yamaha", origin: "Japan", productCount: 285, isActive: true },
    { _id: "brd-4", name: "HONDA", slug: "honda", origin: "Japan", productCount: 310, isActive: true },
    { _id: "brd-5", name: "HERO", slug: "hero", origin: "India", productCount: 224, isActive: true },
    { _id: "brd-6", name: "SUZUKI", slug: "suzuki", origin: "Japan", productCount: 163, isActive: true },
  ] as BrandRecord[],
  coupons: [
    { _id: "cpn-1", code: "AUTOLAB10", discountType: "PERCENT", discountValue: 10, minSpend: 1500, usageLimit: 200, usedCount: 48, expiresAt: "2027-02-28", isActive: true },
    { _id: "cpn-2", code: "RIDER200", discountType: "FIXED", discountValue: 200, minSpend: 2000, usageLimit: 100, usedCount: 23, expiresAt: "2027-01-31", isActive: true },
    { _id: "cpn-3", code: "FIRSTORDER", discountType: "PERCENT", discountValue: 15, minSpend: 1000, usageLimit: 500, usedCount: 112, expiresAt: "2027-03-31", isActive: true },
  ] as CouponRecord[],
  reviews: [
    { _id: "rev-1", productTitle: "SIDE STAND-PULSAR 2DISC", customerName: "Sajjad Hossain", rating: 5, comment: "100% original Bajaj part, fast delivery to Jashore!", status: "APPROVED", createdAt: new Date().toISOString() },
    { _id: "rev-2", productTitle: "DRUM PLATE FRONT-DISCOVER 100", customerName: "Mahmudul Hasan", rating: 4, comment: "Perfect fit and solid build quality.", status: "APPROVED", createdAt: new Date().toISOString() },
    { _id: "rev-3", productTitle: "BRAKE DRUM (FRONT)-CT 100", customerName: "Fahim Ahmed", rating: 5, comment: "Packaging was very safe. Will order again!", status: "PENDING", createdAt: new Date().toISOString() },
  ] as ReviewRecord[],
  transfers: [
    { _id: "trf-1", transferNo: "TRF-2026-01", productTitle: "SIDE STAND-PULSAR 2DISC", fromBranch: "Jashore Main Branch", toBranch: "Dhaka Mirpur Hub", quantity: 15, status: "COMPLETED", createdAt: new Date().toISOString() },
    { _id: "trf-2", transferNo: "TRF-2026-02", productTitle: "DRUM PLATE REAR-CT 100", fromBranch: "Dhaka Mirpur Hub", toBranch: "Khulna City Point", quantity: 8, status: "PENDING", createdAt: new Date().toISOString() },
  ] as StockTransferRecord[],
  suppliers: [
    { _id: "sup-1", name: "Md. Anwar Hossain", companyName: "TVS Genuine Parts BD", phone: "01710002211", address: "Tejgaon, Dhaka", dueBalance: 32000, totalPurchased: 540000, isActive: true },
    { _id: "sup-2", name: "Rafiqul Islam", companyName: "Bajaj Spare Imports", phone: "01812345678", address: "Bangshal, Dhaka", dueBalance: 0, totalPurchased: 810000, isActive: true },
    { _id: "sup-3", name: "Shafiqul Alam", companyName: "Lumina Care Distributors", phone: "01999887755", address: "R.N Road, Jashore", dueBalance: 14500, totalPurchased: 225000, isActive: true },
  ] as SupplierRecord[],
  zones: [
    { _id: "zn-1", name: "Khulna Division Zone", code: "ZN-KHL", districts: "Jashore, Khulna, Kushtia, Satkhira", deliveryCharge: 80, isActive: true },
    { _id: "zn-2", name: "Dhaka Metro Zone", code: "ZN-DHK", districts: "Dhaka, Gazipur, Narayanganj", deliveryCharge: 60, isActive: true },
    { _id: "zn-3", name: "Rajshahi & North Zone", code: "ZN-RAJ", districts: "Rajshahi, Pabna, Bogura, Rangpur", deliveryCharge: 120, isActive: true },
  ] as ZoneRecord[],
};

function toSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// --- Categories ---
export async function listCategories(level?: number): Promise<CategoryRecord[]> {
  if (isDatabaseConnected()) {
    const rows = await prisma.category.findMany({
      where: typeof level === "number" ? { level } : undefined,
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => ({
      _id: r.id,
      title: r.title,
      slug: r.slug,
      level: (r.level as 0 | 1 | 2),
      parentId: r.parentId,
      status: (r.status === "HIDDEN" ? "HIDDEN" : "ACTIVE"),
    }));
  }
  return mem.categories.filter((c) => typeof level !== "number" || c.level === level);
}

export async function createCategory(input: {
  title: string;
  level: 0 | 1 | 2;
  parentId?: string | null;
}): Promise<CategoryRecord> {
  const slug = `${toSlug(input.title)}-${Math.floor(100 + Math.random() * 899)}`;
  if (isDatabaseConnected()) {
    const row = await prisma.category.create({
      data: {
        title: input.title.trim().toUpperCase(),
        slug,
        level: input.level,
        parentId: input.parentId || null,
        status: "ACTIVE",
      },
    });
    return {
      _id: row.id,
      title: row.title,
      slug: row.slug,
      level: row.level as 0 | 1 | 2,
      parentId: row.parentId,
      status: "ACTIVE",
    };
  }
  const item: CategoryRecord = {
    _id: `cat-${randomUUID().slice(0, 8)}`,
    title: input.title.trim().toUpperCase(),
    slug,
    level: input.level,
    parentId: input.parentId || null,
    status: "ACTIVE",
  };
  mem.categories.unshift(item);
  return item;
}

// --- Brands ---
export async function listBrands(): Promise<BrandRecord[]> {
  if (isDatabaseConnected()) {
    const rows = await prisma.brand.findMany({ orderBy: { createdAt: "desc" } });
    return rows.map((r) => ({
      _id: r.id,
      name: r.name,
      slug: r.slug,
      origin: r.origin,
      productCount: r.productCount,
      isActive: r.isActive,
    }));
  }
  return mem.brands;
}

export async function createBrand(input: { name: string; origin?: string }): Promise<BrandRecord> {
  const cleanName = input.name.trim().toUpperCase();
  const slug = toSlug(cleanName);
  if (isDatabaseConnected()) {
    const row = await prisma.brand.create({
      data: {
        name: cleanName,
        slug,
        origin: input.origin?.trim() || "International",
        productCount: 0,
        isActive: true,
      },
    });
    return { ...row, _id: row.id };
  }
  const item: BrandRecord = {
    _id: `brd-${randomUUID().slice(0, 8)}`,
    name: cleanName,
    slug,
    origin: input.origin?.trim() || "International",
    productCount: 0,
    isActive: true,
  };
  mem.brands.unshift(item);
  return item;
}

// --- Coupons ---
export async function listCoupons(): Promise<CouponRecord[]> {
  if (isDatabaseConnected()) {
    const rows = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
    return rows.map((r) => ({ ...r, _id: r.id }));
  }
  return mem.coupons;
}

export async function createCoupon(input: {
  code: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  minSpend?: number;
  usageLimit?: number;
  expiresAt?: string;
}): Promise<CouponRecord> {
  const code = input.code.trim().toUpperCase();
  const expiresAt =
    input.expiresAt ||
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  if (isDatabaseConnected()) {
    const row = await prisma.coupon.create({
      data: {
        code,
        discountType: input.discountType,
        discountValue: input.discountValue,
        minSpend: input.minSpend ?? 0,
        usageLimit: input.usageLimit ?? 100,
        usedCount: 0,
        expiresAt,
        isActive: true,
      },
    });
    return { ...row, _id: row.id };
  }
  const item: CouponRecord = {
    _id: `cpn-${randomUUID().slice(0, 8)}`,
    code,
    discountType: input.discountType,
    discountValue: input.discountValue,
    minSpend: input.minSpend ?? 0,
    usageLimit: input.usageLimit ?? 100,
    usedCount: 0,
    expiresAt,
    isActive: true,
  };
  mem.coupons.unshift(item);
  return item;
}

export async function toggleCoupon(id: string): Promise<CouponRecord | null> {
  if (isDatabaseConnected()) {
    const existing = await prisma.coupon.findUnique({ where: { id } });
    if (!existing) return null;
    const updated = await prisma.coupon.update({
      where: { id },
      data: { isActive: !existing.isActive },
    });
    return { ...updated, _id: updated.id };
  }
  const idx = mem.coupons.findIndex((c) => c._id === id);
  if (idx === -1) return null;
  mem.coupons[idx] = { ...mem.coupons[idx], isActive: !mem.coupons[idx].isActive };
  return mem.coupons[idx];
}

// --- Reviews ---
export async function listReviews(): Promise<ReviewRecord[]> {
  if (isDatabaseConnected()) {
    const rows = await prisma.review.findMany({ orderBy: { createdAt: "desc" } });
    return rows.map((r) => ({
      ...r,
      _id: r.id,
      createdAt: r.createdAt.toISOString(),
    }));
  }
  return mem.reviews;
}

export async function updateReviewStatus(
  id: string,
  status: ReviewRecord["status"]
): Promise<ReviewRecord | null> {
  if (isDatabaseConnected()) {
    const updated = await prisma.review.update({
      where: { id },
      data: { status },
    });
    return {
      ...updated,
      _id: updated.id,
      createdAt: updated.createdAt.toISOString(),
    };
  }
  const idx = mem.reviews.findIndex((r) => r._id === id);
  if (idx === -1) return null;
  mem.reviews[idx] = { ...mem.reviews[idx], status };
  return mem.reviews[idx];
}

// --- Stock Transfers ---
export async function listTransfers(): Promise<StockTransferRecord[]> {
  if (isDatabaseConnected()) {
    const rows = await prisma.stockTransfer.findMany({
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => ({
      ...r,
      _id: r.id,
      createdAt: r.createdAt.toISOString(),
    }));
  }
  return mem.transfers;
}

export async function createTransfer(input: {
  productTitle: string;
  fromBranch: string;
  toBranch: string;
  quantity: number;
}): Promise<StockTransferRecord> {
  const transferNo = `TRF-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;
  if (isDatabaseConnected()) {
    const row = await prisma.stockTransfer.create({
      data: {
        transferNo,
        productTitle: input.productTitle,
        fromBranch: input.fromBranch,
        toBranch: input.toBranch,
        quantity: Math.max(1, input.quantity),
        status: "COMPLETED",
      },
    });
    return {
      ...row,
      _id: row.id,
      createdAt: row.createdAt.toISOString(),
    };
  }
  const item: StockTransferRecord = {
    _id: `trf-${randomUUID().slice(0, 8)}`,
    transferNo,
    productTitle: input.productTitle,
    fromBranch: input.fromBranch,
    toBranch: input.toBranch,
    quantity: Math.max(1, input.quantity),
    status: "COMPLETED",
    createdAt: new Date().toISOString(),
  };
  mem.transfers.unshift(item);
  return item;
}

// --- Suppliers ---
export async function listSuppliers(): Promise<SupplierRecord[]> {
  if (isDatabaseConnected()) {
    const rows = await prisma.supplier.findMany({ orderBy: { createdAt: "desc" } });
    return rows.map((r) => ({ ...r, _id: r.id }));
  }
  return mem.suppliers;
}

export async function createSupplier(input: {
  name: string;
  companyName: string;
  phone: string;
  address?: string;
}): Promise<SupplierRecord> {
  if (isDatabaseConnected()) {
    const row = await prisma.supplier.create({
      data: {
        name: input.name,
        companyName: input.companyName,
        phone: input.phone,
        address: input.address || "",
        dueBalance: 0,
        totalPurchased: 0,
        isActive: true,
      },
    });
    return { ...row, _id: row.id };
  }
  const item: SupplierRecord = {
    _id: `sup-${randomUUID().slice(0, 8)}`,
    name: input.name,
    companyName: input.companyName,
    phone: input.phone,
    address: input.address || "",
    dueBalance: 0,
    totalPurchased: 0,
    isActive: true,
  };
  mem.suppliers.unshift(item);
  return item;
}

// --- Zones ---
export async function listZones(): Promise<ZoneRecord[]> {
  if (isDatabaseConnected()) {
    const rows = await prisma.zone.findMany({ orderBy: { createdAt: "desc" } });
    return rows.map((r) => ({ ...r, _id: r.id }));
  }
  return mem.zones;
}

export async function createZone(input: {
  name: string;
  code: string;
  districts?: string;
  deliveryCharge?: number;
}): Promise<ZoneRecord> {
  if (isDatabaseConnected()) {
    const row = await prisma.zone.create({
      data: {
        name: input.name,
        code: input.code.toUpperCase(),
        districts: input.districts || "",
        deliveryCharge: input.deliveryCharge ?? 100,
        isActive: true,
      },
    });
    return { ...row, _id: row.id };
  }
  const item: ZoneRecord = {
    _id: `zn-${randomUUID().slice(0, 8)}`,
    name: input.name,
    code: input.code.toUpperCase(),
    districts: input.districts || "",
    deliveryCharge: input.deliveryCharge ?? 100,
    isActive: true,
  };
  mem.zones.unshift(item);
  return item;
}
