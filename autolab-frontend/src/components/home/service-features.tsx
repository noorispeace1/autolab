"use client";

import React from "react";
import { CreditCard, Headphones, ShieldCheck, Truck } from "lucide-react";
import { useStore } from "@/context/store-context";

export function ServiceFeatures() {
  const { lang } = useStore();

  const features = [
    {
      icon: Truck,
      title:
        lang === "bn" ? "দ্রুত সারাদেশে ডেলিভারি" : "Fast Nationwide Delivery",
      shortTitle: lang === "bn" ? "দ্রুত ডেলিভারি" : "Fast Delivery",
      desc:
        lang === "bn"
          ? "বাংলাদেশের যেকোনো প্রান্তে শিপিং"
          : "Quick shipping across Bangladesh",
    },
    {
      icon: ShieldCheck,
      title: lang === "bn" ? "১০০% অরিজিনাল পণ্য" : "100% Genuine Products",
      shortTitle: lang === "bn" ? "১০০% অরিজিনাল" : "100% Genuine",
      desc:
        lang === "bn"
          ? "অথেনটিক পার্টস ও এক্সেসরিজ"
          : "Authentic parts & accessories",
    },
    {
      icon: CreditCard,
      title: lang === "bn" ? "ক্যাশ অন ডেলিভারি" : "Cash on Delivery",
      shortTitle: lang === "bn" ? "ক্যাশ অন ডেলিভারি" : "Cash on Delivery",
      desc:
        lang === "bn"
          ? "পণ্য হাতে পেয়ে মূল্য পরিশোধ"
          : "Pay safely upon receiving order",
    },
    {
      icon: Headphones,
      title: lang === "bn" ? "২৪/৭ এক্সপার্ট সাপোর্ট" : "24/7 Expert Support",
      shortTitle: lang === "bn" ? "২৪/৭ সাপোর্ট" : "24/7 Support",
      desc:
        lang === "bn"
          ? "সরাসরি ফোন ও হোয়াটসঅ্যাপ সহায়তা"
          : "Direct phone & WhatsApp help",
    },
  ];

  return (
    <section
      aria-label="Store highlights"
      className="w-full bg-white border border-neutral-200/90 rounded-2xl p-3 sm:p-5 lg:px-7 lg:py-5 shadow-2xs"
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6 lg:divide-x divide-neutral-100">
        {features.map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className={`flex items-center gap-2.5 sm:gap-3.5 text-left min-w-0 ${
                idx > 0 ? "lg:pl-6" : ""
              }`}
            >
              <div className="w-9 h-9 sm:w-11 sm:h-11 lg:w-12 lg:h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0 border border-red-100/80">
                <Icon className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.1]" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-[11px] sm:text-xs lg:text-sm font-bold text-neutral-900 leading-snug truncate">
                  <span className="sm:hidden">{item.shortTitle}</span>
                  <span className="hidden sm:inline">{item.title}</span>
                </h3>
                <p className="text-[10px] sm:text-[11px] lg:text-xs text-neutral-500 mt-0.5 truncate">
                  {item.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
