import { randomUUID } from "node:crypto";

export type NotificationType =
  | "PRODUCT"
  | "ORDER"
  | "INVESTOR"
  | "DEALER"
  | "SETTLEMENT"
  | "CUSTOMER"
  | "STOCK"
  | "SYSTEM";

export type NotificationAudience = "ALL" | "ADMIN" | "USER";

export interface NotificationRecord {
  _id: string;
  type: NotificationType;
  audience: NotificationAudience;
  targetEmail: string | null;
  title: string;
  message: string;
  linkSection?: string;
  linkHref?: string;
  readBy: string[];
  createdAt: string;
}

const MAX_NOTIFICATIONS = 200;

const mem = {
  items: [
    {
      _id: "ntf-welcome-admin",
      type: "SYSTEM",
      audience: "ADMIN",
      targetEmail: null,
      title: "AutoLab Admin Portal Ready",
      message:
        "All orders, new products, investor requests, and dealership activities will appear here in real time.",
      linkSection: "dashboard",
      linkHref: "/admin",
      readBy: [],
      createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    },
    {
      _id: "ntf-welcome-user",
      type: "SYSTEM",
      audience: "USER",
      targetEmail: null,
      title: "Welcome to AutoLab!",
      message:
        "Track your orders, explore new spare parts arrivals, and receive instant account updates here.",
      linkHref: "/user/dashboard",
      readBy: [],
      createdAt: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
    },
    {
      _id: "ntf-stock-alert",
      type: "STOCK",
      audience: "ADMIN",
      targetEmail: null,
      title: "Inventory Monitor Active",
      message:
        "Low stock alerts and stock transfers are tracked automatically across all AutoLab branches.",
      linkSection: "stock",
      linkHref: "/admin",
      readBy: [],
      createdAt: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    },
  ] as NotificationRecord[],
};

export function addNotification(input: {
  type: NotificationType;
  audience: NotificationAudience;
  targetEmail?: string | null;
  title: string;
  message: string;
  linkSection?: string;
  linkHref?: string;
}) {
  const entry: NotificationRecord = {
    _id: `ntf-${randomUUID().slice(0, 8)}`,
    type: input.type,
    audience: input.audience,
    targetEmail: input.targetEmail ? input.targetEmail.trim().toLowerCase() : null,
    title: input.title.trim(),
    message: input.message.trim(),
    linkSection: input.linkSection,
    linkHref: input.linkHref,
    readBy: [],
    createdAt: new Date().toISOString(),
  };

  mem.items.unshift(entry);
  if (mem.items.length > MAX_NOTIFICATIONS) {
    mem.items.length = MAX_NOTIFICATIONS;
  }
  return entry;
}

function getActorKey(role: "admin" | "user", email?: string) {
  const normalized = email?.trim().toLowerCase();
  if (role === "admin") return `admin:${normalized || "super-admin"}`;
  return `user:${normalized || "guest"}`;
}

function isVisibleTo(
  n: NotificationRecord,
  role: "admin" | "user",
  email?: string
) {
  const normalizedEmail = email?.trim().toLowerCase() || "";
  if (n.audience === "ALL") return true;
  if (role === "admin") {
    return n.audience === "ADMIN";
  }
  // Regular user: show global USER notices or personal notices addressed to their email
  if (n.audience === "USER") {
    if (!n.targetEmail) return true;
    return Boolean(normalizedEmail && n.targetEmail === normalizedEmail);
  }
  return false;
}

export function listNotifications(params: {
  role: "admin" | "user";
  email?: string;
  type?: string;
  limit?: number;
}) {
  const actorKey = getActorKey(params.role, params.email);
  const typeFilter = (params.type || "ALL").toUpperCase();
  const limit = Math.max(1, Math.min(100, Number(params.limit || 40)));

  const visible = mem.items.filter((n) =>
    isVisibleTo(n, params.role, params.email)
  );
  const unreadCount = visible.filter((n) => !n.readBy.includes(actorKey)).length;

  const filtered = visible
    .filter((n) => typeFilter === "ALL" || n.type === typeFilter)
    .slice(0, limit)
    .map((n) => ({
      _id: n._id,
      type: n.type,
      audience: n.audience,
      title: n.title,
      message: n.message,
      linkSection: n.linkSection,
      linkHref: n.linkHref,
      isRead: n.readBy.includes(actorKey),
      createdAt: n.createdAt,
    }));

  return {
    unreadCount,
    totalCount: visible.length,
    notifications: filtered,
  };
}

export function markNotificationRead(
  id: string,
  role: "admin" | "user",
  email?: string
) {
  const actorKey = getActorKey(role, email);
  const item = mem.items.find((n) => n._id === id);
  if (!item) return null;
  if (!item.readBy.includes(actorKey)) {
    item.readBy.push(actorKey);
  }
  return { _id: item._id, isRead: true };
}

export function markAllNotificationsRead(
  role: "admin" | "user",
  email?: string
) {
  const actorKey = getActorKey(role, email);
  let updated = 0;
  for (const n of mem.items) {
    if (isVisibleTo(n, role, email) && !n.readBy.includes(actorKey)) {
      n.readBy.push(actorKey);
      updated++;
    }
  }
  return { updated };
}

export function deleteNotification(id: string) {
  const idx = mem.items.findIndex((n) => n._id === id);
  if (idx === -1) return false;
  mem.items.splice(idx, 1);
  return true;
}
