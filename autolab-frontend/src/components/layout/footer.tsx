"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronRight,
  Heart,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { useStore } from "@/context/store-context";
import type { SiteSettings } from "@/types/catalog";

export function CatalogCtaAndFooter({ settings }: { settings: SiteSettings }) {
  const { lang } = useStore();
  const [chatOpen, setChatOpen] = useState(false);

  const whatsapp = settings.socialLinks.find(
    (s) => s.platform.toLowerCase() === "whatsapp"
  );

  return (
    <>
      {/* Premium White Catalog CTA Banner */}
      <section className="bg-white text-neutral-900 py-12 lg:py-16 mt-10 border-t border-neutral-200">
        <div className="text-center max-w-3xl mx-auto px-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-red-50 text-red-600 rounded-full text-xs font-bold uppercase tracking-wider mb-4 border border-red-200">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AutoLab Premium Catalog</span>
          </div>
          <h2 className="text-2xl lg:text-4xl font-extrabold text-neutral-900 mb-3.5 tracking-tight">
            {lang === "bn"
              ? "আপনার কাঙ্ক্ষিত পার্টস খুঁজে পাচ্ছেন না?"
              : "Can't Find What You're Looking For?"}
          </h2>
          <p className="text-neutral-500 mb-7 text-sm lg:text-base max-w-xl mx-auto">
            {lang === "bn"
              ? "আমাদের সম্পূর্ণ মোটরসাইকেল স্পেয়ার পার্টস, রাইডিং এক্সেসরিজ ও ইঞ্জিন অয়েল কালেকশন ঘুরে দেখুন।"
              : "Explore our full collection of motorcycle spare parts, riding accessories, lubricants, and tires with fast delivery across Bangladesh."}
          </p>
          <a
            href="#categories"
            className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold text-sm sm:text-base shadow-lg shadow-red-600/20 transition-all duration-300 hover:scale-[1.02]"
          >
            <span>
              {lang === "bn" ? "সকল পণ্য ব্রাউজ করুন" : "Browse All Products"}
            </span>
            <ChevronRight className="w-5 h-5" />
          </a>
        </div>
      </section>

      {/* Main Footer */}
      <footer
        role="contentinfo"
        className="bg-white text-neutral-700 border-t border-neutral-200 mt-auto"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 py-10 sm:py-12">
            {/* Brand Column */}
            <div>
              <div className="relative h-12 w-40 mb-4 overflow-hidden rounded-sm">
                <Image
                  src={settings.logoUrl}
                  alt={`${settings.siteName} Logo`}
                  fill
                  sizes="160px"
                  className="object-contain object-left"
                />
              </div>
              <p className="text-neutral-600 text-sm leading-relaxed mb-4">
                Your trusted destination for authentic motorcycle spare parts,
                lubricants &amp; riding accessories across Bangladesh.
              </p>
              <div className="flex items-center gap-2 text-sm text-red-600 font-medium">
                <Heart className="w-4 h-4 fill-red-600 text-red-600" />
                <span>Genuine parts that inspire confidence</span>
              </div>
            </div>

            {/* Quick Links */}
            <div>
              <h4 className="text-base font-bold text-neutral-900 mb-4 flex items-center gap-2">
                <span className="w-1 h-5 bg-red-600 rounded-full" />
                <span>Quick Links</span>
              </h4>
              <ul className="space-y-2.5 text-sm">
                {[
                  { label: "Home", href: "/" },
                  { label: "My Dashboard", href: "/dashboard" },
                  { label: "Become an Investor", href: "/investor" },
                  { label: "Sign In", href: "/auth/login" },
                  { label: "Create Account", href: "/auth/register" },
                  { label: "Shop by Categories", href: "/#categories" },
                  { label: "Flash Deals", href: "/#flash-deals" },
                ].map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-neutral-600 hover:text-red-600 hover:pl-1.5 transition-all inline-block"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Contact Us */}
            <div>
              <h4 className="text-base font-bold text-neutral-900 mb-4 flex items-center gap-2">
                <span className="w-1 h-5 bg-red-600 rounded-full" />
                <span>Contact Us</span>
              </h4>
              <ul className="space-y-3 text-neutral-600 text-sm">
                <li className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-red-500 shrink-0 mt-1" />
                  <span>{settings.address}</span>
                </li>
                {settings.phones.slice(0, 2).map((phone) => (
                  <li key={phone} className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-red-500 shrink-0" />
                    <a
                      href={`tel:${phone}`}
                      className="hover:text-red-600 transition-colors"
                    >
                      {phone}
                    </a>
                  </li>
                ))}
                {settings.emails.slice(0, 1).map((email) => (
                  <li key={email} className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-red-500 shrink-0" />
                    <a
                      href={`mailto:${email}`}
                      className="hover:text-red-600 transition-colors break-all"
                    >
                      {email}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Customer Service */}
            <div>
              <h4 className="text-base font-bold text-neutral-900 mb-4 flex items-center gap-2">
                <span className="w-1 h-5 bg-red-600 rounded-full" />
                <span>Support Hours</span>
              </h4>
              <div className="bg-red-50 border border-red-200 rounded-2xl p-4 shadow-2xs">
                <p className="text-xs text-red-600 mb-1 font-bold uppercase tracking-wide">
                  Customer Service
                </p>
                <p className="text-sm font-semibold text-neutral-900">
                  9:00 AM - 11:00 PM Daily
                </p>
                <p className="text-xs text-neutral-500 mt-1">
                  Saturday - Thursday | Nationwide Support
                </p>
              </div>

              <Link
                href="/investor"
                className="mt-3.5 w-full inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-neutral-950 hover:bg-red-600 text-white text-sm font-bold shadow-sm transition-colors group"
              >
                <TrendingUp className="w-4 h-4 text-red-400 group-hover:text-white transition-colors" />
                <span>
                  {lang === "bn" ? "ইনভেস্টর হন" : "Become an Investor"}
                </span>
                <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </div>

          <div className="border-t border-neutral-200 pt-5 pb-28 lg:pb-7 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-neutral-500 text-center sm:text-left">
            <p>
              © 2026{" "}
              <span className="font-semibold text-red-600">AutoLab</span>. All
              rights reserved.
            </p>
            <div className="flex items-center gap-3">
              <Link href="/" className="hover:text-red-600 transition-colors">
                Privacy Policy
              </Link>
              <span className="text-neutral-300">|</span>
              <Link href="/" className="hover:text-red-600 transition-colors">
                Terms of Service
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating Bottom-Right Chat Button */}
      <div className="fixed bottom-[84px] lg:bottom-6 right-3.5 sm:right-5 z-40 flex flex-col items-end gap-2.5">
        {chatOpen ? (
          <div className="flex flex-col items-end gap-2 mb-1 animate-in fade-in-0 slide-in-from-bottom-2 duration-150">
            <a
              href={whatsapp?.resolvedLink || "https://wa.me/8801602047512"}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2.5 pr-4 pl-2.5 py-2 rounded-full bg-[#25D366] text-white text-xs sm:text-sm font-semibold shadow-lg hover:brightness-105 transition"
            >
              <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
                <MessageCircle className="w-4 h-4" />
              </span>
              <span>WhatsApp</span>
            </a>
            <a
              href={`tel:${settings.hotline}`}
              className="flex items-center gap-2.5 pr-4 pl-2.5 py-2 rounded-full bg-red-600 text-white text-xs sm:text-sm font-semibold shadow-lg hover:bg-red-700 transition"
            >
              <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
                <Phone className="w-4 h-4" />
              </span>
              <span>Call Hotline</span>
            </a>
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => setChatOpen((prev) => !prev)}
          aria-label={chatOpen ? "Close support chat" : "Open support chat"}
          className="relative w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-neutral-950 hover:bg-neutral-800 text-white shadow-xl flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
        >
          {chatOpen ? (
            <X className="w-5 h-5" />
          ) : (
            <MessageCircle className="w-5 h-5" />
          )}
        </button>
      </div>
    </>
  );
}
