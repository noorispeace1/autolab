import type { Request, Response } from "express";
import type { AdminRequest } from "../../../middleware/requireAdmin";
import {
  createInvestorApplication,
  deleteInvestorApplication,
  getInvestorApplicationById,
  listInvestorApplications,
  updateInvestorApplicationStatus,
} from "./investor.service";
import { addNotification } from "../notifications/notification.service";

export async function applyInvestorHandler(req: Request, res: Response) {
  const body = req.body || {};
  if (
    !body.fullName?.trim() ||
    !body.phone?.trim() ||
    !body.email?.trim() ||
    !body.city?.trim() ||
    !body.message?.trim()
  ) {
    res.status(400).json({
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Full name, phone, email, city, and message are required.",
    });
    return;
  }

  const created = createInvestorApplication({
    fullName: body.fullName,
    phone: body.phone,
    email: body.email,
    city: body.city,
    investmentAmount: Number(body.investmentAmount || 0),
    plan: body.plan,
    organization: body.organization,
    nidNumber: body.nidNumber,
    message: body.message,
  });

  res.status(201).json({ ok: true, data: created });
  addNotification({
    type: "INVESTOR",
    audience: "ADMIN",
    title: `New Investor Application (${created.referenceNo})`,
    message: `${created.fullName} applied for ${created.plan} plan (৳${created.investmentAmount.toLocaleString("en-BD")}).`,
    linkSection: "investors",
    linkHref: "/admin",
  });
}

export async function listInvestorsHandler(req: AdminRequest, res: Response) {
  const data = listInvestorApplications({
    status: typeof req.query.status === "string" ? req.query.status : undefined,
    q: typeof req.query.q === "string" ? req.query.q : undefined,
  });
  res.json({ ok: true, data });
}

export async function getInvestorByIdHandler(req: AdminRequest, res: Response) {
  const found = getInvestorApplicationById(String(req.params.id));
  if (!found) {
    res.status(404).json({ ok: false, message: "Investor application not found" });
    return;
  }
  res.json({ ok: true, data: found });
}

export async function updateInvestorStatusHandler(
  req: AdminRequest,
  res: Response
) {
  const updated = updateInvestorApplicationStatus(
    String(req.params.id),
    req.body?.status,
    req.adminUser?.name || "Super Admin",
    typeof req.body?.adminNote === "string" ? req.body.adminNote : undefined
  );
  if (!updated) {
    res.status(404).json({
      ok: false,
      message: "Investor application not found or invalid status",
    });
    return;
  }
  addNotification({
    type: "INVESTOR",
    audience: "USER",
    targetEmail: updated.email,
    title: `Investor Application ${updated.status}`,
    message: `Your application (${updated.referenceNo}) has been marked as ${updated.status}${updated.adminNote ? `: ${updated.adminNote}` : "."}`,
    linkHref: "/user/dashboard",
  });
  addNotification({
    type: "INVESTOR",
    audience: "ADMIN",
    title: `Investor ${updated.referenceNo} → ${updated.status}`,
    message: `${updated.fullName}'s application updated by ${updated.reviewedBy}.`,
    linkSection: "investors",
    linkHref: "/admin",
  });
  res.json({ ok: true, data: updated });
}

export async function deleteInvestorHandler(req: AdminRequest, res: Response) {
  const removed = deleteInvestorApplication(String(req.params.id));
  if (!removed) {
    res.status(404).json({ ok: false, message: "Investor application not found" });
    return;
  }
  res.json({ ok: true, data: { deleted: true } });
}
