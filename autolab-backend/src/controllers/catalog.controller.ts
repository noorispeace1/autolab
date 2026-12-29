import type { Request, Response } from "express";
import {
  createBrand,
  createCategory,
  createCoupon,
  createSupplier,
  createTransfer,
  createZone,
  listBangladeshDivisions,
  listBrands,
  listCategories,
  listCoupons,
  listReviews,
  listSuppliers,
  listTransfers,
  listZones,
  resolveZoneByAddress,
  toggleCoupon,
  updateReviewStatus,
} from "../services/catalogStore";

export async function getCategoriesHandler(req: Request, res: Response) {
  const levelParam = req.query.level;
  const level =
    typeof levelParam === "string" && levelParam !== ""
      ? Number(levelParam)
      : undefined;
  const data = await listCategories(Number.isFinite(level) ? level : undefined);
  res.json({ ok: true, data });
}

export async function createCategoryHandler(req: Request, res: Response) {
  const data = await createCategory({
    title: String(req.body?.title || ""),
    level: (Number(req.body?.level ?? 0) as 0 | 1 | 2),
    parentId: req.body?.parentId || null,
  });
  res.status(201).json({ ok: true, data });
}

export async function getBrandsHandler(_req: Request, res: Response) {
  res.json({ ok: true, data: await listBrands() });
}

export async function createBrandHandler(req: Request, res: Response) {
  const data = await createBrand({
    name: String(req.body?.name || ""),
    origin: req.body?.origin,
  });
  res.status(201).json({ ok: true, data });
}

export async function getCouponsHandler(_req: Request, res: Response) {
  res.json({ ok: true, data: await listCoupons() });
}

export async function createCouponHandler(req: Request, res: Response) {
  const data = await createCoupon({
    code: String(req.body?.code || ""),
    discountType: req.body?.discountType === "FIXED" ? "FIXED" : "PERCENT",
    discountValue: Number(req.body?.discountValue || 10),
    minSpend: Number(req.body?.minSpend || 0),
    usageLimit: Number(req.body?.usageLimit || 100),
    expiresAt: req.body?.expiresAt,
  });
  res.status(201).json({ ok: true, data });
}

export async function toggleCouponHandler(req: Request, res: Response) {
  const updated = await toggleCoupon(String(req.params.id));
  if (!updated) {
    res.status(404).json({ ok: false, message: "Coupon not found" });
    return;
  }
  res.json({ ok: true, data: updated });
}

export async function getReviewsHandler(_req: Request, res: Response) {
  res.json({ ok: true, data: await listReviews() });
}

export async function updateReviewStatusHandler(req: Request, res: Response) {
  const status = req.body?.status;
  const updated = await updateReviewStatus(String(req.params.id), status);
  if (!updated) {
    res.status(404).json({ ok: false, message: "Review not found" });
    return;
  }
  res.json({ ok: true, data: updated });
}

export async function getTransfersHandler(_req: Request, res: Response) {
  res.json({ ok: true, data: await listTransfers() });
}

export async function createTransferHandler(req: Request, res: Response) {
  const data = await createTransfer({
    productTitle: String(req.body?.productTitle || ""),
    fromBranch: String(req.body?.fromBranch || "Jashore Main Branch"),
    toBranch: String(req.body?.toBranch || "Dhaka Mirpur Hub"),
    quantity: Number(req.body?.quantity || 1),
  });
  res.status(201).json({ ok: true, data });
}

export async function getSuppliersHandler(_req: Request, res: Response) {
  res.json({ ok: true, data: await listSuppliers() });
}

export async function createSupplierHandler(req: Request, res: Response) {
  const data = await createSupplier({
    name: String(req.body?.name || ""),
    companyName: String(req.body?.companyName || ""),
    phone: String(req.body?.phone || ""),
    address: req.body?.address,
  });
  res.status(201).json({ ok: true, data });
}

export async function getZonesHandler(req: Request, res: Response) {
  const typeParam = typeof req.query.type === "string" ? req.query.type.toUpperCase() : undefined;
  const type =
    typeParam === "DIVISION" || typeParam === "CUSTOM" ? typeParam : undefined;
  const activeOnly = req.query.activeOnly === "true";
  res.json({ ok: true, data: await listZones({ type, activeOnly }) });
}

export async function getBangladeshDivisionsHandler(_req: Request, res: Response) {
  res.json({ ok: true, data: await listBangladeshDivisions() });
}

export async function resolveZoneHandler(req: Request, res: Response) {
  const address = typeof req.query.address === "string" ? req.query.address : "";
  res.json({ ok: true, data: await resolveZoneByAddress(address) });
}

export async function createZoneHandler(req: Request, res: Response) {
  try {
    const data = await createZone({
      name: String(req.body?.name || ""),
      code: String(req.body?.code || ""),
      bnName: req.body?.bnName ? String(req.body.bnName) : undefined,
      districts: req.body?.districts ? String(req.body.districts) : undefined,
      aliases: Array.isArray(req.body?.aliases)
        ? req.body.aliases.map((a: unknown) => String(a))
        : undefined,
      deliveryCharge: Number(req.body?.deliveryCharge ?? 100),
    });
    res.status(201).json({ ok: true, data });
  } catch (err) {
    res.status(400).json({
      ok: false,
      message: (err as Error).message || "Failed to create zone",
    });
  }
}
