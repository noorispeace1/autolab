"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  LogIn,
  LogOut,
  MapPin,
  Minus,
  Package,
  Phone,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  Truck,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AutoLabSpinner, PageLoader, Spinner } from "@/components/ui/spinner";
import { NotificationBell } from "@/components/shared/notification-bell";
import { useStore } from "@/context/store-context";
import { adminApi } from "@/lib/admin-api";
import { isAuthenticatedSession } from "@/lib/role-utils";
import type { AdminOrder } from "@/types/admin";

type DashboardTab = "purchases" | "tracking" | "bag" | "profile";

interface SavedProfile {
  phone: string;
  address: string;
}

const LOCAL_ORDERS_KEY = "autolab-user-orders-v1";
const LOCAL_PROFILE_KEY = "autolab-user-profile-v1";

const fmtTk = (v: number) =>
  `৳${Number(v || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 0,
  })}`;

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const STATUS_STYLE: Record<
  AdminOrder["status"],
  { label: string; labelBn: string; cls: string; step: number }
> = {
  PENDING: {
    label: "Pending",
    labelBn: "অর্ডার পেন্ডিং",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
    step: 1,
  },
  PROCESSING: {
    label: "Processing",
    labelBn: "প্রস্তুত হচ্ছে",
    cls: "bg-blue-50 text-blue-700 border-blue-200",
    step: 2,
  },
  COMPLETED: {
    label: "Delivered",
    labelBn: "ডেলিভারড",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    step: 4,
  },
  RETURNED: {
    label: "Returned",
    labelBn: "রিটার্নড",
    cls: "bg-purple-50 text-purple-700 border-purple-200",
    step: 0,
  },
  CANCELLED: {
    label: "Cancelled",
    labelBn: "বাতিল",
    cls: "bg-red-50 text-red-700 border-red-200",
    step: 0,
  },
};

function readLocalOrders(): AdminOrder[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LOCAL_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalOrders(list: AdminOrder[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

function readLocalProfile(): SavedProfile {
  if (typeof window === "undefined") return { phone: "", address: "" };
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (!raw) return { phone: "", address: "" };
    const parsed = JSON.parse(raw);
    return {
      phone: typeof parsed?.phone === "string" ? parsed.phone : "",
      address: typeof parsed?.address === "string" ? parsed.address : "",
    };
  } catch {
    return { phone: "", address: "" };
  }
}

export function UserDashboard() {
  const router = useRouter();
  const qc = useQueryClient();
  const {
    user,
    authLoading,
    items,
    totalItems,
    totalPrice,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    lang,
    setLang,
    logoutUser,
  } = useStore();

  const [activeTab, setActiveTab] = useState<DashboardTab>("purchases");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | AdminOrder["status"]>(
    "ALL"
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [localOrders, setLocalOrders] = useState<AdminOrder[]>(readLocalOrders);

  // Checkout & Profile state
  const [profile, setProfile] = useState<SavedProfile>(readLocalProfile);
  const [checkoutName, setCheckoutName] = useState("");
  const [checkoutPhone, setCheckoutPhone] = useState("");
  const [checkoutAddress, setCheckoutAddress] = useState("");
  const [checkoutMethod, setCheckoutMethod] =
    useState<AdminOrder["paymentMethod"]>("CASH");
  const [placingOrder, setPlacingOrder] = useState(false);

  // Tracking lookup
  const [trackQuery, setTrackQuery] = useState("");

  // Auth guard: require sign-in before accessing User Dashboard
  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticatedSession(user)) {
      toast.info(
        lang === "bn"
          ? "ড্যাশবোর্ড দেখতে অনুগ্রহ করে সাইন ইন করুন"
          : "Please sign in to access your dashboard."
      );
      router.replace("/auth/login");
    }
  }, [authLoading, lang, router, user]);

  // Fetch orders from live backend (non-blocking if offline)
  const ordersQuery = useQuery({
    queryKey: ["user-dashboard-orders"],
    queryFn: () => adminApi.getOrders("all", "ALL"),
    retry: 1,
    enabled: !authLoading && isAuthenticatedSession(user),
  });

  // Merge user-local orders + matched backend orders (de-duplicated by orderNumber)
  const myOrders = useMemo<AdminOrder[]>(() => {
    const remote = ordersQuery.data ?? [];
    const byKey = new Map<string, AdminOrder>();

    for (const o of localOrders) {
      byKey.set(o.orderNumber || o._id, o);
    }

    const userName = (user?.name || "").trim().toLowerCase();
    const userPhone = (user?.phone || profile.phone || "").trim();

    for (const o of remote) {
      const key = o.orderNumber || o._id;
      if (byKey.has(key)) continue;

      const matchesUser =
        (userPhone && o.customerPhone === userPhone) ||
        (userName &&
          userName !== "guest" &&
          o.customerName.toLowerCase().includes(userName));

      if (matchesUser) {
        byKey.set(key, o);
      }
    }

    return Array.from(byKey.values()).sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [localOrders, ordersQuery.data, profile.phone, user?.name, user?.phone]);

  // All orders for Tracking tab lookup
  const allTrackableOrders = useMemo<AdminOrder[]>(() => {
    const map = new Map<string, AdminOrder>();
    for (const o of localOrders) map.set(o.orderNumber || o._id, o);
    for (const o of ordersQuery.data ?? []) {
      const k = o.orderNumber || o._id;
      if (!map.has(k)) map.set(k, o);
    }
    return Array.from(map.values()).sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [localOrders, ordersQuery.data]);

  const filteredPurchases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myOrders.filter((o) => {
      if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.items.some((it) => it.title.toLowerCase().includes(q)) ||
        o.paymentMethod.toLowerCase().includes(q)
      );
    });
  }, [myOrders, search, statusFilter]);

  const trackedOrders = useMemo(() => {
    const q = trackQuery.trim().toLowerCase();
    if (!q) return myOrders.slice(0, 5);
    return allTrackableOrders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q)
    );
  }, [allTrackableOrders, myOrders, trackQuery]);

  // Personal KPI Stats
  const totalPurchases = myOrders.length;
  const totalSpent = myOrders
    .filter((o) => o.status !== "CANCELLED")
    .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
  const activeCount = myOrders.filter(
    (o) => o.status === "PENDING" || o.status === "PROCESSING"
  ).length;

  const isAdminUser =
    user?.email?.toLowerCase() === "admin@autolab.com.bd";

  const handleBuyAgain = (order: AdminOrder) => {
    for (const it of order.items) {
      addItem({
        _id: it.productId || it.title,
        title: it.title,
        slug: (it.title || "part").toLowerCase().replace(/\s+/g, "-"),
        price: it.unitPrice,
        image: "",
        quantity: it.qty,
      });
    }
    toast.success(
      lang === "bn"
        ? "পণ্যগুলো শপিং ব্যাগে আবার যোগ করা হয়েছে!"
        : "Items added back to your bag!"
    );
    setActiveTab("bag");
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      toast.error(
        lang === "bn" ? "আপনার ব্যাগ খালি!" : "Your shopping bag is empty."
      );
      return;
    }

    const name = (checkoutName || user?.name || "").trim();
    const phone = (checkoutPhone || user?.phone || profile.phone || "").trim();
    const address = (checkoutAddress || profile.address || "").trim();

    if (!name || !phone) {
      toast.error(
        lang === "bn"
          ? "নাম এবং মোবাইল নম্বর দিন"
          : "Please enter your name and phone number."
      );
      return;
    }

    setPlacingOrder(true);
    const localInvoice: AdminOrder = {
      _id: `uord-${Date.now()}`,
      orderNumber: `AL-${Math.floor(100000 + Math.random() * 899999)}`,
      branchId: "website",
      customerName: name,
      customerPhone: phone,
      channel: "website",
      paymentMethod: checkoutMethod,
      items: items.map((it) => ({
        productId: it._id,
        title: it.title,
        qty: it.quantity,
        unitPrice: it.price,
        buyingPrice: 0,
        total: it.price * it.quantity,
      })),
      subtotal: totalPrice,
      discount: 0,
      totalAmount: totalPrice,
      paidAmount: checkoutMethod === "DUE" ? 0 : totalPrice,
      dueAmount: checkoutMethod === "DUE" ? totalPrice : 0,
      profit: 0,
      status: "PENDING",
      createdAt: new Date().toISOString(),
    };

    try {
      // Save locally so the customer always sees their receipt instantly
      const nextLocal = [localInvoice, ...localOrders];
      setLocalOrders(nextLocal);
      writeLocalOrders(nextLocal);

      if (address) {
        const updatedProfile = { phone, address };
        setProfile(updatedProfile);
        localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(updatedProfile));
      }

      // Also sync the first line item to the Express backend order endpoint (best-effort)
      const firstItem = items[0];
      void adminApi
        .createOrder({
          branchId: "branch-jashore",
          customerName: name,
          customerPhone: phone,
          channel: "website",
          paymentMethod: checkoutMethod,
          productId: firstItem._id,
          qty: firstItem.quantity,
          discount: 0,
        })
        .then(() => {
          void qc.invalidateQueries({ queryKey: ["user-dashboard-orders"] });
        })
        .catch(() => {
          // Keeps local order safely visible even if product ID isn't in backend seed
        });

      clearCart();
      // Emit personal order notification for this user AND admin
      void adminApi
        .createNotification({
          type: "ORDER",
          audience: "USER",
          targetEmail: user?.email || null,
          title: `Order Confirmed: #${localInvoice.orderNumber}`,
          message: `Your order of ${localInvoice.items.length} item(s) totaling ৳${totalPrice.toLocaleString("en-BD")} has been placed.`,
          linkHref: "/user/dashboard",
        })
        .catch(() => undefined);
      void qc.invalidateQueries({ queryKey: ["notifications"] });
      toast.success(
        lang === "bn"
          ? `অর্ডার ${localInvoice.orderNumber} সফলভাবে নিশ্চিত হয়েছে!`
          : `Order ${localInvoice.orderNumber} placed successfully!`
      );
      setActiveTab("purchases");
      setExpandedId(localInvoice._id);
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
      toast.success(
        lang === "bn"
          ? "প্রোফাইল তথ্য সংরক্ষিত হয়েছে!"
          : "Delivery profile saved!"
      );
    } catch {
      toast.error("Could not save profile.");
    }
  };

  const displayName = user?.name || (lang === "bn" ? "সম্মানিত গ্রাহক" : "Guest Customer");
  const initial = (displayName.trim()[0] || "A").toUpperCase();

  if (authLoading || !isAuthenticatedSession(user)) {
    return (
      <PageLoader
        fullScreen
        label={
          lang === "bn"
            ? "লগইন যাচাই করা হচ্ছে..."
            : "Checking your account..."
        }
        sublabel="AutoLab"
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {/* Compact Top Customer Header (No Admin Sidebar!) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#DC2626] transition shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">
                {lang === "bn" ? "স্টোরে ফিরুন" : "Back to Store"}
              </span>
            </Link>
            <span className="h-5 w-px bg-slate-200 hidden sm:block" />
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[#DC2626] text-white text-[11px] font-black flex items-center justify-center shrink-0">
                AL
              </span>
              <span className="text-sm font-extrabold text-slate-900 truncate">
                {lang === "bn" ? "আমার ড্যাশবোর্ড" : "My Account"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Language Toggle */}
            <div className="hidden xs:flex items-center p-0.5 bg-red-50 border border-red-100 rounded-full h-8">
              <button
                type="button"
                onClick={() => setLang("bn")}
                className={`px-2.5 h-full rounded-full text-[11px] font-semibold transition cursor-pointer ${
                  lang === "bn"
                    ? "bg-[#DC2626] text-white"
                    : "text-[#DC2626]"
                }`}
              >
                বাং
              </button>
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`px-2.5 h-full rounded-full text-[11px] font-semibold transition cursor-pointer ${
                  lang === "en"
                    ? "bg-[#DC2626] text-white"
                    : "text-[#DC2626]"
                }`}
              >
                Eng
              </button>
            </div>

            {isAdminUser && (
              <Link
                href="/admin"
                className="hidden md:inline-flex items-center gap-1 h-8 px-3 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white text-[11px] font-bold transition"
              >
                Admin Panel →
              </Link>
            )}

            <NotificationBell role="user" userEmail={user?.email} />

            <button
              type="button"
              onClick={() => setActiveTab("bag")}
              className="relative inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-red-50 hover:bg-red-100 text-[#DC2626] border border-red-200/80 text-xs font-bold cursor-pointer transition"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>{totalItems}</span>
            </button>

            {user ? (
              <button
                type="button"
                onClick={async () => {
                  await logoutUser();
                  toast.success(
                    lang === "bn" ? "লগআউট সফল হয়েছে" : "Signed out"
                  );
                }}
                aria-label="Logout"
                className="h-8 px-2.5 rounded-full border border-slate-200 hover:bg-red-50 hover:text-[#DC2626] text-slate-600 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {lang === "bn" ? "লগআউট" : "Logout"}
                </span>
              </button>
            ) : (
              <Link
                href="/auth/login"
                className="h-8 px-3 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold inline-flex items-center gap-1 transition"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{lang === "bn" ? "সাইন ইন" : "Sign In"}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Hero Profile Banner */}
        <section className="relative rounded-3xl overflow-hidden bg-[#09090B] text-white p-5 sm:p-7 border border-neutral-800 shadow-[0_12px_36px_rgba(0,0,0,0.16)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 w-64 h-64 rounded-full bg-red-600/25 blur-3xl"
          />
          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#EF4444] to-[#B91C1C] text-white font-extrabold text-xl sm:text-2xl flex items-center justify-center shadow-lg shrink-0">
                {initial}
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold uppercase tracking-wider text-red-300 mb-1.5">
                  <ShieldCheck className="w-3 h-3" />
                  <span>
                    {user
                      ? lang === "bn"
                        ? "ভেরিফায়েড মেম্বার"
                        : "AutoLab Member"
                      : lang === "bn"
                        ? "গেস্ট ভিউ"
                        : "Guest Access"}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight truncate">
                  {lang === "bn"
                    ? `স্বাগতম, ${displayName}!`
                    : `Welcome back, ${displayName}!`}
                </h1>
                <p className="text-xs text-neutral-400 truncate mt-0.5">
                  {user?.email ||
                    (lang === "bn"
                      ? "আপনার ক্রয়কৃত পণ্য, অর্ডার ট্র্যাকিং ও রসিদ এখানে দেখুন"
                      : "View your purchases, track deliveries, and reorder genuine parts")}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/#featured"
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-white hover:bg-neutral-100 text-neutral-950 text-xs sm:text-sm font-bold transition"
              >
                <ShoppingBag className="w-4 h-4 text-[#DC2626]" />
                <span>
                  {lang === "bn" ? "কেনাকাটা করুন" : "Shop Parts"}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setActiveTab("tracking")}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-bold transition cursor-pointer"
              >
                <Truck className="w-4 h-4" />
                <span>
                  {lang === "bn" ? "অর্ডার ট্র্যাক করুন" : "Track Order"}
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* 4 Personal Summary Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                {lang === "bn" ? "মোট ক্রয়" : "Total Orders"}
              </span>
              <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
              {totalPurchases}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {lang === "bn" ? "সব ক্রয়কৃত অর্ডার" : "All purchased orders"}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                {lang === "bn" ? "মোট খরচ" : "Total Spent"}
              </span>
              <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CreditCard className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-emerald-700 mt-2">
              {fmtTk(totalSpent)}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {lang === "bn" ? "সফল অর্ডারের মূল্য" : "Completed & active total"}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                {lang === "bn" ? "চলমান অর্ডার" : "Active Orders"}
              </span>
              <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-amber-600 mt-2">
              {activeCount}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {lang === "bn" ? "ডেলিভারির অপেক্ষায়" : "Pending / processing"}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab("bag")}
            className="text-left bg-white rounded-2xl border border-slate-200/80 hover:border-red-300 shadow-2xs p-4 sm:p-5 transition cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                {lang === "bn" ? "ব্যাগে আছে" : "In Your Bag"}
              </span>
              <span className="w-8 h-8 rounded-xl bg-red-50 text-[#DC2626] flex items-center justify-center">
                <ShoppingCart className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-[#DC2626] mt-2">
              {totalItems}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {fmtTk(totalPrice)} •{" "}
              {lang === "bn" ? "চেকআউট করুন →" : "Checkout →"}
            </p>
          </button>
        </section>

        {/* Horizontal Customer Portal Navigation Tabs */}
        <nav
          aria-label="User Dashboard Tabs"
          className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
        >
          {(
            [
              {
                key: "purchases",
                label: lang === "bn" ? "আমার ক্রয়সমূহ" : "My Purchases",
                icon: ShoppingBag,
                count: totalPurchases,
              },
              {
                key: "tracking",
                label: lang === "bn" ? "অর্ডার ট্র্যাকিং" : "Order Tracking",
                icon: Truck,
              },
              {
                key: "bag",
                label: lang === "bn" ? "ব্যাগ ও চেকআউট" : "Bag & Checkout",
                icon: ShoppingCart,
                count: totalItems,
              },
              {
                key: "profile",
                label: lang === "bn" ? "প্রোফাইল" : "Profile",
                icon: User,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap border transition cursor-pointer shrink-0 ${
                  active
                    ? "bg-[#DC2626] text-white border-[#DC2626] shadow-sm"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {"count" in tab && typeof tab.count === "number" ? (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {tab.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* ================= TAB 1: MY PURCHASES ================= */}
        {activeTab === "purchases" && (
          <section className="space-y-4">
            {/* Search & Status Filter */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    lang === "bn"
                      ? "ইনভয়েস নম্বর বা পণ্যের নাম লিখুন..."
                      : "Search by invoice # or product name..."
                  }
                  className="pl-9 h-9.5 rounded-xl bg-slate-50/70 border-slate-200 text-xs sm:text-sm"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as "ALL" | AdminOrder["status"]
                  )
                }
                aria-label="Filter purchases by status"
                className="h-9.5 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <option value="ALL">
                  {lang === "bn" ? "সকল অর্ডার" : "All Status"}
                </option>
                <option value="PENDING">Pending</option>
                <option value="PROCESSING">Processing</option>
                <option value="COMPLETED">Delivered</option>
                <option value="RETURNED">Returned</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>

            {ordersQuery.isLoading && myOrders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12">
                <AutoLabSpinner
                  size="md"
                  label={
                    lang === "bn"
                      ? "আপনার ক্রয় তালিকা লোড হচ্ছে..."
                      : "Loading your purchases..."
                  }
                />
              </div>
            ) : filteredPurchases.length === 0 ? (
              <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-10 sm:p-14 text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center">
                  <Package className="w-8 h-8 text-[#DC2626]" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-extrabold text-slate-900">
                    {lang === "bn"
                      ? "এখনো কোনো ক্রয় রেকর্ড নেই"
                      : "No purchases yet"}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                    {lang === "bn"
                      ? "আপনি স্টোর থেকে যেসব বাইক বা গাড়ির পার্টস অর্ডার করবেন তার সব রসিদ ও ট্র্যাকিং এখানে সুন্দরভাবে দেখাবে।"
                      : "Every genuine part you buy from AutoLab will appear here with itemized receipts, live tracking, and one-click reorder."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <Link
                    href="/#featured"
                    className="inline-flex items-center gap-1.5 h-10 px-5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-bold transition"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>
                      {lang === "bn" ? "পণ্য দেখুন" : "Browse Spare Parts"}
                    </span>
                  </Link>
                  {items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("bag")}
                      className="inline-flex items-center gap-1.5 h-10 px-5 rounded-xl border border-red-200 bg-red-50 text-[#DC2626] text-xs sm:text-sm font-bold cursor-pointer"
                    >
                      <ShoppingCart className="w-4 h-4" />
                      <span>
                        {lang === "bn"
                          ? `ব্যাগের ${totalItems}টি পণ্য অর্ডার করুন`
                          : `Checkout ${totalItems} item(s)`}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredPurchases.map((order) => {
                  const st = STATUS_STYLE[order.status] ?? STATUS_STYLE.PENDING;
                  const isOpen = expandedId === order._id;
                  return (
                    <div
                      key={order._id}
                      className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId((prev) =>
                            prev === order._id ? null : order._id
                          )
                        }
                        className="w-full px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left hover:bg-slate-50/70 transition cursor-pointer"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-11 h-11 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center text-[#DC2626] shrink-0">
                            <Package className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-extrabold text-sm text-slate-900">
                                #{order.orderNumber}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${st.cls}`}
                              >
                                {lang === "bn" ? st.labelBn : st.label}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                              {fmtDate(order.createdAt)} • {order.items.length}{" "}
                              {lang === "bn" ? "টি পণ্য" : "item(s)"} •{" "}
                              {order.paymentMethod}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4 pl-[58px] sm:pl-0">
                          <div className="text-left sm:text-right">
                            <p className="text-[10px] font-bold uppercase text-slate-400">
                              {lang === "bn" ? "মোট বিল" : "TOTAL"}
                            </p>
                            <p className="text-base font-extrabold text-slate-900">
                              {fmtTk(order.totalAmount)}
                            </p>
                          </div>
                          <ChevronDown
                            className={`w-4 h-4 text-slate-400 transition-transform ${
                              isOpen ? "rotate-180" : ""
                            }`}
                          />
                        </div>
                      </button>

                      {isOpen && (
                        <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-slate-100 bg-slate-50/50 space-y-3">
                          <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
                            <table className="w-full text-xs">
                              <thead className="bg-slate-50 text-slate-500 font-bold">
                                <tr>
                                  <th className="px-3 py-2 text-left">
                                    {lang === "bn" ? "পণ্য" : "Item"}
                                  </th>
                                  <th className="px-3 py-2 text-center">
                                    {lang === "bn" ? "পরিমাণ" : "Qty"}
                                  </th>
                                  <th className="px-3 py-2 text-right">
                                    {lang === "bn" ? "দর" : "Price"}
                                  </th>
                                  <th className="px-3 py-2 text-right">
                                    {lang === "bn" ? "মোট" : "Total"}
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {order.items.map((it, idx) => (
                                  <tr key={`${it.productId}-${idx}`}>
                                    <td className="px-3 py-2.5 font-semibold text-slate-800">
                                      {it.title}
                                    </td>
                                    <td className="px-3 py-2.5 text-center font-bold">
                                      {it.qty}
                                    </td>
                                    <td className="px-3 py-2.5 text-right">
                                      {fmtTk(it.unitPrice)}
                                    </td>
                                    <td className="px-3 py-2.5 text-right font-extrabold text-slate-900">
                                      {fmtTk(it.total)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                            <div className="flex flex-wrap items-center gap-3 text-xs">
                              <span className="text-emerald-700 font-bold">
                                Paid: {fmtTk(order.paidAmount)}
                              </span>
                              {order.dueAmount > 0 && (
                                <span className="text-[#DC2626] font-bold">
                                  Due: {fmtTk(order.dueAmount)}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => window.print()}
                                className="rounded-xl h-8.5 text-xs font-bold cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5 mr-1" />
                                {lang === "bn" ? "রসিদ প্রিন্ট" : "Print"}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => handleBuyAgain(order)}
                                className="rounded-xl h-8.5 text-xs font-bold bg-[#DC2626] hover:bg-[#B91C1C] text-white cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5 mr-1" />
                                {lang === "bn" ? "আবার কিনুন" : "Buy Again"}
                              </Button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ================= TAB 2: ORDER TRACKING ================= */}
        {activeTab === "tracking" && (
          <section className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  {lang === "bn"
                    ? "আপনার অর্ডার ট্র্যাক করুন"
                    : "Live Order Tracking"}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === "bn"
                    ? "ইনভয়েস নম্বর অথবা মোবাইল নম্বর লিখে অর্ডারের বর্তমান অবস্থা দেখুন"
                    : "Enter your invoice number or mobile number to check delivery status"}
                </p>
              </div>
              <div className="relative max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={trackQuery}
                  onChange={(e) => setTrackQuery(e.target.value)}
                  placeholder="e.g. AL-123456 or 017XXXXXXXX"
                  className="pl-9 h-10 rounded-xl bg-slate-50 border-slate-200 text-xs sm:text-sm"
                />
              </div>
            </div>

            {trackedOrders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-400">
                {lang === "bn"
                  ? "এই নম্বর দিয়ে কোনো অর্ডার পাওয়া যায়নি।"
                  : "No matching orders found."}
              </div>
            ) : (
              <div className="space-y-3">
                {trackedOrders.map((o) => {
                  const st = STATUS_STYLE[o.status] ?? STATUS_STYLE.PENDING;
                  const steps = [
                    { label: lang === "bn" ? "অর্ডার প্লেসড" : "Placed" },
                    { label: lang === "bn" ? "প্রস্তুত হচ্ছে" : "Processing" },
                    { label: lang === "bn" ? "পথে আছে" : "On the Way" },
                    { label: lang === "bn" ? "ডেলিভারড" : "Delivered" },
                  ];
                  return (
                    <div
                      key={o._id}
                      className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-extrabold text-slate-900">
                            #{o.orderNumber}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {o.customerName} • {fmtDate(o.createdAt)} •{" "}
                            {fmtTk(o.totalAmount)}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full border text-[11px] font-bold ${st.cls}`}
                        >
                          {lang === "bn" ? st.labelBn : st.label}
                        </span>
                      </div>

                      {st.step > 0 ? (
                        <div className="grid grid-cols-4 gap-2 pt-1">
                          {steps.map((s, i) => {
                            const done = i + 1 <= st.step;
                            return (
                              <div key={s.label} className="space-y-1.5">
                                <div
                                  className={`h-1.5 rounded-full transition ${
                                    done ? "bg-[#DC2626]" : "bg-slate-200"
                                  }`}
                                />
                                <p
                                  className={`text-[10px] sm:text-xs font-bold flex items-center gap-1 ${
                                    done ? "text-slate-900" : "text-slate-400"
                                  }`}
                                >
                                  {done && (
                                    <CheckCircle2 className="w-3 h-3 text-[#DC2626] shrink-0" />
                                  )}
                                  <span className="truncate">{s.label}</span>
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs font-semibold text-red-600">
                          {lang === "bn"
                            ? "এই অর্ডারটি বাতিল অথবা রিটার্ন করা হয়েছে।"
                            : "This order was cancelled or returned."}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ================= TAB 3: BAG & CHECKOUT ================= */}
        {activeTab === "bag" && (
          <section className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-slate-900">
                  {lang === "bn"
                    ? `শপিং ব্যাগ (${totalItems})`
                    : `Your Bag (${totalItems})`}
                </h2>
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCart}
                    className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                  >
                    {lang === "bn" ? "সব মুছুন" : "Clear bag"}
                  </button>
                )}
              </div>

              {items.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <ShoppingCart className="w-10 h-10 text-slate-300 mx-auto" />
                  <p className="text-xs text-slate-500">
                    {lang === "bn"
                      ? "আপনার ব্যাগ এখন খালি।"
                      : "Your shopping bag is currently empty."}
                  </p>
                  <Link
                    href="/#featured"
                    className="inline-flex items-center h-9 px-4 rounded-xl bg-[#DC2626] text-white text-xs font-bold"
                  >
                    {lang === "bn" ? "কেনাকাটা শুরু করুন" : "Browse Parts"}
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <div
                      key={item._id}
                      className="py-3 flex items-center gap-3"
                    >
                      <div className="relative w-14 h-14 rounded-xl bg-slate-50 border border-slate-200 shrink-0 overflow-hidden">
                        {item.image ? (
                          <Image
                            src={item.image}
                            alt={item.title}
                            fill
                            sizes="56px"
                            className="object-contain p-1"
                          />
                        ) : (
                          <Package className="w-5 h-5 text-slate-300 absolute inset-0 m-auto" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                          {item.title}
                        </p>
                        <p className="text-xs font-extrabold text-[#DC2626] mt-0.5">
                          {fmtTk(item.price)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item._id, item.quantity - 1)
                          }
                          className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item._id, item.quantity + 1)
                          }
                          className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(item._id)}
                          aria-label="Remove item"
                          className="w-7 h-7 rounded-lg text-red-500 hover:bg-red-50 flex items-center justify-center ml-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={handlePlaceOrder}
              className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-3.5 h-fit"
            >
              <h3 className="text-base font-extrabold text-slate-900">
                {lang === "bn" ? "ডেলিভারি ও অর্ডার কনফার্ম" : "Quick Checkout"}
              </h3>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700 block">
                  {lang === "bn" ? "পূর্ণ নাম *" : "Full Name *"}
                </label>
                <Input
                  required
                  value={checkoutName || user?.name || ""}
                  onChange={(e) => setCheckoutName(e.target.value)}
                  placeholder="Your name"
                  className="h-9.5 rounded-xl text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700 block">
                  {lang === "bn" ? "মোবাইল নম্বর *" : "Phone Number *"}
                </label>
                <Input
                  required
                  value={checkoutPhone || user?.phone || profile.phone}
                  onChange={(e) => setCheckoutPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="h-9.5 rounded-xl text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700 block">
                  {lang === "bn" ? "ডেলিভারি ঠিকানা" : "Delivery Address"}
                </label>
                <Input
                  value={checkoutAddress || profile.address}
                  onChange={(e) => setCheckoutAddress(e.target.value)}
                  placeholder="House, Road, City"
                  className="h-9.5 rounded-xl text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700 block">
                  {lang === "bn" ? "পেমেন্ট মেথড" : "Payment Method"}
                </label>
                <select
                  value={checkoutMethod}
                  onChange={(e) =>
                    setCheckoutMethod(
                      e.target.value as AdminOrder["paymentMethod"]
                    )
                  }
                  className="w-full h-9.5 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
                >
                  <option value="CASH">Cash on Delivery</option>
                  <option value="BKASH">bKash</option>
                  <option value="NAGAD">Nagad</option>
                  <option value="BANK">Bank Transfer</option>
                </select>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-sm font-extrabold">
                <span>{lang === "bn" ? "সর্বমোট:" : "Total Payable:"}</span>
                <span className="text-[#DC2626]">{fmtTk(totalPrice)}</span>
              </div>

              <Button
                type="submit"
                disabled={placingOrder || items.length === 0}
                className="w-full h-10 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-bold cursor-pointer"
              >
                {placingOrder ? (
                  <>
                    <Spinner size="xs" className="mr-2" />
                    {lang === "bn" ? "অর্ডার হচ্ছে..." : "Placing Order..."}
                  </>
                ) : lang === "bn" ? (
                  "অর্ডার নিশ্চিত করুন"
                ) : (
                  "Place Order"
                )}
              </Button>
            </form>
          </section>
        )}

        {/* ================= TAB 4: PROFILE ================= */}
        {activeTab === "profile" && (
          <section className="max-w-2xl">
            <form
              onSubmit={handleSaveProfile}
              className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-7 space-y-4 shadow-2xs"
            >
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  {lang === "bn" ? "প্রোফাইল ও ডেলিভারি তথ্য" : "Account Profile"}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === "bn"
                    ? "ভবিষ্যতে দ্রুত অর্ডারের জন্য আপনার ফোন ও ঠিকানা সেভ রাখুন"
                    : "Save your contact and delivery address for faster checkout"}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    Name
                  </p>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {displayName}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    Email
                  </p>
                  <p className="font-bold text-slate-900 mt-0.5 truncate">
                    {user?.email || "Not signed in"}
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span>{lang === "bn" ? "মোবাইল নম্বর" : "Mobile Number"}</span>
                </label>
                <Input
                  value={profile.phone}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, phone: e.target.value }))
                  }
                  placeholder="017XXXXXXXX"
                  className="h-10 rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span>
                    {lang === "bn" ? "ডেলিভারি ঠিকানা" : "Default Delivery Address"}
                  </span>
                </label>
                <Input
                  value={profile.address}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, address: e.target.value }))
                  }
                  placeholder="House, Road, Area, District"
                  className="h-10 rounded-xl"
                />
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  className="rounded-xl h-10 px-6 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-bold cursor-pointer"
                >
                  {lang === "bn" ? "সংরক্ষণ করুন" : "Save Profile"}
                </Button>
              </div>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
