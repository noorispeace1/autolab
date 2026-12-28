"use client";

import React, { useState } from "react";
import { Loader2 } from "lucide-react";

interface GoogleAuthButtonProps {
  label?: string;
}

export function GoogleAuthButton({
  label = "Continue with Google",
}: GoogleAuthButtonProps) {
  const [redirecting, setRedirecting] = useState(false);

  return (
    <div className="mt-5">
      {/* Subtle Divider matching AutoLab Card */}
      <div className="relative flex items-center justify-center mb-4">
        <div className="w-full border-t border-neutral-200/90" />
        <span className="bg-white px-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-400 shrink-0">
          or continue with
        </span>
        <div className="w-full border-t border-neutral-200/90" />
      </div>

      {/* Official Google Branded Button tailored to AutoLab rounded-2xl aesthetic */}
      <a
        href="/api/auth/google"
        onClick={() => setRedirecting(true)}
        aria-disabled={redirecting}
        className={`group relative w-full h-12 rounded-2xl border border-neutral-200/95 bg-white hover:bg-red-50/35 hover:border-[#DC2626]/45 text-neutral-800 font-semibold text-sm sm:text-[15px] shadow-2xs hover:shadow-md transition-all duration-200 flex items-center justify-center gap-3 active:scale-[0.99] cursor-pointer ${
          redirecting ? "pointer-events-none opacity-65" : ""
        }`}
      >
        {redirecting ? (
          <>
            <Loader2 className="w-5 h-5 text-[#DC2626] animate-spin" />
            <span>Connecting to Google...</span>
          </>
        ) : (
          <>
            <span className="w-7 h-7 rounded-full bg-neutral-50 group-hover:bg-white border border-neutral-100 flex items-center justify-center shadow-2xs transition-transform duration-200 group-hover:scale-105">
              <svg
                className="w-[18px] h-[18px]"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
            </span>
            <span className="group-hover:text-neutral-950 transition-colors">
              {label}
            </span>
          </>
        )}
      </a>
    </div>
  );
}
