import type { Request, Response } from "express";
import { addNotification } from "../notifications/notification.service";
import {
  bulkApplyProductCommission,
  createDealerOrder,
  createDealerSettlement,
  createManagedDealer,
  deleteDealerOrder,
  deleteManagedDealer,
  deleteTierSetting,
  getDealerOrders,
  getDealerSettings,
  getDealershipOverview,
  saveProductCommissionOverride,
  transferSalesOfficer,
  updateDealerOrderCollection,
  updateDealerOrderStatus,
  updateGeneralDealerPolicy,
  updateManagedDealer,
  updateSettlementStatus,
  updateTierSettings,
  upsertTierSetting,
} from "./dealership.service";

export async function getDealershipOverviewHandler(req: Request, res: Response) {
  const data = getDealershipOverview({
    q: typeof req.query.q === "string" ? req.query.q : undefined,
    tier: typeof req.query.tier === "string" ? req.query.tier : undefined,
    status: typeof req.query.status === "string" ? req.query.status : undefined,
    zone: typeof req.query.zone === "string" ? req.query.zone : undefined,
  });
  res.json({ ok: true, data });
}

export async function createManagedDealerHandler(req: Request, res: Response) {
  const data = createManagedDealer(req.body);
  addNotification({
    type: "DEALER",
    audience: "ADMIN",
    title: `New Dealer Added: ${data.shopName}`,
    message: `${data.name} (${data.phone}) joined Zone ${data.zone} (${data.tier} tier).`,
    linkSection: "dealers",
    linkHref: "/admin",
  });
  res.status(201).json({ ok: true, data });
}

export async function updateManagedDealerHandler(req: Request, res: Response) {
  const updated = updateManagedDealer(String(req.params.id), req.body);
  if (!updated) {
    res.status(404).json({ ok: false, message: "Dealer not found" });
    return;
  }
  res.json({ ok: true, data: updated });
}

export async function deleteManagedDealerHandler(req: Request, res: Response) {
  const removed = deleteManagedDealer(String(req.params.id));
  if (!removed) {
    res.status(404).json({ ok: false, message: "Dealer not found" });
    return;
  }
  res.json({ ok: true, data: { deleted: true } });
}

export async function transferSoHandler(req: Request, res: Response) {
  const updated = transferSalesOfficer({
    dealerId: String(req.body?.dealerId || ""),
    toSalesOfficerId: req.body?.toSalesOfficerId,
    toDealerId: req.body?.toDealerId,
  });
  if (!updated) {
    res.status(404).json({ ok: false, message: "Dealer or SO not found" });
    return;
  }
  res.json({ ok: true, data: updated });
}

export async function createSettlementHandler(req: Request, res: Response) {
  const created = createDealerSettlement(req.body);
  if (!created) {
    res.status(404).json({ ok: false, message: "Dealer not found" });
    return;
  }
  addNotification({
    type: "SETTLEMENT",
    audience: "ADMIN",
    title: `New Dealer Settlement (${created.referenceNo})`,
    message: `${created.dealerName} submitted ৳${created.amount.toLocaleString("en-BD")} via ${created.paymentMethod}.`,
    linkSection: "dealer-ledger",
    linkHref: "/admin",
  });
  res.status(201).json({ ok: true, data: created });
}

export async function updateSettlementStatusHandler(
  req: Request,
  res: Response
) {
  const updated = updateSettlementStatus(
    String(req.params.id),
    req.body?.status,
    req.body?.approvedBy || "Super Admin"
  );
  if (!updated) {
    res.status(404).json({ ok: false, message: "Settlement not found" });
    return;
  }
  res.json({ ok: true, data: updated });
}

export async function updateTierSettingsHandler(req: Request, res: Response) {
  const settings = Array.isArray(req.body?.settings) ? req.body.settings : [];
  res.json({ ok: true, data: updateTierSettings(settings) });
}

export async function getDealerOrdersHandler(req: Request, res: Response) {
  const data = getDealerOrders({
    q: typeof req.query.q === "string" ? req.query.q : undefined,
    dealerId:
      typeof req.query.dealerId === "string" ? req.query.dealerId : undefined,
    status: typeof req.query.status === "string" ? req.query.status : undefined,
    soCollection:
      typeof req.query.soCollection === "string"
        ? req.query.soCollection
        : undefined,
  });
  res.json({ ok: true, data });
}

export async function createDealerOrderHandler(req: Request, res: Response) {
  const created = createDealerOrder(req.body || {});
  if (created === null) {
    res.status(404).json({ ok: false, message: "Dealer not found" });
    return;
  }
  if (created === "EMPTY_ITEMS") {
    res
      .status(400)
      .json({ ok: false, message: "At least one order item is required" });
    return;
  }
  addNotification({
    type: "ORDER",
    audience: "ADMIN",
    title: `New Dealer Order #${created.orderNumber}`,
    message: `${created.dealerShopName} ordered ৳${created.netPayable.toLocaleString("en-BD")} (${created.items.length} item(s)).`,
    linkSection: "dealer-orders",
    linkHref: "/admin",
  });
  res.status(201).json({ ok: true, data: created });
}

export async function updateDealerOrderStatusHandler(
  req: Request,
  res: Response
) {
  const updated = updateDealerOrderStatus(
    String(req.params.id),
    req.body?.status
  );
  if (!updated) {
    res.status(404).json({ ok: false, message: "Dealer order not found" });
    return;
  }
  res.json({ ok: true, data: updated });
}

export async function updateDealerOrderCollectionHandler(
  req: Request,
  res: Response
) {
  const updated = updateDealerOrderCollection(
    String(req.params.id),
    req.body?.soCollectionStatus
  );
  if (!updated) {
    res.status(404).json({ ok: false, message: "Dealer order not found" });
    return;
  }
  res.json({ ok: true, data: updated });
}

export async function deleteDealerOrderHandler(req: Request, res: Response) {
  const removed = deleteDealerOrder(String(req.params.id));
  if (!removed) {
    res.status(404).json({ ok: false, message: "Dealer order not found" });
    return;
  }
  res.json({ ok: true, data: { deleted: true } });
}

export async function getDealerSettingsHandler(_req: Request, res: Response) {
  res.json({ ok: true, data: getDealerSettings() });
}

export async function upsertTierSettingHandler(req: Request, res: Response) {
  const saved = upsertTierSetting(req.body || {});
  if (!saved) {
    res.status(400).json({ ok: false, message: "Tier code is required" });
    return;
  }
  res.status(201).json({ ok: true, data: saved });
}

export async function deleteTierSettingHandler(req: Request, res: Response) {
  const removed = deleteTierSetting(String(req.params.tier));
  if (!removed) {
    res.status(404).json({ ok: false, message: "Tier not found" });
    return;
  }
  res.json({ ok: true, data: { deleted: true } });
}

export async function saveProductOverrideHandler(req: Request, res: Response) {
  const saved = saveProductCommissionOverride({
    productId: String(req.params.productId),
    wholesalePrice:
      typeof req.body?.wholesalePrice === "number"
        ? req.body.wholesalePrice
        : undefined,
    useCustomCommission: Boolean(req.body?.useCustomCommission),
    commissionPercent: Number(req.body?.commissionPercent || 0),
  });
  if (!saved) {
    res.status(400).json({ ok: false, message: "Product ID is required" });
    return;
  }
  res.json({ ok: true, data: saved });
}

export async function bulkProductOverrideHandler(req: Request, res: Response) {
  const result = bulkApplyProductCommission({
    productIds: Array.isArray(req.body?.productIds) ? req.body.productIds : [],
    useCustomCommission: Boolean(req.body?.useCustomCommission),
    commissionPercent: Number(req.body?.commissionPercent || 0),
  });
  res.json({ ok: true, data: result });
}

export async function updateGeneralPolicyHandler(req: Request, res: Response) {
  res.json({ ok: true, data: updateGeneralDealerPolicy(req.body || {}) });
}
