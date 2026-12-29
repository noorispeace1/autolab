import jwt from "jsonwebtoken";
import type { Request, Response } from "express";
import { env } from "../config/env";
import {
  createCustomerReturn,
  createSupplierReturn,
  deleteCustomerReturn,
  deleteSupplierReturn,
  getReturnsOverview,
  updateCustomerReturn,
  updateSupplierReturn,
  type ReturnProcessorInfo,
} from "../services/returnsStore";

function resolveProcessor(req: Request): ReturnProcessorInfo {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  if (token) {
    try {
      const decoded = jwt.verify(token, env.jwtSecret) as {
        name?: string;
        role?: string;
        email?: string;
      };
      if (decoded?.name || decoded?.email) {
        return {
          name: decoded.name || "Super Admin",
          role: decoded.role || "Super Admin",
          email: decoded.email || env.admin.email,
        };
      }
    } catch {
      // Fall back to request body / default
    }
  }
  if (req.body?.processedByName) {
    return {
      name: String(req.body.processedByName),
      role: String(req.body.processedByRole || "Super Admin"),
      email: String(req.body.processedByEmail || env.admin.email),
    };
  }
  return {
    name: env.admin.name || "Super Admin",
    role: "Super Admin",
    email: env.admin.email || "admin@autolab.com.bd",
  };
}

export async function getReturnsOverviewHandler(req: Request, res: Response) {
  const { branchId, dateFilter, startDate, endDate, q } = req.query;
  const data = await getReturnsOverview({
    branchId: typeof branchId === "string" ? branchId : "all",
    dateFilter: typeof dateFilter === "string" ? dateFilter : "all",
    startDate: typeof startDate === "string" ? startDate : undefined,
    endDate: typeof endDate === "string" ? endDate : undefined,
    q: typeof q === "string" ? q : undefined,
  });
  res.json({ ok: true, data });
}

export async function createCustomerReturnHandler(req: Request, res: Response) {
  try {
    const created = await createCustomerReturn({
      orderId: String(req.body?.orderId || ""),
      reasonCode: req.body?.reasonCode ? String(req.body.reasonCode) : undefined,
      reason: req.body?.reason ? String(req.body.reason) : undefined,
      refundMethod: req.body?.refundMethod,
      notes: req.body?.notes ? String(req.body.notes) : undefined,
      restoreStock:
        typeof req.body?.restoreStock === "boolean"
          ? req.body.restoreStock
          : true,
      items: Array.isArray(req.body?.items) ? req.body.items : undefined,
      returnAmount:
        typeof req.body?.returnAmount === "number"
          ? req.body.returnAmount
          : undefined,
      processor: resolveProcessor(req),
    });
    res.status(201).json({ ok: true, data: created });
  } catch (err) {
    res.status(400).json({
      ok: false,
      message: (err as Error).message || "Failed to create customer return",
    });
  }
}

export async function updateCustomerReturnHandler(req: Request, res: Response) {
  try {
    const updated = await updateCustomerReturn(String(req.params.id), req.body);
    if (!updated) {
      res.status(404).json({ ok: false, message: "Return record not found" });
      return;
    }
    res.json({ ok: true, data: updated });
  } catch (err) {
    res.status(400).json({
      ok: false,
      message: (err as Error).message || "Failed to update return record",
    });
  }
}

export async function deleteCustomerReturnHandler(req: Request, res: Response) {
  const revert = req.query.revert !== "false";
  const result = await deleteCustomerReturn(String(req.params.id), revert);
  if (!result) {
    res.status(404).json({ ok: false, message: "Return record not found" });
    return;
  }
  res.json({ ok: true, data: result });
}

export async function createSupplierReturnHandler(req: Request, res: Response) {
  try {
    const created = await createSupplierReturn({
      type: req.body?.type || "SUPPLIER_RETURN",
      branchId: req.body?.branchId ? String(req.body.branchId) : undefined,
      purchaseId: req.body?.purchaseId ? String(req.body.purchaseId) : undefined,
      supplierName: req.body?.supplierName
        ? String(req.body.supplierName)
        : undefined,
      supplierPhone: req.body?.supplierPhone
        ? String(req.body.supplierPhone)
        : undefined,
      productId: String(req.body?.productId || ""),
      quantity: Number(req.body?.quantity || 0),
      unitCost:
        typeof req.body?.unitCost === "number" ? req.body.unitCost : undefined,
      reasonCode: req.body?.reasonCode ? String(req.body.reasonCode) : undefined,
      reason: req.body?.reason ? String(req.body.reason) : undefined,
      notes: req.body?.notes ? String(req.body.notes) : undefined,
      markPurchaseCancelled: Boolean(req.body?.markPurchaseCancelled),
      processor: resolveProcessor(req),
    });
    res.status(201).json({ ok: true, data: created });
  } catch (err) {
    res.status(400).json({
      ok: false,
      message:
        (err as Error).message ||
        "Failed to create supplier return / stock adjustment",
    });
  }
}

export async function updateSupplierReturnHandler(req: Request, res: Response) {
  const updated = await updateSupplierReturn(String(req.params.id), req.body);
  if (!updated) {
    res.status(404).json({ ok: false, message: "Adjustment record not found" });
    return;
  }
  res.json({ ok: true, data: updated });
}

export async function deleteSupplierReturnHandler(req: Request, res: Response) {
  const reverse = req.query.reverse !== "false";
  const result = await deleteSupplierReturn(String(req.params.id), reverse);
  if (!result) {
    res.status(404).json({ ok: false, message: "Adjustment record not found" });
    return;
  }
  res.json({ ok: true, data: result });
}
