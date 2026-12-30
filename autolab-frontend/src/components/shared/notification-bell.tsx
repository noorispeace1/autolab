"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  Package,
  ShoppingBag,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { AutoLabSpinner } from "@/components/ui/spinner";
import { adminApi } from "@/lib/admin-api";
import type {
  AdminSectionKey,
  NotificationItem,
  NotificationType,
} from "@/types/admin";

interface NotificationBellProps {
  role: "admin" | "user";
  userEmail?: string;
  onNavigateSection?: (section: AdminSectionKey) => void;
  className?: string;
}

const TYPE_META: Record<
  NotificationType,
  { icon: React.ComponentType<{ className?: string }>; bg: string }
> = {
  PRODUCT: { icon: Package, bg: "bg-red-50 text-[#DC2626] border-red-100" },
  ORDER: { icon: ShoppingBag, bg: "bg-blue-50 text-blue-600 border-blue-100" },
  INVESTOR: {
    icon: TrendingUp,
    bg: "bg-purple-50 text-purple-600 border-purple-100",
  },
  DEALER: { icon: Users, bg: "bg-indigo-50 text-indigo-600 border-indigo-100" },
  SETTLEMENT: {
    icon: Wallet,
    bg: "bg-emerald-50 text-emerald-600 border-emerald-100",
  },
  CUSTOMER: {
    icon: UserPlus,
    bg: "bg-cyan-50 text-cyan-700 border-cyan-100",
  },
  STOCK: {
    icon: AlertTriangle,
    bg: "bg-amber-50 text-amber-600 border-amber-200",
  },
  SYSTEM: { icon: Bell, bg: "bg-slate-100 text-slate-600 border-slate-200" },
};

const FILTER_TABS: Array<{ key: "ALL" | NotificationType; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "PRODUCT", label: "Products" },
  { key: "ORDER", label: "Orders" },
  { key: "INVESTOR", label: "Investors" },
  { key: "SETTLEMENT", label: "Payments" },
];

function formatRelativeTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function NotificationBell({
  role,
  userEmail,
  onNavigateSection,
  className = "",
}: NotificationBellProps) {
  const router = useRouter();
  const qc = useQueryClient();
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState<"ALL" | NotificationType>("ALL");

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const queryKey = ["notifications", role, userEmail || "default", typeFilter];

  const notifQuery = useQuery({
    queryKey,
    queryFn: () =>
      adminApi.getNotifications({
        role,
        email: userEmail,
        type: typeFilter,
        limit: 40,
      }),
    refetchInterval: 15000,
    retry: 1,
  });

  const unreadCount = notifQuery.data?.unreadCount ?? 0;
  const items = notifQuery.data?.notifications ?? [];

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ["notifications"] });
  };

  const readOneMut = useMutation({
    mutationFn: (id: string) =>
      adminApi.markNotificationRead(id, role, userEmail),
    onSuccess: invalidateAll,
  });

  const readAllMut = useMutation({
    mutationFn: () => adminApi.markAllNotificationsRead(role, userEmail),
    onSuccess: invalidateAll,
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminApi.deleteNotification(id),
    onSuccess: invalidateAll,
  });

  const handleItemClick = (n: NotificationItem) => {
    if (!n.isRead) {
      readOneMut.mutate(n._id);
    }
    setOpen(false);
    if (role === "admin" && n.linkSection && onNavigateSection) {
      onNavigateSection(n.linkSection as AdminSectionKey);
      return;
    }
    if (n.linkHref) {
      router.push(n.linkHref);
    }
  };

  const visibleTabs =
    role === "admin"
      ? FILTER_TABS
      : FILTER_TABS.filter((t) => t.key !== "INVESTOR");

  return (
    <div ref={containerRef} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-label="Notifications"
        aria-expanded={open}
        className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-full border flex items-center justify-center cursor-pointer transition ${
          open
            ? "bg-red-50 border-red-200 text-[#DC2626]"
            : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
        }`}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#DC2626] text-white text-[9px] font-extrabold flex items-center justify-center shadow-sm">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute right-2 sm:right-0 top-14 sm:top-full sm:mt-2 w-[calc(100vw-1rem)] max-w-[390px] bg-white rounded-2xl border border-slate-200 shadow-2xl z-50 overflow-hidden animate-in fade-in-0 zoom-in-95 duration-150">
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
            <div>
              <p className="text-sm font-extrabold text-slate-900">
                Notifications{" "}
                {unreadCount > 0 ? (
                  <span className="ml-1 px-1.5 py-0.5 rounded-full bg-red-100 text-[#DC2626] text-[10px] font-extrabold">
                    {unreadCount} new
                  </span>
                ) : null}
              </p>
              <p className="text-[10px] text-slate-500">
                {role === "admin"
                  ? "Admin Activity Feed • Live updates"
                  : "Your personal alerts & new products"}
              </p>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                disabled={readAllMut.isPending}
                onClick={() => readAllMut.mutate()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#DC2626] hover:bg-red-50 transition cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark read</span>
              </button>
            )}
          </div>

          {/* Filter Pills */}
          <div className="px-3 py-2 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {visibleTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setTypeFilter(tab.key)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap transition cursor-pointer shrink-0 ${
                  typeFilter === tab.key
                    ? "bg-[#DC2626] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Notification Items List */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
            {notifQuery.isLoading ? (
              <div className="py-10">
                <AutoLabSpinner size="sm" label="নোটিফিকেশন লোড হচ্ছে..." />
              </div>
            ) : items.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-1">
                <Bell className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold text-slate-500">
                  কোনো নোটিফিকেশন নেই
                </p>
                <p className="text-[11px] text-slate-400">
                  নতুন পণ্য, অর্ডার বা অ্যাক্টিভিটি এখানে দেখাবে।
                </p>
              </div>
            ) : (
              items.map((n) => {
                const meta = TYPE_META[n.type] ?? TYPE_META.SYSTEM;
                const Icon = meta.icon;
                return (
                  <div
                    key={n._id}
                    className={`flex items-start gap-3 px-4 py-3 transition group ${
                      n.isRead
                        ? "bg-white hover:bg-slate-50/70"
                        : "bg-red-50/40 hover:bg-red-50/70"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleItemClick(n)}
                      className="flex items-start gap-3 flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <span
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${meta.bg}`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {n.title}
                          </p>
                          {!n.isRead && (
                            <span className="w-2 h-2 rounded-full bg-[#DC2626] shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 leading-snug line-clamp-2">
                          {n.message}
                        </p>
                        <p className="text-[10px] font-medium text-slate-400 pt-0.5">
                          {formatRelativeTime(n.createdAt)}
                        </p>
                      </div>
                    </button>

                    {role === "admin" && (
                      <button
                        type="button"
                        onClick={() => deleteMut.mutate(n._id)}
                        title="Delete notification"
                        className="opacity-0 group-hover:opacity-100 w-6 h-6 rounded-md hover:bg-red-100 text-slate-400 hover:text-[#DC2626] flex items-center justify-center shrink-0 cursor-pointer transition mt-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
