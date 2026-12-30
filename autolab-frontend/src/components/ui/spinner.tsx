import React from "react";
import { Cog, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface SpinnerProps extends React.SVGProps<SVGSVGElement> {
  size?: "xs" | "sm" | "md" | "lg";
}

const SPINNER_SIZES = {
  xs: "w-3 h-3",
  sm: "w-4 h-4",
  md: "w-5 h-5",
  lg: "w-7 h-7",
};

/**
 * Lightweight shadcn-style inline spinner for buttons, inputs & badges.
 */
export function Spinner({ size = "sm", className, ...props }: SpinnerProps) {
  return (
    <Loader2
      role="status"
      aria-label="Loading"
      className={cn(
        "animate-spin text-current shrink-0",
        SPINNER_SIZES[size],
        className
      )}
      {...props}
    />
  );
}

interface AutoLabSpinnerProps {
  label?: string;
  sublabel?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Branded AutoLab automotive gear/ring spinner matching the red & black theme.
 */
export function AutoLabSpinner({
  label = "লোড হচ্ছে...",
  sublabel,
  size = "md",
  className,
}: AutoLabSpinnerProps) {
  const outerSize =
    size === "sm"
      ? "w-10 h-10"
      : size === "lg"
        ? "w-16 h-16"
        : "w-12 h-12";
  const iconSize =
    size === "sm" ? "w-4 h-4" : size === "lg" ? "w-6 h-6" : "w-5 h-5";

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center gap-3 select-none",
        className
      )}
    >
      <div className={cn("relative flex items-center justify-center", outerSize)}>
        {/* Subtle static track */}
        <span className="absolute inset-0 rounded-full border-[3px] border-red-100" />
        {/* Fast red automotive arc */}
        <span className="absolute inset-0 rounded-full border-[3px] border-transparent border-t-[#DC2626] border-r-[#DC2626]/40 animate-spin" />
        {/* Inner slow counter-rotating gear emblem */}
        <span className="relative flex items-center justify-center w-[62%] h-[62%] rounded-full bg-neutral-950 text-white shadow-sm">
          <Cog
            className={cn(
              "text-red-500 animate-[spin_3s_linear_infinite_reverse]",
              iconSize
            )}
          />
        </span>
      </div>

      {(label || sublabel) && (
        <div className="text-center space-y-0.5">
          {label ? (
            <p className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight">
              {label}
            </p>
          ) : null}
          {sublabel ? (
            <p className="text-[11px] text-slate-500">{sublabel}</p>
          ) : null}
        </div>
      )}
    </div>
  );
}

interface PageLoaderProps {
  label?: string;
  sublabel?: string;
  fullScreen?: boolean;
  className?: string;
}

export function PageLoader({
  label = "AutoLab লোড হচ্ছে...",
  sublabel = "অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন",
  fullScreen = false,
  className,
}: PageLoaderProps) {
  return (
    <div
      className={cn(
        "w-full flex items-center justify-center px-4",
        fullScreen ? "min-h-screen bg-[#F8FAFC]" : "min-h-[260px] py-12",
        className
      )}
    >
      <div className="bg-white/95 backdrop-blur-xs rounded-3xl border border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.06)] px-8 py-7">
        <AutoLabSpinner size="lg" label={label} sublabel={sublabel} />
      </div>
    </div>
  );
}
