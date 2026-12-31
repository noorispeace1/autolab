import { ZoneType as PrismaZoneType, type Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { isDatabaseConnected, prisma } from "../../../config/database";
import {
  BANGLADESH_DIVISION_ZONES,
  resolveZoneFromAddress,
  type ZoneType,
} from "../../../constants/bangladeshDivisions";

function toDecimalNum(value: Prisma.Decimal | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  return typeof value === "number" ? value : Number(value);
}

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
  bnName?: string;
  code: string;
  districts: string;
  deliveryCharge: number;
  type?: ZoneType;
  isDefault?: boolean;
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
  zones: BANGLADESH_DIVISION_ZONES.map((d) => ({
    _id: d._id,
    name: d.name,
    bnName: d.bnName,
    code: d.code,
    districts: d.districts,
    deliveryCharge: d.deliveryCharge,
    type: d.type,
    isDefault: d.isDefault,
    isActive: d.isActive,
  })) as ZoneRecord[],
};

function toSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// Helper to check if a Prisma error is a missing table / unmigrated schema issue
function isMissingTableOrClientError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: string }).code;
  const message = String((err as { message?: string }).message || "");
  return (
    code === "P2021" ||
    code === "P2022" ||
    message.includes("does not exist in the current database") ||
    message.includes("Cannot read properties of undefined")
  );
}

let warnedMissingZonesTable = false;

function warnZonesFallback(err: unknown) {
  if (warnedMissingZonesTable) return;
  warnedMissingZonesTable = true;
  console.warn(
    `[Zones] Falling back to static Bangladesh divisions (${(err as Error)?.message || "table unavailable"}). Run "npx prisma migrate deploy && npm run seed" and restart the server to persist zones in PostgreSQL.`
  );
}

// --- Categories (not yet in multi-file Prisma schema; served from memory store) ---
export async function listCategories(level?: number): Promise<CategoryRecord[]> {
  return mem.categories.filter((c) => typeof level !== "number" || c.level === level);
}

export async function createCategory(input: {
  title: string;
  level: 0 | 1 | 2;
  parentId?: string | null;
}): Promise<CategoryRecord> {
  const slug = `${toSlug(input.title)}-${Math.floor(100 + Math.random() * 899)}`;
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

// --- Brands (not yet in multi-file Prisma schema; served from memory store) ---
export async function listBrands(): Promise<BrandRecord[]> {
  return mem.brands;
}

export async function createBrand(input: { name: string; origin?: string }): Promise<BrandRecord> {
  const cleanName = input.name.trim().toUpperCase();
  const slug = toSlug(cleanName);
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

// --- Coupons (not yet in multi-file Prisma schema; served from memory store) ---
export async function listCoupons(): Promise<CouponRecord[]> {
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
  const idx = mem.coupons.findIndex((c) => c._id === id);
  if (idx === -1) return null;
  mem.coupons[idx] = { ...mem.coupons[idx], isActive: !mem.coupons[idx].isActive };
  return mem.coupons[idx];
}

// --- Reviews (not yet in multi-file Prisma schema; served from memory store) ---
export async function listReviews(): Promise<ReviewRecord[]> {
  return mem.reviews;
}

export async function updateReviewStatus(
  id: string,
  status: ReviewRecord["status"]
): Promise<ReviewRecord | null> {
  const idx = mem.reviews.findIndex((r) => r._id === id);
  if (idx === -1) return null;
  mem.reviews[idx] = { ...mem.reviews[idx], status };
  return mem.reviews[idx];
}

// --- Stock Transfers (not yet in multi-file Prisma schema; served from memory store) ---
export async function listTransfers(): Promise<StockTransferRecord[]> {
  return mem.transfers;
}

export async function createTransfer(input: {
  productTitle: string;
  fromBranch: string;
  toBranch: string;
  quantity: number;
}): Promise<StockTransferRecord> {
  const transferNo = `TRF-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;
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

// --- Suppliers (backed by Prisma `Supplier` + computed `totalPurchased` from `Purchase`) ---
export async function listSuppliers(): Promise<SupplierRecord[]> {
  if (isDatabaseConnected()) {
    try {
      const [rows, purchaseTotals] = await Promise.all([
        prisma.supplier.findMany({ orderBy: { createdAt: "desc" } }),
        prisma.purchase.groupBy({
          by: ["supplierId"],
          where: { supplierId: { not: null }, status: { not: "CANCELLED" } },
          _sum: { totalAmount: true },
        }),
      ]);
      const totalsBySupplier = new Map<string, number>();
      for (const agg of purchaseTotals) {
        if (agg.supplierId) {
          totalsBySupplier.set(agg.supplierId, toDecimalNum(agg._sum.totalAmount));
        }
      }
      return rows.map((r) => ({
        _id: r.id,
        name: r.name,
        companyName: r.companyName,
        phone: r.phone,
        address: r.address,
        dueBalance: toDecimalNum(r.dueBalance),
        totalPurchased: totalsBySupplier.get(r.id) ?? 0,
        isActive: r.isActive,
      }));
    } catch (err) {
      if (!isMissingTableOrClientError(err)) throw err;
    }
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
    try {
      const row = await prisma.supplier.create({
        data: {
          name: input.name,
          companyName: input.companyName,
          phone: input.phone,
          address: input.address || "",
          dueBalance: 0,
          isActive: true,
        },
      });
      return {
        _id: row.id,
        name: row.name,
        companyName: row.companyName,
        phone: row.phone,
        address: row.address,
        dueBalance: toDecimalNum(row.dueBalance),
        totalPurchased: 0,
        isActive: row.isActive,
      };
    } catch (err) {
      if (!isMissingTableOrClientError(err)) throw err;
    }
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

// --- Zones (8 Bangladesh Divisions + Custom Zones backed by Prisma with safe fallback) ---
function mapPrismaZone(row: {
  id: string;
  name: string;
  bnName: string;
  code: string;
  districts: string;
  deliveryCharge: Prisma.Decimal;
  type: PrismaZoneType;
  isDefault: boolean;
  isActive: boolean;
}): ZoneRecord {
  return {
    _id: row.id,
    name: row.name,
    bnName: row.bnName || undefined,
    code: row.code,
    districts: row.districts,
    deliveryCharge: toDecimalNum(row.deliveryCharge),
    type: row.type === PrismaZoneType.DIVISION ? "DIVISION" : "CUSTOM",
    isDefault: row.isDefault,
    isActive: row.isActive,
  };
}

function getStaticDivisions(): ZoneRecord[] {
  return BANGLADESH_DIVISION_ZONES.map((d) => ({
    _id: d._id,
    name: d.name,
    bnName: d.bnName,
    code: d.code,
    districts: d.districts,
    deliveryCharge: d.deliveryCharge,
    type: "DIVISION",
    isDefault: d.isDefault,
    isActive: d.isActive,
  }));
}

export async function listBangladeshDivisions(): Promise<ZoneRecord[]> {
  if (isDatabaseConnected()) {
    try {
      const rows = await prisma.zone.findMany({
        where: { type: PrismaZoneType.DIVISION, isActive: true },
        orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      });
      if (rows.length > 0) return rows.map(mapPrismaZone);
    } catch (err) {
      if (!isMissingTableOrClientError(err)) throw err;
      warnZonesFallback(err);
    }
  }
  return getStaticDivisions();
}

function mergeWithDivisions(customRows: ZoneRecord[]): ZoneRecord[] {
  const divisions = getStaticDivisions();
  const divisionCodes = new Set(divisions.map((d) => d.code.toUpperCase()));
  const uniqueCustom = customRows
    .filter((z) => z.type !== "DIVISION" && !divisionCodes.has(z.code.toUpperCase()))
    .map((z) => ({
      ...z,
      type: "CUSTOM" as const,
      isDefault: false,
    }));
  return [...divisions, ...uniqueCustom];
}

export async function listZones(options?: {
  type?: ZoneType;
  activeOnly?: boolean;
}): Promise<ZoneRecord[]> {
  if (isDatabaseConnected()) {
    try {
      const rows = await prisma.zone.findMany({
        where: {
          ...(options?.activeOnly ? { isActive: true } : {}),
          ...(options?.type
            ? {
                type:
                  options.type === "DIVISION"
                    ? PrismaZoneType.DIVISION
                    : PrismaZoneType.CUSTOM,
              }
            : {}),
        },
        orderBy: [{ type: "asc" }, { isDefault: "desc" }, { name: "asc" }],
      });
      if (rows.length > 0 || options?.type === "CUSTOM") {
        return rows.map(mapPrismaZone);
      }
      return getStaticDivisions().filter(
        (d) => !options?.activeOnly || d.isActive
      );
    } catch (err) {
      if (!isMissingTableOrClientError(err)) throw err;
      warnZonesFallback(err);
    }
  }

  const all = mergeWithDivisions(mem.zones);
  return all.filter((z) => {
    if (options?.activeOnly && !z.isActive) return false;
    if (options?.type && z.type !== options.type) return false;
    return true;
  });
}

export async function resolveZoneByAddress(address: string): Promise<{
  zone: ZoneRecord | null;
  defaultZone: ZoneRecord;
  matchedBy: "ADDRESS" | "DEFAULT";
}> {
  const allZones = await listZones({ activeOnly: true });
  const fallbackDivisions = await listBangladeshDivisions();
  const defaultZone =
    allZones.find((z) => z.isDefault) ?? fallbackDivisions[0];
  const matched = resolveZoneFromAddress(address, allZones);
  return {
    zone: matched,
    defaultZone,
    matchedBy: matched ? "ADDRESS" : "DEFAULT",
  };
}

export async function createZone(input: {
  name: string;
  code: string;
  bnName?: string;
  districts?: string;
  aliases?: string[];
  deliveryCharge?: number;
}): Promise<ZoneRecord> {
  const name = input.name.trim();
  const code = input.code.trim().toUpperCase();
  const bnName = (input.bnName || "").trim();
  const districts = (input.districts || "").trim();
  const aliases = Array.isArray(input.aliases)
    ? input.aliases.map((a) => a.trim().toLowerCase()).filter(Boolean)
    : [];
  const deliveryCharge = Math.max(
    0,
    Math.round(
      (Number.isFinite(input.deliveryCharge) ? Number(input.deliveryCharge) : 100) * 100
    ) / 100
  );

  if (!name) throw new Error("Zone name is required");
  if (!code) throw new Error("Zone code is required");

  const existing = await listZones();
  if (existing.some((z) => z.code.toUpperCase() === code)) {
    throw new Error(`Zone code "${code}" already exists`);
  }

  if (isDatabaseConnected()) {
    try {
      const row = await prisma.zone.create({
        data: {
          name,
          bnName,
          code,
          districts,
          aliases,
          deliveryCharge,
          type: PrismaZoneType.CUSTOM,
          isDefault: false,
          isActive: true,
        },
      });
      return mapPrismaZone(row);
    } catch (err) {
      if (!isMissingTableOrClientError(err)) throw err;
      warnZonesFallback(err);
    }
  }

  const item: ZoneRecord = {
    _id: `zn-${randomUUID().slice(0, 8)}`,
    name,
    bnName: bnName || undefined,
    code,
    districts,
    deliveryCharge,
    type: "CUSTOM",
    isDefault: false,
    isActive: true,
  };
  mem.zones.push(item);
  return item;
}
