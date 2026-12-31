"use client";

import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  Barcode,
  Box,
  Building2,
  ChevronDown,
  ClipboardList,
  Clock,
  ExternalLink,
  FileText,
  FolderTree,
  Globe,
  Layers,
  LayoutGrid,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Store,
  Tag,
  Ticket,
  TrendingUp,
  Truck,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { AutoLabSpinner, PageLoader, Spinner } from "@/components/ui/spinner";
import { useRouter } from "next/navigation";
import { SalesPurchaseChart } from "@/components/admin/sales-purchase-chart";
import { AdminSectionViews } from "@/components/admin/admin-section-views";
import { AdminCatalogViews } from "@/components/admin/admin-catalog-views";
import { DealershipManagement } from "@/components/admin/dealership-management";
import { DealerOrders } from "@/components/admin/dealer-orders";
import { DealerSettings } from "@/components/admin/dealer-settings";
import { CustomerManagement } from "@/components/admin/customer-management";
import { InvestorsManagementView } from "@/components/admin/investors-management-view";
import { NotificationBell } from "@/components/shared/notification-bell";
import { PosOrderCreator } from "@/components/admin/pos-order-creator";
import { SalesOrdersView } from "@/components/admin/sales-orders-view";
import { QuotationsView } from "@/components/admin/quotations-view";
import { OrderReturnsView } from "@/components/admin/order-returns-view";
import { ProductsManagementView } from "@/components/admin/products-management-view";
import { CategoriesManagementView } from "@/components/admin/categories-management-view";
import { BrandsManagementView } from "@/components/admin/brands-management-view";
import { BarcodeManagementView } from "@/components/admin/barcode-management-view";
import { CouponsManagementView } from "@/components/admin/coupons-management-view";
import { ReviewsManagementView } from "@/components/admin/reviews-management-view";
import { InventoryManagementView } from "@/components/admin/inventory-management-view";
import { StockTransfersView } from "@/components/admin/stock-transfers-view";
import { SuppliersManagementView } from "@/components/admin/suppliers-management-view";
import { PurchasesManagementView } from "@/components/admin/purchases-management-view";
import { adminApi, setStoredAdminToken } from "@/lib/admin-api";
import { isAdminSession, isAuthenticatedSession } from "@/lib/role-utils";
import { useStore } from "@/context/store-context";
import type {
  AdminSectionKey,
  DateRangeKey,
} from "@/types/admin";

interface AdminDashboardProps {
  logoUrl: string;
}

interface NavItem {
  key: AdminSectionKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SIDEBAR_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "ORDER MANAGEMENT",
    items: [
      { key: "pos", label: "POS / Create Order", icon: ShoppingCart },
      { key: "orders", label: "Sales & Orders", icon: ClipboardList },
      { key: "quotations", label: "Quotations (কোটেশন)", icon: FileText },
      { key: "returns", label: "Order Returns", icon: RotateCcw },
    ],
  },
  {
    title: "DEALERSHIP MANAGEMENT",
    items: [
      { key: "dealers", label: "Dealers (ডিলার তালিকা)", icon: Users },
      {
        key: "dealer-orders",
        label: "Dealer Orders (ডিলার অর্ডার)",
        icon: ShoppingBag,
      },
      {
        key: "dealer-ledger",
        label: "Dealer Ledger (বাকি ও হিসাব)",
        icon: Wallet,
      },
      {
        key: "dealer-settings",
        label: "Dealer Settings (ডিলার সে...)",
        icon: Settings,
      },
    ],
  },
  {
    title: "CUSTOMER MANAGEMENT",
    items: [
      { key: "customers-all", label: "All Customer", icon: Users },
      { key: "customers-apps", label: "Apps Customer", icon: Smartphone },
      { key: "customers-website", label: "Website Customer", icon: Globe },
      {
        key: "customers-wholesale",
        label: "Whole Sale Customer",
        icon: Building2,
      },
      { key: "customers-retail", label: "Retail Customer", icon: UserCheck },
      { key: "customers-dealer", label: "Dealer Customer", icon: Shield },
    ],
  },
  {
    title: "PRODUCT MANAGEMENT",
    items: [
      { key: "products", label: "All Products", icon: Package },
      { key: "categories", label: "Category", icon: FolderTree },
      { key: "subcategories", label: "Sub Category", icon: Layers },
      { key: "childcategories", label: "Child Category", icon: FolderTree },
      { key: "brands", label: "Brands", icon: Tag },
      { key: "barcode", label: "Barcode", icon: Barcode },
      { key: "coupons", label: "Coupons", icon: Ticket },
      { key: "reviews", label: "Reviews", icon: MessageSquare },
    ],
  },
  {
    title: "STOCK MANAGEMENT",
    items: [
      { key: "stock", label: "Stock Management", icon: Box },
      { key: "stock-transfers", label: "Stock Transfers", icon: ArrowLeftRight },
    ],
  },
  {
    title: "SUPPLIER MANAGEMENT",
    items: [
      { key: "suppliers", label: "Suppliers (মহাজন)", icon: Truck },
      { key: "purchases", label: "Purchases (ক্রয়)", icon: ShoppingBag },
    ],
  },
  {
    title: "BRANCH & ZONE MANAGEMENT",
    items: [
      { key: "zones", label: "Zones (জোন ব্যবস্থাপনা)", icon: MapPin },
      { key: "branches", label: "Branches (শাখা)", icon: Store },
      { key: "employees", label: "Employees (কর্মচারী)", icon: Users },
      { key: "investors", label: "Investors (ইনভেস্টর)", icon: TrendingUp },
    ],
  },
];

const RANGE_OPTIONS: Array<{ key: DateRangeKey; label: string }> = [
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 Days" },
  { key: "month", label: "This Month" },
  { key: "year", label: "This Year" },
  { key: "custom", label: "Custom" },
];

const formatMoney = (value: number) =>
  `৳ ${Number(value || 0).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export function AdminDashboard({ logoUrl }: AdminDashboardProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, authLoading, logoutUser } = useStore();
  const [activeSection, setActiveSection] =
    useState<AdminSectionKey>("dashboard");
  const [sectionSwitching, setSectionSwitching] = useState(false);
  const switchTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Restore saved admin page BEFORE persisting so we never overwrite with "dashboard"
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get("section") as AdminSectionKey | null;
      const fromStorage = localStorage.getItem(
        "autolab_admin_active_section"
      ) as AdminSectionKey | null;
      const saved = fromUrl || fromStorage;
      if (saved) {
        setActiveSection(saved);
      }
    } catch {
      // Ignore storage/URL errors
    } finally {
      // setSectionReady(true);
    }
  }, []);

  useEffect(() => {
    // if (!sectionReady) return;
    try {
      localStorage.setItem("autolab_admin_active_section", activeSection);
      const url = new URL(window.location.href);
      if (activeSection === "dashboard") {
        url.searchParams.delete("section");
      } else {
        url.searchParams.set("section", activeSection);
      }
      window.history.replaceState({}, "", url.toString());
    } catch {
      // Ignore storage/URL errors
    }
  }, [activeSection]);

  const [branchId, setBranchId] = useState("all");
  const [range, setRange] = useState<DateRangeKey>("month");
  const [globalSearch, setGlobalSearch] = useState("");

  React.useEffect(() => {
    return () => {
      if (switchTimerRef.current) {
        clearTimeout(switchTimerRef.current);
      }
    };
  }, []);

  // Strict auth + role guard:
  // - Signed out -> redirect to /auth/login
  // - Regular (non-admin) user -> redirect to /user/dashboard
  React.useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticatedSession(user)) {
      toast.info("Please sign in to access the dashboard.");
      router.replace("/auth/login");
      return;
    }
    if (!isAdminSession(user)) {
      toast.info("Redirected to your customer dashboard.");
      router.replace("/user/dashboard");
    }
  }, [authLoading, router, user]);

  const activeSectionLabel = React.useMemo(() => {
    if (activeSection === "dashboard") return "Dashboard";
    for (const group of SIDEBAR_GROUPS) {
      const found = group.items.find((it) => it.key === activeSection);
      if (found) return found.label;
    }
    return "Page";
  }, [activeSection]);

  // TanStack Query for live Dashboard Overview fetching & caching
  const overviewQuery = useQuery({
    queryKey: ["admin", "overview", branchId, range],
    queryFn: () => adminApi.getOverview({ branchId, range }),
  });

  const overview = overviewQuery.data ?? null;
  const loading = overviewQuery.isPending || overviewQuery.isFetching;
  const apiError = overviewQuery.error
    ? (overviewQuery.error as Error).message ||
    "Could not connect to AutoLab backend API"
    : null;

  const fetchOverview = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
  };

  const handleSelectSection = (key: AdminSectionKey) => {
    setMobileMenuOpen(false);
    if (key === activeSection) return;
    if (switchTimerRef.current) {
      clearTimeout(switchTimerRef.current);
    }
    setActiveSection(key);
    setSectionSwitching(true);
    switchTimerRef.current = setTimeout(() => {
      setSectionSwitching(false);
    }, 280);
  };

  if (authLoading || !isAuthenticatedSession(user) || !isAdminSession(user)) {
    return (
      <PageLoader
        fullScreen
        label="অ্যাডমিন অনুমোদন যাচাই হচ্ছে..."
        sublabel="AutoLab Management Portal"
      />
    );
  }

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-white">
      {/* Sidebar Top: AutoLab Logo + Collapse Toggle */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-100 shrink-0">
        {!sidebarCollapsed || isMobile ? (
          <Link
            href="/"
            className="relative h-9 w-24 block bg-black rounded-sm overflow-hidden shrink-0"
          >
            <Image
              src={logoUrl}
              alt="AutoLab"
              fill
              sizes="96px"
              className="object-contain"
            />
          </Link>
        ) : (
          <div className="w-8 h-8 rounded-lg bg-[#DC2626] text-white font-black text-xs flex items-center justify-center mx-auto">
            AL
          </div>
        )}
        {!isMobile ? (
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label="Toggle sidebar"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      {/* Main Navigation Scroll */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {/* Primary Red Dashboard Button matching screenshot */}
        <button
          type="button"
          onClick={() => handleSelectSection("dashboard")}
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-semibold text-sm transition cursor-pointer ${activeSection === "dashboard"
            ? "bg-[#DC2626] text-white shadow-[0_6px_16px_rgba(220,38,38,0.28)]"
            : "text-slate-700 hover:bg-red-50 hover:text-[#DC2626]"
            } ${sidebarCollapsed && !isMobile ? "justify-center px-2" : ""}`}
        >
          <LayoutGrid className="w-[18px] h-[18px] shrink-0" />
          {!sidebarCollapsed || isMobile ? <span>Dashboard</span> : null}
        </button>

        {/* Grouped Navigation Sections */}
        {SIDEBAR_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            {!sidebarCollapsed || isMobile ? (
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {group.title}
              </p>
            ) : null}
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  title={item.label}
                  onClick={() => handleSelectSection(item.key)}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition cursor-pointer ${isActive
                    ? "bg-[#FEF2F2] text-[#DC2626] font-semibold"
                    : "text-slate-700 hover:bg-slate-50 hover:text-[#DC2626]"
                    } ${sidebarCollapsed && !isMobile ? "justify-center px-2" : ""}`}
                >
                  <Icon
                    className={`w-[17px] h-[17px] shrink-0 ${isActive ? "text-[#DC2626]" : "text-slate-500"
                      }`}
                  />
                  {!sidebarCollapsed || isMobile ? (
                    <span className="truncate flex-1 text-left min-w-0">
                      {item.label}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Bottom Super Admin Profile Card + Logout Button */}
      <div className="p-3 border-t border-slate-100 space-y-2 shrink-0 bg-white">
        {!sidebarCollapsed || isMobile ? (
          <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
            <div className="w-8 h-8 rounded-full bg-red-100 text-[#DC2626] font-bold text-xs flex items-center justify-center shrink-0">
              S
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 truncate">
                Super Admin
              </p>
              <p className="text-[11px] font-semibold text-[#DC2626] truncate">
                Super Admin
              </p>
            </div>
          </div>
        ) : null}

        <button
          type="button"
          onClick={async () => {
            setStoredAdminToken(null);
            await logoutUser();
            router.push("/auth/login");
          }}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-red-200 bg-red-50/70 hover:bg-red-100 text-[#DC2626] text-xs font-bold transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          {!sidebarCollapsed || isMobile ? (
            <span>Logout (লগআউট)</span>
          ) : null}
        </button>
      </div>
    </div>
  );

  const kpis = overview?.kpis;
  const lowStockCount = kpis?.lowStockCount ?? 0;

  return (
    <div className="min-h-dvh flex bg-[#F4F7FA] text-slate-900 overflow-x-clip">
      {/* Desktop Fixed Left Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-slate-200/80 bg-white sticky top-0 h-dvh transition-all duration-200 z-30 ${sidebarCollapsed ? "w-[74px]" : "w-[252px]"
          }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Portal Header matching screenshot */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Mobile Drawer Trigger + Greeting */}
          <div className="flex items-center gap-2.5 min-w-0">
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger
                render={
                  <button
                    type="button"
                    aria-label="Open admin menu"
                    className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                  />
                }
              >
                <Menu className="w-5 h-5" />
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-[275px] p-0 gap-0 border-r border-slate-200"
              >
                <SheetTitle className="sr-only">Admin Navigation</SheetTitle>
                {renderSidebarContent(true)}
              </SheetContent>
            </Sheet>

            <div className="min-w-0">
              <h1 className="text-xs sm:text-sm md:text-[15px] font-bold text-slate-900 truncate">
                স্বাগতম, <span className="text-[#DC2626]">Super Admin!</span> 👋
              </h1>
              <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">
                Auto Lab Management Portal
              </p>
            </div>
          </div>

          {/* Center: Pill Search Bar */}
          <div className="hidden md:flex flex-1 max-w-md mx-2">
            <div className="relative w-full">
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="পণ্য, অর্ডার, কর্মচারী, ফিচার সার্চ করুন..."
                className="w-full h-10 pl-4 pr-11 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-red-400 focus:ring-2 focus:ring-red-500/10 transition"
              />
              <button
                type="button"
                aria-label="Search"
                onClick={() => {
                  if (activeSection === "dashboard" && globalSearch.trim()) {
                    setActiveSection("orders");
                  }
                }}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#E11D48] hover:bg-[#DC2626] text-white flex items-center justify-center transition cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-full border border-slate-200 bg-white hover:bg-red-50 hover:text-[#DC2626] text-slate-700 text-[11px] sm:text-xs font-semibold transition shrink-0"
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Website</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </Link>

            <button
              type="button"
              onClick={() => setActiveSection("pos")}
              className="inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-full border border-red-200 bg-red-50/80 hover:bg-red-100 text-[#DC2626] text-[11px] sm:text-xs font-bold transition cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">POS সেল</span>
            </button>

            <NotificationBell
              role="admin"
              userEmail={user?.email}
              onNavigateSection={(sec) => handleSelectSection(sec)}
            />

            <div className="hidden xl:flex items-center gap-2 pl-2 pr-3 py-1 rounded-full border border-slate-200 bg-white">
              <span className="w-7 h-7 rounded-full bg-[#DC2626] text-white text-xs font-bold flex items-center justify-center">
                S
              </span>
              <div className="leading-tight">
                <p className="text-[11px] font-bold text-slate-900">
                  Super Admin
                </p>
                <p className="text-[10px] text-[#DC2626] font-medium">
                  Super Admin
                </p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 p-3.5 sm:p-6 space-y-5 max-w-[1440px] w-full mx-auto">
          {/* Backend Connection Notice if Express isn't reachable */}
          {apiError ? (
            <div className="rounded-2xl bg-red-50/90 border border-red-200 px-4 py-3.5 text-xs sm:text-sm text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4.5 h-4.5 shrink-0 mt-0.5 text-[#DC2626]" />
                <div>
                  <span className="font-extrabold">ব্যাকএন্ড সংযোগ ব্যর্থ:</span>{" "}
                  <span className="text-red-800">{apiError}</span>
                  <p className="text-[11px] text-red-600/90 mt-0.5">
                    সার্ভার রানিং আছে কি না এবং ইন্টারনেট কানেকশন চেক করে আবার চেষ্টা করুন।
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={fetchOverview}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white text-xs font-bold shrink-0 cursor-pointer self-start sm:self-auto transition"
              >
                {loading ? <Spinner size="xs" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span>{loading ? "চেষ্টা চলছে..." : "আবার চেষ্টা করুন"}</span>
              </button>
            </div>
          ) : null}

          {sectionSwitching ? (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-[0_6px_24px_rgba(15,23,42,0.05)] min-h-[420px] flex items-center justify-center py-20 px-4">
              <AutoLabSpinner
                size="lg"
                label={`${activeSectionLabel} লোড হচ্ছে...`}
                sublabel="অনুগ্রহ করে একটু অপেক্ষা করুন"
              />
            </div>
          ) : activeSection === "dashboard" && loading && !overview ? (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs py-16">
              <AutoLabSpinner
                size="lg"
                label="ড্যাশবোর্ড ডেটা লোড হচ্ছে..."
                sublabel="সেলস, স্টক ও অর্ডার পরিসংখ্যান আনা হচ্ছে"
              />
            </div>
          ) : activeSection === "dashboard" ? (
            <>
              {/* Dashboard Overview Header Card */}
              <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-4 sm:px-6 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#EF4444] to-[#DC2626] text-white flex items-center justify-center shadow-md shadow-red-500/20 shrink-0">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                        Dashboard Overview
                      </h2>
                      {overview ? (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${overview.database === "postgresql"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-indigo-50 text-indigo-700 border-indigo-200"
                            }`}
                        >
                          {overview.database === "postgresql"
                            ? "PostgreSQL + Prisma Live"
                            : "Express + Prisma API"}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Business Intelligence, Sales Performance, Inventory &amp;
                      Financial Analytics
                    </p>
                  </div>
                </div>

                {/* Controls: Branch Select + Date Range Pills + Refresh */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <select
                      aria-label="Filter by branch"
                      value={branchId}
                      onChange={(e) => setBranchId(e.target.value)}
                      className="appearance-none h-9 pl-3.5 pr-8 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-red-400 cursor-pointer"
                    >
                      <option value="all">All Branches (সার্বিক শাখা)</option>
                      {(overview?.branches ?? []).map((b) => (
                        <option key={b._id} value={b._id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  <div className="flex flex-wrap items-center gap-0.5 p-1 rounded-xl bg-slate-100/90 border border-slate-200/70">
                    {RANGE_OPTIONS.map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setRange(opt.key)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${range === opt.key
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                          }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={fetchOverview}
                    aria-label="Refresh dashboard"
                    className="w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
                    />
                  </button>
                </div>
              </section>

              {/* 6 KPI Metric Cards (2 × 3 grid matching screenshot) */}
              <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {/* 1. TOTAL SALES */}
                <KpiCard
                  title="TOTAL SALES (মোট বিক্রয়)"
                  value={formatMoney(kpis?.totalSales ?? 0)}
                  subtitle={`${kpis?.ordersCompleted ?? 0} Orders Completed`}
                  pill={`↗ ${kpis?.salesGrowthPercent ?? 0}% vs prev`}
                  pillClass="bg-emerald-50 text-emerald-700 border-emerald-200"
                  icon={<ShoppingCart className="w-5 h-5 text-red-600" />}
                  iconBg="bg-red-50 border-red-100"
                  valueColor="text-slate-900"
                />

                {/* 2. TOTAL PURCHASE */}
                <KpiCard
                  title="TOTAL PURCHASE (মোট ক্রয়)"
                  value={formatMoney(kpis?.totalPurchase ?? 0)}
                  subtitle={`${kpis?.purchasesInvoiced ?? 0} Purchases Invoiced`}
                  pill={`↗ ${kpis?.purchaseGrowthPercent ?? 0}% vs prev`}
                  pillClass="bg-indigo-50 text-indigo-700 border-indigo-200"
                  icon={<ShoppingBag className="w-5 h-5 text-indigo-600" />}
                  iconBg="bg-indigo-50 border-indigo-100"
                  valueColor="text-slate-900"
                />

                {/* 3. TOTAL PROFIT */}
                <KpiCard
                  title="TOTAL PROFIT (মোট নিট লাভ)"
                  value={formatMoney(kpis?.totalProfit ?? 0)}
                  subtitle={`Margin: ${kpis?.profitMarginPercent ?? 0}%`}
                  pill={`↗ ${kpis?.profitGrowthPercent ?? 0}% vs prev`}
                  pillClass="bg-emerald-50 text-emerald-700 border-emerald-200"
                  icon={<TrendingUp className="w-5 h-5 text-emerald-600" />}
                  iconBg="bg-emerald-50 border-emerald-100"
                  valueColor="text-emerald-600"
                />

                {/* 4. CUSTOMER DUE */}
                <KpiCard
                  title="CUSTOMER DUE (গ্রাহকের বকেয়া)"
                  value={formatMoney(kpis?.customerDue ?? 0)}
                  subtitle={`${kpis?.outstandingInvoices ?? 0} Invoices Outstanding`}
                  pill="Action Required"
                  pillClass="bg-amber-50 text-amber-700 border-amber-200"
                  icon={<Clock className="w-5 h-5 text-amber-600" />}
                  iconBg="bg-amber-50 border-amber-100"
                  valueColor="text-amber-600"
                />

                {/* 5. TOTAL PAID */}
                <KpiCard
                  title="TOTAL PAID (সংগৃহীত টাকা)"
                  value={formatMoney(kpis?.totalPaid ?? 0)}
                  subtitle="Cash, Bank & MFS Collected"
                  pill="100% Real-time"
                  pillClass="bg-teal-50 text-teal-700 border-teal-200"
                  icon={<Wallet className="w-5 h-5 text-teal-600" />}
                  iconBg="bg-teal-50 border-teal-100"
                  valueColor="text-teal-600"
                />

                {/* 6. STOCK VALUATION */}
                <KpiCard
                  title="STOCK VALUATION (মজুদ মূল্য)"
                  value={formatMoney(kpis?.stockValuation ?? 0)}
                  subtitle={`${kpis?.productCount ?? 0} Products (${(
                    kpis?.totalStockPieces ?? 0
                  ).toLocaleString("en-BD")} Pcs)`}
                  pill={`⚠ ${lowStockCount} Low Stock`}
                  pillClass="bg-red-50 text-red-700 border-red-200"
                  icon={<Box className="w-5 h-5 text-blue-600" />}
                  iconBg="bg-blue-50 border-blue-100"
                  valueColor="text-blue-700"
                />
              </section>

              {/* Quick Management Shortcuts (Matches Screenshot 6-tile row) */}
              <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 sm:p-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3.5">
                  QUICK MANAGEMENT SHORTCUTS (কুইক অ্যাকশন)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <ShortcutTile
                    label="POS Counter"
                    icon={<ShoppingCart className="w-5 h-5 text-red-600" />}
                    bg="bg-red-50/75 hover:bg-red-100/80 border-red-100 text-red-700"
                    onClick={() => setActiveSection("pos")}
                  />
                  <ShortcutTile
                    label="New Quotation"
                    icon={<FileText className="w-5 h-5 text-purple-600" />}
                    bg="bg-purple-50/75 hover:bg-purple-100/80 border-purple-100 text-purple-700"
                    onClick={() => setActiveSection("quotations")}
                  />
                  <ShortcutTile
                    label="Stock Manage"
                    icon={<Package className="w-5 h-5 text-amber-600" />}
                    bg="bg-amber-50/75 hover:bg-amber-100/80 border-amber-100 text-amber-700"
                    onClick={() => setActiveSection("stock")}
                  />
                  <ShortcutTile
                    label="New Purchase"
                    icon={<ShoppingBag className="w-5 h-5 text-indigo-600" />}
                    bg="bg-indigo-50/75 hover:bg-indigo-100/80 border-indigo-100 text-indigo-700"
                    onClick={() => setActiveSection("purchases")}
                  />
                  <ShortcutTile
                    label="Employees"
                    icon={<Users className="w-5 h-5 text-teal-600" />}
                    bg="bg-teal-50/75 hover:bg-teal-100/80 border-teal-100 text-teal-700"
                    onClick={() => setActiveSection("employees")}
                  />
                  <ShortcutTile
                    label="Branches"
                    icon={<Building2 className="w-5 h-5 text-cyan-600" />}
                    bg="bg-cyan-50/75 hover:bg-cyan-100/80 border-cyan-100 text-cyan-700"
                    onClick={() => setActiveSection("branches")}
                  />
                </div>
              </section>

              {/* Sales & Purchase Overview Interactive Chart */}
              <SalesPurchaseChart
                data={overview?.chartSeries ?? []}
                loading={loading}
              />

              {/* Bottom Operational Summary: Recent Orders & Low Stock Alerts */}
              <section className="grid grid-cols-1 xl:grid-cols-[1.5fr_1fr] gap-4">
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">
                      Recent Sales &amp; Orders
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveSection("orders")}
                      className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                    >
                      View All →
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-500 uppercase">
                        <tr>
                          <th className="px-4 py-2.5">Invoice</th>
                          <th className="px-4 py-2.5">Customer</th>
                          <th className="px-4 py-2.5">Total</th>
                          <th className="px-4 py-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(overview?.recentOrders ?? []).map((o) => (
                          <tr key={o._id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-2.5 font-semibold text-red-600">
                              {o.orderNumber}
                            </td>
                            <td className="px-4 py-2.5 font-medium text-slate-800">
                              {o.customerName}
                            </td>
                            <td className="px-4 py-2.5 font-bold text-slate-900">
                              {formatMoney(o.totalAmount)}
                            </td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${o.status === "COMPLETED"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : o.status === "RETURNED"
                                    ? "bg-red-50 text-red-700"
                                    : "bg-amber-50 text-amber-700"
                                  }`}
                              >
                                {o.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-red-600" />
                      Low Stock Alerts ({lowStockCount})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveSection("stock")}
                      className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                    >
                      Restock →
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {(overview?.lowStockProducts ?? []).length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 text-center">
                        All products are healthy in stock!
                      </p>
                    ) : (
                      (overview?.lowStockProducts ?? []).map((p) => (
                        <div
                          key={p._id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-red-50/50 border border-red-100"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {p.title}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              SKU: {p.sku}
                            </p>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold shrink-0">
                            {p.stock} left
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </section>
            </>
          ) : activeSection === "pos" ? (
            <PosOrderCreator
              branchId={branchId}
              branches={overview?.branches ?? []}
              onBack={() => setActiveSection("dashboard")}
              onDataChanged={fetchOverview}
            />
          ) : activeSection === "orders" ? (
            <SalesOrdersView
              key={`orders-${branchId}-${globalSearch}`}
              branchId={branchId}
              branches={overview?.branches ?? []}
              logoUrl={logoUrl}
              globalSearch={globalSearch}
              onOpenPos={() => setActiveSection("pos")}
              onDataChanged={fetchOverview}
            />
          ) : activeSection === "quotations" ? (
            <QuotationsView
              branchId={branchId}
              branches={overview?.branches ?? []}
              onOpenPos={() => setActiveSection("pos")}
              onOpenPurchases={() => setActiveSection("purchases")}
              onDataChanged={fetchOverview}
            />
          ) : activeSection === "returns" ? (
            <OrderReturnsView
              branchId={branchId}
              branches={overview?.branches ?? []}
              onBack={() => setActiveSection("dashboard")}
              onDataChanged={fetchOverview}
            />
          ) : activeSection === "dealer-orders" ? (
            <DealerOrders onDataChanged={fetchOverview} />
          ) : activeSection === "investors" ? (
            <InvestorsManagementView />
          ) : activeSection === "dealer-settings" ? (
            <DealerSettings />
          ) : activeSection === "customers-all" ||
            activeSection === "customers-apps" ||
            activeSection === "customers-website" ||
            activeSection === "customers-wholesale" ||
            activeSection === "customers-retail" ||
            activeSection === "customers-dealer" ? (
            <CustomerManagement
              key={activeSection}
              initialTab={
                activeSection.replace("customers-", "") as
                | "all"
                | "apps"
                | "website"
                | "wholesale"
                | "retail"
                | "dealer"
              }
              onOpenPos={() => setActiveSection("pos")}
              onDataChanged={fetchOverview}
            />
          ) : activeSection === "dealers" ||
            activeSection === "dealer-ledger" ? (
            <DealershipManagement
              key={activeSection}
              initialTab={
                activeSection === "dealer-ledger" ? "settlements" : "dealers"
              }
            />
          ) : activeSection === "products" ? (
            <ProductsManagementView
              branchId={branchId}
              globalSearch={globalSearch}
              branches={overview?.branches ?? []}
              onDataChanged={fetchOverview}
            />
          ) : activeSection === "categories" ||
            activeSection === "subcategories" ||
            activeSection === "childcategories" ? (
            <CategoriesManagementView
              key={activeSection}
              initialLevel={
                activeSection === "subcategories"
                  ? 1
                  : activeSection === "childcategories"
                    ? 2
                    : 0
              }
              onDataChanged={fetchOverview}
            />
          ) : activeSection === "brands" ? (
            <BrandsManagementView onDataChanged={fetchOverview} />
          ) : activeSection === "barcode" ? (
            <BarcodeManagementView branchId={branchId} />
          ) : activeSection === "coupons" ? (
            <CouponsManagementView onDataChanged={fetchOverview} />
          ) : activeSection === "reviews" ? (
            <ReviewsManagementView
              onBack={() => setActiveSection("dashboard")}
            />
          ) : activeSection === "stock" ? (
            <InventoryManagementView
              branchId={branchId}
              branches={overview?.branches ?? []}
              onBack={() => setActiveSection("dashboard")}
              onDataChanged={fetchOverview}
            />
          ) : activeSection === "stock-transfers" ? (
            <StockTransfersView
              branches={overview?.branches ?? []}
              onDataChanged={fetchOverview}
            />
          ) : activeSection === "suppliers" ? (
            <SuppliersManagementView onDataChanged={fetchOverview} />
          ) : activeSection === "zones" ? (
            <AdminCatalogViews
              section={activeSection}
              branchId={branchId}
              globalSearch={globalSearch}
              branches={overview?.branches ?? []}
              onDataChanged={fetchOverview}
            />
          ) : activeSection === "purchases" ? (
            <PurchasesManagementView
              branchId={branchId}
              branches={overview?.branches ?? []}
              onDataChanged={fetchOverview}
            />
          ) : (
            <AdminSectionViews
              section={activeSection}
              branchId={branchId}
              globalSearch={globalSearch}
              branches={overview?.branches ?? []}
              onDataChanged={fetchOverview}
            />
          )}
        </main>
      </div>
    </div>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  pill,
  pillClass,
  icon,
  iconBg,
  valueColor,
}: {
  title: string;
  value: string;
  subtitle: string;
  pill: string;
  pillClass: string;
  icon: React.ReactNode;
  iconBg: string;
  valueColor: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-5 flex flex-col justify-between gap-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
          {title}
        </p>
        <div
          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${iconBg}`}
        >
          {icon}
        </div>
      </div>

      <div>
        <p className={`text-2xl sm:text-[28px] font-extrabold tracking-tight ${valueColor}`}>
          {value}
        </p>
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-500 font-medium truncate">
            {subtitle}
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${pillClass}`}
          >
            {pill}
          </span>
        </div>
      </div>
    </div>
  );
}

function ShortcutTile({
  label,
  icon,
  bg,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  bg: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-2 py-4 px-3 rounded-2xl border transition-all hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer ${bg}`}
    >
      {icon}
      <span className="text-xs font-bold text-center leading-tight">
        {label}
      </span>
    </button>
  );
}
