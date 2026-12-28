import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Card } from "@/components/ui/card";

interface AuthShellProps {
  logoUrl: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthShell({ logoUrl, subtitle, children }: AuthShellProps) {
  return (
    <main className="min-h-dvh bg-[#FAFAFA] flex items-center justify-center px-3.5 sm:px-4 py-6 sm:py-12 overflow-x-clip">
      <div className="w-full max-w-[440px]">
        {/* Back to Shop Pill Button */}
        <div className="mb-4 sm:mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 bg-white border border-[#DC2626] text-[#DC2626] hover:bg-[#DC2626] hover:text-white transition-all duration-200 text-xs sm:text-sm font-medium px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full shadow-2xs"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>Back to Shop</span>
          </Link>
        </div>

        {/* Centered AutoLab Logo & Brand Greeting */}
        <div className="text-center mb-5 sm:mb-6">
          <Link
            href="/"
            aria-label="AutoLab Home"
            className="inline-block mb-2.5 sm:mb-3"
          >
            <div className="relative h-12 sm:h-16 w-40 sm:w-56 mx-auto overflow-hidden bg-black rounded-xs">
              <Image
                src={logoUrl}
                alt="AutoLab"
                fill
                preload
                sizes="(max-width: 640px) 160px, 224px"
                className="object-contain"
              />
            </div>
          </Link>
          <h1 className="text-xl sm:text-[26px] font-bold text-[#DC2626] tracking-tight leading-tight">
            autolab
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">{subtitle}</p>
        </div>

        {/* Main White Form Card (shadcn Card) */}
        <Card className="bg-white rounded-2xl sm:rounded-3xl shadow-[0_8px_30px_rgba(0,0,0,0.06)] p-4 sm:p-8 border border-neutral-100 ring-0 gap-0">
          {children}
        </Card>
      </div>
    </main>
  );
}
