"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronDown,
  ChevronRight,
  Flame,
  Home,
  Layers,
  LogIn,
  LogOut,
  Menu,
  Package,
  Phone,
  ShoppingBag,
  Sparkles,
  Store,
  User,
  UserPlus,
} from "lucide-react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/context/store-context";
import { resolveImageUrl } from "@/lib/image-utils";
import { getDashboardHref, isAdminSession } from "@/lib/role-utils";
import type { Category, SiteSettings } from "@/types/catalog";

interface HamburgerDrawerProps {
  categories: Category[];
  settings: SiteSettings;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  showTrigger?: boolean;
}

export function HamburgerMenuDrawer({
  categories,
  settings,
  open,
  onOpenChange,
  showTrigger = true,
}: HamburgerDrawerProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [expandedSubId, setExpandedSubId] = useState<string | null>(null);
  const { lang, setLang, totalItems, setIsCartOpen, user, logoutUser } =
    useStore();

  const isControlled = typeof open === "boolean";
  const isOpen = isControlled ? open : internalOpen;
  const setOpen = (next: boolean) => {
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  };

  const mainCategories = useMemo(
    () =>
      categories.filter(
        (c) => c.status === "ACTIVE" && (c.level === 0 || !c.parentId)
      ),
    [categories]
  );

  const getSubCategories = (parentId: string) =>
    categories.filter(
      (c) =>
        c.status === "ACTIVE" &&
        c.level === 1 &&
        String(c.parentId) === String(parentId)
    );

  const getChildCategories = (parentId: string) =>
    categories.filter(
      (c) =>
        c.status === "ACTIVE" &&
        c.level === 2 &&
        String(c.parentId) === String(parentId)
    );

  const whatsapp = settings.socialLinks.find(
    (s) => s.platform.toLowerCase() === "whatsapp"
  );

  const isAdmin = isAdminSession(user);
  const dashboardHref = getDashboardHref(user);

  const navLinks = [
    {
      href: "/",
      label: lang === "bn" ? "হোম পেইজ" : "Home",
      icon: Home,
    },
    ...(isAdmin
      ? [
          {
            href: "/admin",
            label: lang === "bn" ? "অ্যাডমিন ড্যাশবোর্ড" : "Admin Dashboard",
            icon: Layers,
            badge: "ADMIN",
          },
        ]
      : [
          {
            href: dashboardHref,
            label: lang === "bn" ? "আমার ড্যাশবোর্ড" : "My Dashboard",
            icon: User,
            badge: user ? "USER" : "LOGIN",
          },
        ]),
    {
      href: "/#categories",
      label: lang === "bn" ? "সকল ক্যাটাগরি" : "Shop by Categories",
      icon: Package,
    },
    {
      href: "/#flash-deals",
      label: lang === "bn" ? "ফ্ল্যাশ ডিলস" : "Flash Deals",
      icon: Flame,
      badge: "LIVE",
    },
    {
      href: "/#manufacturers",
      label: lang === "bn" ? "ব্র্যান্ড ও ম্যানুফ্যাকচারার" : "Manufacturers",
      icon: Store,
    },
    {
      href: "/#featured",
      label: lang === "bn" ? "জনপ্রিয় পণ্য" : "Featured Products",
      icon: Sparkles,
    },
  ];

  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      {showTrigger ? (
        <SheetTrigger
          render={
            <Button
              variant="outline"
              size="icon"
              aria-label="Open hamburger navigation menu"
              className="lg:hidden h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-red-50 hover:bg-red-100 text-red-600 border-red-100 shrink-0 cursor-pointer"
            />
          }
        >
          <Menu className="h-4 w-4 sm:h-5 sm:w-5" />
        </SheetTrigger>
      ) : null}

      <SheetContent
        side="left"
        className="w-[88vw] max-w-[340px] p-0 flex flex-col gap-0 bg-white border-r border-neutral-200"
      >
        <SheetHeader className="px-3.5 py-3.5 border-b border-neutral-200 bg-neutral-950 text-white">
          <div className="flex items-center justify-between gap-2 pr-8">
            <Link
              href="/"
              onClick={() => setOpen(false)}
              className="relative h-8 w-24 sm:w-28 block shrink-0"
            >
              <Image
                src={settings.logoUrl}
                alt={settings.siteName}
                fill
                sizes="112px"
                className="object-contain object-left"
              />
            </Link>
            <div className="flex items-center gap-0.5 p-0.5 bg-white/10 border border-white/15 rounded-full">
              <button
                type="button"
                onClick={() => setLang("bn")}
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                  lang === "bn"
                    ? "bg-red-600 text-white"
                    : "text-white/80 hover:text-white"
                }`}
              >
                বাং
              </button>
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                  lang === "en"
                    ? "bg-red-600 text-white"
                    : "text-white/80 hover:text-white"
                }`}
              >
                Eng
              </button>
            </div>
          </div>
          <SheetTitle className="sr-only">AutoLab Navigation Menu</SheetTitle>
          <SheetDescription className="text-[11px] text-neutral-400 text-left mt-1">
            {lang === "bn"
              ? "বাইক স্পেয়ার পার্টস ও এক্সেসরিজ স্টোর"
              : "Genuine Bike Parts & Accessories"}
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="flex-1 overflow-y-auto">
          <div className="p-3.5 space-y-4">
            {/* Account Card */}
            <div className="rounded-xl border border-red-100 bg-red-50/50 p-3">
              {user ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-neutral-900 truncate">
                      {user.name}
                    </p>
                    <p className="text-[11px] text-neutral-500 truncate">
                      {user.email}
                    </p>
                  </div>
                  <Button
                    size="xs"
                    onClick={() => {
                      logoutUser();
                      setOpen(false);
                    }}
                    className="bg-red-600 hover:bg-red-700 text-white rounded-lg cursor-pointer shrink-0"
                  >
                    <LogOut className="w-3 h-3 mr-1" />
                    {lang === "bn" ? "লগআউট" : "Logout"}
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <SheetClose
                    render={
                      <Link
                        href="/auth/login"
                        className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold transition"
                      />
                    }
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{lang === "bn" ? "সাইন ইন" : "Sign In"}</span>
                  </SheetClose>
                  <SheetClose
                    render={
                      <Link
                        href="/auth/register"
                        className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-white hover:bg-red-50 text-[#DC2626] border border-red-200 text-xs font-semibold transition"
                      />
                    }
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{lang === "bn" ? "রেজিস্টার" : "Register"}</span>
                  </SheetClose>
                </div>
              )}
            </div>

            {/* Quick Navigation */}
            <div className="space-y-1">
              <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                {lang === "bn" ? "মেনু" : "Quick Navigation"}
              </p>
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <SheetClose
                    key={item.href}
                    render={
                      <Link
                        href={item.href}
                        className="flex items-center justify-between px-2.5 py-2 rounded-lg text-sm font-medium text-neutral-700 hover:bg-red-50 hover:text-red-600 transition-colors group"
                      />
                    }
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 text-red-600 group-hover:scale-110 transition-transform" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge ? (
                      <Badge className="bg-red-600 text-white text-[10px] px-1.5 py-0 h-4">
                        {item.badge}
                      </Badge>
                    ) : (
                      <ChevronRight className="w-4 h-4 text-neutral-400 group-hover:text-red-600" />
                    )}
                  </SheetClose>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setIsCartOpen(true);
                }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm font-medium text-neutral-700 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <ShoppingBag className="w-4 h-4 text-red-600" />
                  <span>{lang === "bn" ? "শপিং ব্যাগ" : "Shopping Bag"}</span>
                </span>
                <Badge
                  variant="secondary"
                  className="bg-red-50 text-red-600 border border-red-200 text-xs"
                >
                  {totalItems}
                </Badge>
              </button>
            </div>

            <Separator />

            {/* Multi-level Categories Accordion */}
            <div className="space-y-2">
              <div className="flex items-center justify-between px-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-red-600 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5" />
                  {lang === "bn" ? "ক্যাটাগরি সমূহ" : "Shop by Categories"}
                </p>
                <span className="text-[11px] text-neutral-400 font-medium">
                  {mainCategories.length}
                </span>
              </div>

              <Accordion className="space-y-1.5">
                {mainCategories.map((cat) => {
                  const subCats = getSubCategories(cat._id);
                  const thumb = resolveImageUrl(cat.images?.[0]);

                  if (subCats.length === 0) {
                    return (
                      <div
                        key={cat._id}
                        className="rounded-xl border border-neutral-200/80 bg-neutral-50/60 hover:bg-red-50/50 hover:border-red-200 transition-colors"
                      >
                        <Link
                          href={`/?category=${encodeURIComponent(cat.slug)}#featured`}
                          onClick={() => setOpen(false)}
                          className="flex items-center justify-between p-2.5 gap-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="relative w-8 h-8 rounded-lg bg-white border border-neutral-200 shrink-0 overflow-hidden p-0.5">
                              {thumb ? (
                                <Image
                                  src={thumb}
                                  alt={cat.title}
                                  fill
                                  sizes="32px"
                                  className="object-contain"
                                />
                              ) : (
                                <Package className="w-4 h-4 m-auto text-red-500" />
                              )}
                            </div>
                            <span className="text-xs font-semibold text-neutral-800 truncate">
                              {cat.title}
                            </span>
                          </div>
                          <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                        </Link>
                      </div>
                    );
                  }

                  return (
                    <AccordionItem
                      key={cat._id}
                      value={cat._id}
                      className="rounded-xl border border-neutral-200/80 bg-neutral-50/60 px-2.5 not-last:border-b"
                    >
                      <AccordionTrigger className="py-2.5 hover:no-underline">
                        <div className="flex items-center gap-2.5 min-w-0 pr-2">
                          <div className="relative w-8 h-8 rounded-lg bg-white border border-neutral-200 shrink-0 overflow-hidden p-0.5">
                            {thumb ? (
                              <Image
                                src={thumb}
                                alt={cat.title}
                                fill
                                sizes="32px"
                                className="object-contain"
                              />
                            ) : (
                              <Package className="w-4 h-4 m-auto text-red-500" />
                            )}
                          </div>
                          <span className="text-xs font-semibold text-neutral-800 truncate">
                            {cat.title}
                          </span>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="pb-2.5 pt-1">
                        <div className="space-y-1 pl-2 border-l-2 border-red-200">
                          <Link
                            href={`/?category=${encodeURIComponent(cat.slug)}#featured`}
                            onClick={() => setOpen(false)}
                            className="block py-1.5 px-2 rounded-md text-xs font-semibold text-red-600 hover:bg-red-50 no-underline!"
                          >
                            All {cat.title} →
                          </Link>
                          {subCats.map((sub) => {
                            const children = getChildCategories(sub._id);
                            const isSubExpanded = expandedSubId === sub._id;
                            return (
                              <div key={sub._id} className="space-y-1">
                                <div className="flex items-center justify-between rounded-md hover:bg-white px-2 py-1.5">
                                  <Link
                                    href={`/?subcategory=${encodeURIComponent(sub.slug)}#featured`}
                                    onClick={() => setOpen(false)}
                                    className="text-xs font-medium text-neutral-700 hover:text-red-600 flex-1 truncate no-underline!"
                                  >
                                    {sub.title}
                                  </Link>
                                  {children.length > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedSubId(
                                          isSubExpanded ? null : sub._id
                                        )
                                      }
                                      className="p-1 text-neutral-400 hover:text-red-600 cursor-pointer"
                                      aria-label={`Toggle ${sub.title}`}
                                    >
                                      <ChevronDown
                                        className={`w-3.5 h-3.5 transition-transform ${
                                          isSubExpanded
                                            ? "rotate-180 text-red-600"
                                            : ""
                                        }`}
                                      />
                                    </button>
                                  ) : null}
                                </div>

                                {isSubExpanded && children.length > 0 ? (
                                  <div className="pl-3 space-y-1 py-1 bg-white/80 rounded-md">
                                    {children.map((child) => (
                                      <Link
                                        key={child._id}
                                        href={`/?childCategory=${encodeURIComponent(child.slug)}#featured`}
                                        onClick={() => setOpen(false)}
                                        className="flex items-center gap-1.5 py-1 px-2 text-[11px] text-neutral-600 hover:text-red-600 no-underline!"
                                      >
                                        <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                                        <span className="truncate">
                                          {child.title}
                                        </span>
                                      </Link>
                                    ))}
                                  </div>
                                ) : null}
                              </div>
                            );
                          })}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            </div>
          </div>
        </ScrollArea>

        {/* Bottom Support Bar */}
        <div className="p-3.5 border-t border-neutral-200 bg-neutral-50 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <a
              href={`tel:${settings.hotline}`}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition shadow-xs"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>{lang === "bn" ? "কল করুন" : "Hotline"}</span>
            </a>
            <a
              href={whatsapp?.resolvedLink || "https://wa.me/8801602047512"}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#25D366] hover:brightness-105 text-white text-xs font-semibold transition shadow-xs"
            >
              <User className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export interface CategorySelection {
  level: "category" | "subcategory" | "childCategory";
  slug: string;
  title: string;
}

interface DesktopCategoriesMenuProps {
  categories: Category[];
  selectedLabel?: string | null;
  onSelectCategory?: (selection: CategorySelection) => void;
  variant?: "navbar" | "filter";
  popoverAlign?: "left" | "right";
}

export function DesktopCategoriesMegaMenu({
  categories,
  selectedLabel,
  onSelectCategory,
  variant = "navbar",
  popoverAlign = "left",
}: DesktopCategoriesMenuProps) {
  const [open, setOpen] = useState(false);
  const [activeMainId, setActiveMainId] = useState<string | null>(null);
  const [activeSubId, setActiveSubId] = useState<string | null>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const closeTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const { lang } = useStore();

  React.useEffect(() => {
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

  const mainCategories = useMemo(
    () =>
      categories.filter(
        (c) => c.status === "ACTIVE" && (c.level === 0 || !c.parentId)
      ),
    [categories]
  );

  const getSubCategories = (parentId: string) =>
    categories.filter(
      (c) =>
        c.status === "ACTIVE" &&
        c.level === 1 &&
        String(c.parentId) === String(parentId)
    );

  const getChildCategories = (parentId: string) =>
    categories.filter(
      (c) =>
        c.status === "ACTIVE" &&
        c.level === 2 &&
        String(c.parentId) === String(parentId)
    );

  const activeSubCategories = activeMainId
    ? getSubCategories(activeMainId)
    : [];
  const activeChildCategories = activeSubId
    ? getChildCategories(activeSubId)
    : [];

  const handleMouseEnter = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setOpen(true);
    if (!activeMainId && mainCategories[0]) {
      setActiveMainId(mainCategories[0]._id);
    }
  };

  const handleMouseLeave = () => {
    closeTimeoutRef.current = setTimeout(() => {
      setOpen(false);
      setActiveMainId(null);
      setActiveSubId(null);
    }, 160);
  };

  const handlePick = (sel: CategorySelection) => {
    onSelectCategory?.(sel);
    setOpen(false);
  };

  const isFilter = variant === "filter";

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={isFilter ? undefined : handleMouseEnter}
      onMouseLeave={isFilter ? undefined : handleMouseLeave}
    >
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => {
            const next = !prev;
            if (next && !activeMainId && mainCategories[0]) {
              setActiveMainId(mainCategories[0]._id);
            }
            return next;
          });
        }}
        aria-expanded={open}
        aria-label="Toggle categories hamburger menu"
        className={
          isFilter
            ? `flex items-center justify-between gap-2 h-9 px-3 w-full sm:w-auto sm:min-w-[165px] max-w-full rounded-lg border text-xs sm:text-sm font-medium whitespace-nowrap transition cursor-pointer shadow-2xs ${
                open || selectedLabel
                  ? "text-red-600 bg-red-50 border-red-300"
                  : "text-neutral-800 bg-white border-neutral-300 hover:border-red-400 hover:text-red-600"
              }`
            : `flex items-center gap-2 px-3 py-2 font-medium text-sm whitespace-nowrap rounded-lg transition cursor-pointer ${
                open
                  ? "text-red-600 bg-red-50"
                  : "text-neutral-700 hover:text-red-600 hover:bg-neutral-50"
              }`
        }
      >
        <span className="flex items-center gap-2 min-w-0">
          <svg
            className={isFilter ? "w-4 h-4 shrink-0 text-red-500" : "w-5 h-5"}
            fill="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <rect y="4" width="22" height="2" rx="1" />
            <rect y="11" width="22" height="2" rx="1" />
            <rect y="18" width="22" height="2" rx="1" />
          </svg>
          <span className="truncate max-w-[150px] sm:max-w-[170px]">
            {selectedLabel || (lang === "bn" ? "ক্যাটাগরি" : "Categories")}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open ? (
        <div
          className={`absolute top-full pt-2 z-50 animate-in fade-in-0 zoom-in-95 duration-150 ${
            popoverAlign === "right" ? "right-0" : "left-0"
          }`}
        >
          <div className="bg-white rounded-xl shadow-2xl border border-neutral-200 flex overflow-x-auto min-h-[300px] sm:min-h-[340px] max-h-[70vh] max-w-[calc(100vw-2rem)] lg:max-w-[740px] xl:max-w-[810px] ring-1 ring-black/5">
            {/* Column 1: Main Categories */}
            <div className="w-[215px] sm:w-[235px] xl:w-[270px] shrink-0 overflow-y-auto border-r border-neutral-100 bg-neutral-50/50 py-2">
              <div className="px-3.5 py-1.5 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                Main Categories
              </div>
              {mainCategories.map((cat) => {
                const isActive = activeMainId === cat._id;
                const hasSub = getSubCategories(cat._id).length > 0;
                const thumb = resolveImageUrl(cat.images?.[0]);

                const itemContent = (
                  <>
                    <span className="flex items-center gap-2.5 flex-1 min-w-0">
                      {thumb ? (
                        <span className="relative w-8 h-8 rounded-md overflow-hidden bg-white shrink-0 border border-neutral-200/70 p-0.5 block">
                          <Image
                            src={thumb}
                            alt={cat.title}
                            fill
                            sizes="32px"
                            className="object-contain"
                          />
                        </span>
                      ) : null}
                      <span className="truncate text-xs sm:text-sm font-medium">
                        {cat.title}
                      </span>
                    </span>
                    {hasSub ? (
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 transition-transform ${
                          isActive
                            ? "text-white translate-x-0.5"
                            : "text-neutral-400 group-hover:text-neutral-600"
                        }`}
                      />
                    ) : null}
                  </>
                );

                const cls = `w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition group cursor-pointer ${
                  isActive
                    ? "bg-red-600 text-white font-medium shadow-xs"
                    : "text-neutral-800 hover:bg-neutral-100"
                }`;

                return (
                  <div
                    key={cat._id}
                    onMouseEnter={() => {
                      setActiveMainId(cat._id);
                      setActiveSubId(null);
                    }}
                    className="px-1.5 py-0.5"
                  >
                    {onSelectCategory ? (
                      <button
                        type="button"
                        onClick={() =>
                          handlePick({
                            level: "category",
                            slug: cat.slug,
                            title: cat.title,
                          })
                        }
                        className={cls}
                      >
                        {itemContent}
                      </button>
                    ) : (
                      <Link
                        href={`/?category=${encodeURIComponent(cat.slug)}#featured`}
                        onClick={() => setOpen(false)}
                        className={cls}
                      >
                        {itemContent}
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Column 2: Sub Categories */}
            {activeMainId && activeSubCategories.length > 0 ? (
              <div className="w-[205px] sm:w-[225px] xl:w-[265px] shrink-0 overflow-y-auto border-r border-neutral-100 bg-white py-2">
                <div className="px-3.5 py-1.5 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                  Sub Categories
                </div>
                {activeSubCategories.map((sub) => {
                  const isActive = activeSubId === sub._id;
                  const hasChild = getChildCategories(sub._id).length > 0;
                  const thumb = resolveImageUrl(sub.images?.[0]);

                  const subContent = (
                    <>
                      <span className="flex items-center gap-2.5 flex-1 min-w-0">
                        {thumb ? (
                          <span className="relative w-7 h-7 rounded-md overflow-hidden bg-neutral-50 shrink-0 border border-neutral-100 block">
                            <Image
                              src={thumb}
                              alt={sub.title}
                              fill
                              sizes="28px"
                              className="object-contain"
                            />
                          </span>
                        ) : null}
                        <span className="truncate text-xs sm:text-sm">
                          {sub.title}
                        </span>
                      </span>
                      {hasChild ? (
                        <ChevronRight
                          className={`w-4 h-4 shrink-0 transition-transform ${
                            isActive
                              ? "text-red-600 translate-x-0.5"
                              : "text-neutral-300 group-hover:text-neutral-500"
                          }`}
                        />
                      ) : null}
                    </>
                  );

                  const subCls = `w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition group cursor-pointer ${
                    isActive
                      ? "bg-red-50 text-red-600 font-semibold"
                      : "text-neutral-700 hover:bg-neutral-50"
                  }`;

                  return (
                    <div
                      key={sub._id}
                      onMouseEnter={() => setActiveSubId(sub._id)}
                      className="px-1.5 py-0.5"
                    >
                      {onSelectCategory ? (
                        <button
                          type="button"
                          onClick={() =>
                            handlePick({
                              level: "subcategory",
                              slug: sub.slug,
                              title: sub.title,
                            })
                          }
                          className={subCls}
                        >
                          {subContent}
                        </button>
                      ) : (
                        <Link
                          href={`/?subcategory=${encodeURIComponent(sub.slug)}#featured`}
                          onClick={() => setOpen(false)}
                          className={subCls}
                        >
                          {subContent}
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : null}

            {/* Column 3: Child Categories */}
            {activeSubId && activeChildCategories.length > 0 ? (
              <div className="w-[195px] sm:w-[215px] xl:w-[255px] shrink-0 overflow-y-auto bg-neutral-50/40 py-2">
                <div className="px-3.5 py-1.5 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                  Models & Parts
                </div>
                <div className="px-2 space-y-0.5">
                  {activeChildCategories.map((child) => {
                    const childCls =
                      "w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-red-50 text-sm text-neutral-700 hover:text-red-600 transition group cursor-pointer text-left";
                    const childInner = (
                      <>
                        <span className="w-1.5 h-1.5 rounded-full bg-neutral-300 group-hover:bg-red-500 transition-colors shrink-0" />
                        <span className="truncate flex-1 font-medium text-xs sm:text-sm">
                          {child.title}
                        </span>
                      </>
                    );
                    return onSelectCategory ? (
                      <button
                        key={child._id}
                        type="button"
                        onClick={() =>
                          handlePick({
                            level: "childCategory",
                            slug: child.slug,
                            title: child.title,
                          })
                        }
                        className={childCls}
                      >
                        {childInner}
                      </button>
                    ) : (
                      <Link
                        key={child._id}
                        href={`/?childCategory=${encodeURIComponent(child.slug)}#featured`}
                        onClick={() => setOpen(false)}
                        className={childCls}
                      >
                        {childInner}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
