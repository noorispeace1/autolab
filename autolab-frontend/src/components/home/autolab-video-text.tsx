import React from "react";

const CAR_REPAIR_VIDEO_HD = "https://assets.mixkit.co/videos/41481/41481-720.mp4";
const CAR_REPAIR_VIDEO_SD = "https://assets.mixkit.co/videos/41481/41481-360.mp4";

export function AutolabVideoText() {
  return (
    <section
      aria-label="AutoLab Car Repair Showcase"
      className="relative w-full rounded-2xl sm:rounded-3xl overflow-hidden bg-[#09090B] border border-neutral-800/90 shadow-[0_12px_40px_rgba(0,0,0,0.22)] select-none"
    >
      {/* Subtle Top Red Accent Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[70%] h-44 rounded-full bg-red-600/20 blur-3xl z-30"
      />

      {/* Main Video-Inside-Text Masked Canvas */}
      <div className="relative h-[135px] sm:h-[195px] md:h-[240px] lg:h-[280px] w-full overflow-hidden flex items-center justify-center">
        {/* Subtle Dark Automotive Gradient Fallback Underneath Video */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_35%_50%,#dc2626_0%,#7f1d1d_35%,#09090b_85%)]"
        />

        {/* Real Looping Car Repair Video */}
        <video
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          className="absolute inset-0 w-full h-full object-cover scale-105 brightness-125 contrast-115 saturate-115"
        >
          <source src={CAR_REPAIR_VIDEO_HD} type="video/mp4" />
          <source src={CAR_REPAIR_VIDEO_SD} type="video/mp4" />
        </video>

        {/* Multiply Mask Overlay: Black hides video, White AUTOLAB letters reveal pure video */}
        <div className="absolute inset-0 bg-[#09090B] mix-blend-multiply flex items-center justify-center">
          <span
            className="font-black uppercase tracking-[-0.04em] leading-none text-white whitespace-nowrap"
            style={{
              fontSize: "clamp(3.3rem, 15.2vw, 12.2rem)",
            }}
          >
            AUTOLAB
          </span>
        </div>

        {/* Crisp Subtle Hairline Outline so Letter Edges Pop Razor-Sharp */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative z-20 flex items-center justify-center"
        >
          <span
            className="font-black uppercase tracking-[-0.04em] leading-none text-transparent whitespace-nowrap"
            style={{
              fontSize: "clamp(3.3rem, 15.2vw, 12.2rem)",
              WebkitTextStroke: "1px rgba(255,255,255,0.22)",
            }}
          >
            AUTOLAB
          </span>
        </div>
      </div>

      {/* Bottom Tagline Strip */}
      <div className="relative z-30 flex items-center justify-center gap-3 sm:gap-5 px-4 pb-3.5 sm:pb-4.5">
        <span className="h-px w-8 sm:w-20 bg-gradient-to-r from-transparent to-red-500/80" />
        <p className="text-[10px] sm:text-xs font-extrabold uppercase tracking-[0.26em] sm:tracking-[0.34em] text-white/80 text-center">
          Service <span className="text-red-500 mx-1">•</span> Repair{" "}
          <span className="text-red-500 mx-1">•</span> Genuine Parts
        </p>
        <span className="h-px w-8 sm:w-20 bg-gradient-to-l from-transparent to-red-500/80" />
      </div>
    </section>
  );
}
