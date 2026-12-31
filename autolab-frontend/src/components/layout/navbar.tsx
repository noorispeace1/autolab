"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Camera,
  ClipboardList,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  MessageCircle,
  Phone,
  Search,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DesktopCategoriesMegaMenu,
  HamburgerMenuDrawer,
} from "@/components/layout/hamburger-menu";
import { CartSheet } from "@/components/layout/cart-sheet";
import { NotificationBell } from "@/components/shared/notification-bell";
import { useStore } from "@/context/store-context";
import { API_BASE_URL, resolveImageUrl } from "@/lib/image-utils";
import { getDashboardHref, isAdminSession } from "@/lib/role-utils";
import type { Category, Product, SiteSettings } from "@/types/catalog";

interface NavbarProps {
  categories: Category[];
  settings: SiteSettings;
  initialProducts: Product[];
}

const SEARCH_PLACEHOLDERS_EN = [
  "Search by product...",
  "Search by Image...",
  "Search by Company Name...",
];

const SEARCH_PLACEHOLDERS_BN = [
  "পণ্য দিয়ে খুঁজুন...",
  "ছবি দিয়ে খুঁজুন...",
  "ব্র্যান্ডের নাম দিয়ে খুঁজুন...",
];

export function Navbar({
  categories,
  settings,
  initialProducts,
}: NavbarProps) {
  const {
    lang,
    setLang,
    totalItems,
    setIsCartOpen,
    addItem,
    user,
    logoutUser,
  } = useStore();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  const safeUser = mounted ? user : null;
  const dashboardHref = getDashboardHref(safeUser);
  const isAdmin = isAdminSession(safeUser);
  const [scrolled, setScrolled] = useState(false);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const [query, setQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [chatDialogOpen, setChatDialogOpen] = useState(false);
  const [remoteResults, setRemoteResults] = useState<Product[] | null>(null);
  const [searching, setSearching] = useState(false);

  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setPlaceholderIdx((prev) => (prev + 1) % SEARCH_PLACEHOLDERS_EN.length);
    }, 2600);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inDesktop = desktopSearchRef.current?.contains(target);
      const inMobile = mobileSearchRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleQueryChange = (val: string) => {
    setQuery(val);
    setShowDropdown(true);
    if (!val.trim()) {
      setRemoteResults(null);
      setSearching(false);
    } else {
      setSearching(true);
    }
  };

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/products?q=${encodeURIComponent(trimmed)}&limit=8`,
          { cache: "no-store", signal: controller.signal }
        );
        if (!res.ok) throw new Error("Search failed");
        const json = await res.json();
        const raw =
          json?.data?.items ??
          (Array.isArray(json?.data) ? json.data : json?.items) ??
          [];
        if (Array.isArray(raw) && raw.length > 0) {
          setRemoteResults(raw);
        } else {
          setRemoteResults([]);
        }
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          setRemoteResults(null);
        }
      } finally {
        setSearching(false);
      }
    }, 320);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const filteredResults = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];
    const localMatches = initialProducts.filter(
      (p) =>
        p.title.toLowerCase().includes(trimmed) ||
        (p.brand && p.brand.toLowerCase().includes(trimmed))
    );
    if (remoteResults && remoteResults.length > 0) {
      return remoteResults.slice(0, 8);
    }
    return localMatches.slice(0, 8);
  }, [query, initialProducts, remoteResults]);

  const placeholders =
    lang === "bn" ? SEARCH_PLACEHOLDERS_BN : SEARCH_PLACEHOLDERS_EN;

  const whatsapp = settings.socialLinks.find(
    (s) => s.platform.toLowerCase() === "whatsapp"
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowDropdown(true);
  };

  const renderSearchResultsDropdown = (closeMobileOnAdd = false) => {
    if (!showDropdown || !query.trim()) return null;

    return (
      <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-neutral-200 rounded-xl shadow-xl z-50 max-h-64 sm:max-h-72 overflow-y-auto overscroll-contain">
        {searching && filteredResults.length === 0 ? (
          <div className="px-4 py-3 text-xs text-neutral-400">
            {lang === "bn" ? "খোঁজা হচ্ছে..." : "Searching catalog..."}
          </div>
        ) : filteredResults.length === 0 ? (
          <div className="px-4 py-3 text-xs text-neutral-500">
            No matching parts found for &ldquo;{query}&rdquo;
          </div>
        ) : (
          filteredResults.map((item) => {
            const thumb =
              resolveImageUrl(item.image) ||
              resolveImageUrl(item.images?.[0]);
            return (
              <div
                key={item._id}
                className="flex items-center justify-between gap-2.5 px-3 py-2.5 hover:bg-red-50/70 border-b border-neutral-100 last:border-b-0 transition"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="relative w-9 h-9 rounded-md bg-neutral-50 border border-neutral-200 shrink-0 overflow-hidden">
                    {thumb ? (
                      <Image
                        src={thumb}
                        alt={item.title}
                        fill
                        sizes="36px"
                        className="object-contain p-0.5"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-neutral-800 truncate">
                      {item.title}
                    </p>
                    <p className="text-xs font-bold text-red-600">
                      ৳{Number(item.price || 0).toLocaleString("en-BD")}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    addItem({
                      _id: item._id,
                      title: item.title,
                      slug: item.slug,
                      price: item.price,
                      image: thumb,
                      quantity: 1,
                    });
                    setShowDropdown(false);
                    if (closeMobileOnAdd) {
                      setMobileSearchOpen(false);
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  + Bag
                </button>
              </div>
            );
          })
        )}
      </div>
    );
  };

  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-white/95 backdrop-blur-md shadow-md border-b border-neutral-200"
            : "bg-white border-b border-neutral-200"
        }`}
      >
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-2 sm:gap-3 lg:gap-4 h-14 sm:h-16 lg:h-[74px]">
            {/* Left: Mobile Hamburger + AutoLab Logo (tightly grouped) */}
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
              <HamburgerMenuDrawer
                categories={categories}
                settings={settings}
                open={mobileDrawerOpen}
                onOpenChange={setMobileDrawerOpen}
              />

              <Link
                href="/"
                aria-label="AutoLab Home"
                className="flex items-center shrink-0 py-1"
              >
                <div className="relative h-9 sm:h-10 lg:h-11 w-[72px] sm:w-[82px] lg:w-[88px] overflow-hidden rounded-sm">
                  <Image
                    src={settings.logoUrl}
                    alt={settings.siteName}
                    fill
                    preload
                    sizes="(max-width: 640px) 72px, (max-width: 1024px) 82px, 88px"
                    className="object-contain object-center"
                  />
                </div>
              </Link>
            </div>

            {/* Center: Role-Based Dashboard Link + Hamburger Categories Mega-Menu + Search Bar */}
            <div
              ref={desktopSearchRef}
              className="hidden lg:flex items-center gap-2 flex-1 min-w-0"
            >
              <Link
                href={dashboardHref}
                title={
                  !user
                    ? "Sign in to access your dashboard"
                    : isAdmin
                      ? "Open Admin Dashboard"
                      : "Open My Customer Dashboard"
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-semibold text-neutral-800 hover:text-red-600 hover:bg-red-50 transition whitespace-nowrap shrink-0"
              >
                <LayoutDashboard className="w-4 h-4 text-red-500" />
                <span>{lang === "bn" ? "ড্যাশবোর্ড" : "Dashboard"}</span>
              </Link>

              <DesktopCategoriesMegaMenu categories={categories} />

              <form onSubmit={handleSearchSubmit} className="flex-1 relative min-w-0">
                <div className="relative flex w-full items-center">
                  <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-red-500">
                    <Camera className="w-[18px] h-[18px] stroke-[1.9]" />
                  </div>
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => handleQueryChange(e.target.value)}
                    onFocus={() => query.trim() && setShowDropdown(true)}
                    placeholder={placeholders[placeholderIdx]}
                    aria-label="Search products"
                    className="w-full h-10 pl-10 pr-12 rounded-lg border-[1.8px] border-red-500 bg-white text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-500/15 text-sm transition"
                  />
                  <button
                    type="submit"
                    aria-label="Search"
                    className="absolute right-0 inset-y-0 w-11 bg-red-600 hover:bg-red-700 text-white rounded-r-lg flex items-center justify-center transition cursor-pointer"
                  >
                    <Search className="w-4 h-4 stroke-[2.3]" />
                  </button>
                </div>

                {/* Desktop Live Search Dropdown */}
                {renderSearchResultsDropdown(false)}
              </form>
            </div>

            {/* Right: Language Pill (বাং / Eng) + Search + User + Cart + Hotline */}
            <div className="flex items-center justify-end gap-1 sm:gap-2.5 shrink-0">
              {/* Language Toggle Pill */}
              <div
                role="group"
                aria-label="Language switcher"
                className="flex items-center gap-0.5 p-0.5 sm:p-1 bg-red-50 border border-red-100 rounded-full h-8 sm:h-9"
              >
                <button
                  type="button"
                  onClick={() => setLang("bn")}
                  className={`px-2 sm:px-3 h-full rounded-full text-[11px] sm:text-xs font-semibold transition cursor-pointer flex items-center justify-center ${
                    lang === "bn"
                      ? "bg-red-600 text-white shadow-xs"
                      : "text-red-600 hover:bg-red-100/70"
                  }`}
                >
                  বাং
                </button>
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  className={`px-2 sm:px-3 h-full rounded-full text-[11px] sm:text-xs font-semibold transition cursor-pointer flex items-center justify-center ${
                    lang === "en"
                      ? "bg-red-600 text-white shadow-xs"
                      : "text-red-600 hover:bg-red-100/70"
                  }`}
                >
                  Eng
                </button>
              </div>

              {/* Mobile Search Toggle */}
              <button
                type="button"
                onClick={() => setMobileSearchOpen((prev) => !prev)}
                aria-label="Toggle mobile search"
                className="lg:hidden w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 flex items-center justify-center transition cursor-pointer"
              >
                {mobileSearchOpen ? (
                  <X className="w-4 h-4" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
              </button>

              {/* Profile / Auth Button (Visible across mobile & desktop!) */}
              {user ? (
                <div className="flex items-center gap-1 sm:gap-1.5">
                  <NotificationBell
                    role={isAdmin ? "admin" : "user"}
                    userEmail={user.email}
                  />
                  <div
                    title={`${user.name} (${user.email})`}
                    className="h-8 sm:h-9 pl-1 pr-1 sm:pl-1.5 sm:pr-3 rounded-full bg-red-50 text-red-600 border border-red-100 flex items-center gap-1.5 text-xs font-semibold max-w-[135px]"
                  >
                    {user.avatar ? (
                      <span className="relative w-6 h-6 rounded-full overflow-hidden shrink-0 border border-red-200">
                        <Image
                          src={user.avatar}
                          alt={user.name}
                          fill
                          sizes="24px"
                          className="object-cover"
                        />
                      </span>
                    ) : (
                      <span className="w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                        {user.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                    <span className="hidden sm:inline truncate">
                      {user.name.split(" ")[0]}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={logoutUser}
                    aria-label="Sign out"
                    title="Sign out"
                    className="hidden sm:flex w-9 h-9 rounded-full bg-red-600 hover:bg-red-700 text-white items-center justify-center transition cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <Link
                  href="/auth/login"
                  aria-label="Sign In"
                  title={lang === "bn" ? "লগইন করুন" : "Sign In"}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 flex items-center justify-center transition"
                >
                  <User className="w-4 h-4 stroke-[2]" />
                </Link>
              )}

              {/* Shopping Cart Button */}
              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                aria-label="Open Shopping Cart"
                className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 flex items-center justify-center transition cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4 stroke-[2]" />
                {totalItems > 0 ? (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                    {totalItems > 9 ? "9+" : totalItems}
                  </span>
                ) : null}
              </button>

              {/* Phone / Hotline Button */}
              <a
                href={`tel:${settings.hotline}`}
                aria-label="Call AutoLab Hotline"
                title={`Hotline: ${settings.hotline}`}
                className="hidden md:flex w-9 h-9 rounded-full bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 items-center justify-center transition"
              >
                <Phone className="w-4 h-4 stroke-[2]" />
              </a>
            </div>
          </div>

          {/* Mobile & Tablet Expandable Search Input + Live Dropdown */}
          {mobileSearchOpen ? (
            <div
              ref={mobileSearchRef}
              className="lg:hidden pb-3 pt-0.5 animate-in slide-in-from-top-1 duration-150"
            >
              <form onSubmit={handleSearchSubmit} className="relative">
                <Camera className="w-4 h-4 text-red-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => handleQueryChange(e.target.value)}
                  onFocus={() => query.trim() && setShowDropdown(true)}
                  placeholder={placeholders[placeholderIdx]}
                  className="w-full h-10 pl-9 pr-16 rounded-xl border border-red-500 bg-white text-base sm:text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => handleQueryChange("")}
                    aria-label="Clear search"
                    className="absolute right-10 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-red-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : null}
                <button
                  type="submit"
                  aria-label="Search"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg bg-red-600 text-white flex items-center justify-center"
                >
                  <Search className="w-3.5 h-3.5" />
                </button>

                {/* Mobile Live Search Results Dropdown */}
                {renderSearchResultsDropdown(true)}
              </form>
            </div>
          ) : null}
        </div>
      </header>

      {/* Spacer for fixed header */}
      <div className="h-14 sm:h-16 lg:h-[74px]" />

      {/* Mobile Fixed Bottom Navigation Bar (with safe-area support) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-neutral-200 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] z-40 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-center px-1.5 py-2 text-red-600">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="flex flex-col items-center gap-0.5 text-[10px] sm:text-[11px] font-semibold cursor-pointer py-0.5"
          >
            <LayoutGrid className="w-5 h-5" />
            <span className="truncate max-w-full">
              {lang === "bn" ? "ক্যাটাগরি" : "Categories"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="relative flex flex-col items-center gap-0.5 text-[10px] sm:text-[11px] font-semibold cursor-pointer py-0.5"
          >
            <div className="relative">
              <ShoppingCart className="w-5 h-5" />
              {totalItems > 0 ? (
                <span className="absolute -top-1.5 -right-2.5 bg-red-600 text-white text-[9px] font-bold rounded-full px-1">
                  {totalItems > 9 ? "9+" : totalItems}
                </span>
              ) : null}
            </div>
            <span className="truncate max-w-full">
              {lang === "bn" ? "ব্যাগ" : "Bag"}
            </span>
          </button>

          <div className="flex justify-center">
            <Link
              href="/"
              aria-label="Home"
              className="bg-neutral-950 rounded-full shadow-md p-1.5 border-2 border-white ring-1 ring-neutral-200 flex items-center justify-center -translate-y-3.5 w-11 h-11 sm:w-12 sm:h-12 overflow-hidden"
            >
              <div className="relative w-full h-full">
                <Image
                  src={settings.logoUrl}
                  alt="AutoLab"
                  fill
                  sizes="44px"
                  className="object-contain"
                />
              </div>
            </Link>
          </div>

          <a
            href="#flash-deals"
            className="flex flex-col items-center gap-0.5 text-[10px] sm:text-[11px] font-semibold py-0.5"
          >
            <ClipboardList className="w-5 h-5" />
            <span className="truncate max-w-full">
              {lang === "bn" ? "অফার" : "Deals"}
            </span>
          </a>

          <button
            type="button"
            onClick={() => setChatDialogOpen(true)}
            className="flex flex-col items-center gap-0.5 text-[10px] sm:text-[11px] font-semibold cursor-pointer py-0.5"
          >
            <MessageCircle className="w-5 h-5" />
            <span className="truncate max-w-full">
              {lang === "bn" ? "চ্যাট" : "Chat"}
            </span>
          </button>
        </div>
      </nav>

      {/* Support Chat Dialog (shadcn Dialog) */}
      <Dialog open={chatDialogOpen} onOpenChange={setChatDialogOpen}>
        <DialogContent className="w-[calc(100%-1.5rem)] sm:max-w-sm bg-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-neutral-900">
              {lang === "bn" ? "সরাসরি কথা বলুন" : "Chat With AutoLab Support"}
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-500">
              {lang === "bn"
                ? "যেকোনো বাইক পার্টস অর্ডার বা পরামর্শের জন্য যোগাযোগ করুন।"
                : "Reach our 24/7 parts & service team via WhatsApp or Hotline."}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2.5 pt-2">
            <a
              href={whatsapp?.resolvedLink || "https://wa.me/8801602047512"}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#25D366] hover:brightness-105 text-white font-semibold text-sm transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Live Support</span>
            </a>
            <a
              href={`tel:${settings.hotline}`}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm transition"
            >
              <Phone className="w-4 h-4" />
              <span>Hotline: {settings.hotline}</span>
            </a>
          </div>
        </DialogContent>
      </Dialog>

      {/* Shopping Bag Drawer */}
      <CartSheet />
    </>
  );
}
