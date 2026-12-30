import type { Request, Response } from "express";
import {
  addNotification,
  deleteNotification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationAudience,
  type NotificationType,
} from "../services/notificationStore";

function parseRole(raw: unknown): "admin" | "user" {
  return String(raw || "").toLowerCase() === "admin" ? "admin" : "user";
}

export async function getNotificationsHandler(req: Request, res: Response) {
  const data = listNotifications({
    role: parseRole(req.query.role),
    email: typeof req.query.email === "string" ? req.query.email : undefined,
    type: typeof req.query.type === "string" ? req.query.type : undefined,
    limit: req.query.limit ? Number(req.query.limit) : undefined,
  });
  res.json({ ok: true, data });
}

export async function createNotificationHandler(req: Request, res: Response) {
  const b = req.body || {};
  if (!b.title?.trim() || !b.message?.trim()) {
    res.status(400).json({ ok: false, message: "Title and message are required." });
    return;
  }
  const validTypes: NotificationType[] = [
    "PRODUCT",
    "ORDER",
    "INVESTOR",
    "DEALER",
    "SETTLEMENT",
    "CUSTOMER",
    "STOCK",
    "SYSTEM",
  ];
  const validAudiences: NotificationAudience[] = ["ALL", "ADMIN", "USER"];

  const created = addNotification({
    type: validTypes.includes(b.type) ? b.type : "SYSTEM",
    audience: validAudiences.includes(b.audience) ? b.audience : "ADMIN",
    targetEmail: typeof b.targetEmail === "string" ? b.targetEmail : null,
    title: String(b.title),
    message: String(b.message),
    linkSection: typeof b.linkSection === "string" ? b.linkSection : undefined,
    linkHref: typeof b.linkHref === "string" ? b.linkHref : undefined,
  });
  res.status(201).json({ ok: true, data: created });
}

export async function markNotificationReadHandler(req: Request, res: Response) {
  const result = markNotificationRead(
    String(req.params.id),
    parseRole(req.body?.role ?? req.query.role),
    typeof (req.body?.email ?? req.query.email) === "string"
      ? String(req.body?.email ?? req.query.email)
      : undefined
  );
  if (!result) {
    res.status(404).json({ ok: false, message: "Notification not found" });
    return;
  }
  res.json({ ok: true, data: result });
}

export async function markAllReadHandler(req: Request, res: Response) {
  const result = markAllNotificationsRead(
    parseRole(req.body?.role ?? req.query.role),
    typeof (req.body?.email ?? req.query.email) === "string"
      ? String(req.body?.email ?? req.query.email)
      : undefined
  );
  res.json({ ok: true, data: result });
}

export async function deleteNotificationHandler(req: Request, res: Response) {
  const ok = deleteNotification(String(req.params.id));
  if (!ok) {
    res.status(404).json({ ok: false, message: "Notification not found" });
    return;
  }
  res.json({ ok: true, data: { deleted: true } });
}
