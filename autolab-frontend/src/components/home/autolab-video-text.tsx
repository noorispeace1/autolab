"use client";

import React, { useRef, useState } from "react";
import { Pause, Play, Wrench } from "lucide-react";

const VIDEO_SOURCES = [
  {
    id: "bike",
    label: "Bike Repair",
    src: "https://assets.mixkit.co/videos/42292/42292-720.mp4",
    fallback: "https://assets.mixkit.co/videos/42292/42292-360.mp4",
  },
  {
    id: "engine",
    label: "Engine Lab",
    src: "https://assets.mixkit.co/videos/41481/41481-720.mp4",
    fallback: "https://assets.mixkit.co/videos/41481/41481-360.mp4",
  },
] as const;

export function AutolabVideoText() {
  const [sourceIdx, setSourceIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);

  const activeSource = VIDEO_SOURCES[sourceIdx];

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => undefined);
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const handleSwitchSource = (nextIdx: number) => {
    setSourceIdx(nextIdx);
    setIsPlaying(true);
  };

  return (
    <section
      aria-label="AutoLab Repair Workshop Showcase"
      className="relative w-full rounded-2xl sm:rounded-3xl overflow-hidden bg-[#09090B] border border-neutral-800/90 shadow-[0_12px_40px_rgba(0,0,0,0.22)] select-none"
    >
      {/* Subtle Top Red Accent Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[70%] h-44 rounded-full bg-red-600/25 blur-3xl z-30"
      />

      {/* Top Meta Bar */}
      <div className="relative z-30 flex items-center justify-between gap-2 px-4 sm:px-6 pt-3.5 sm:pt-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-sm">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <Wrench className="w-3 h-3 text-red-400" />
          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] text-white/90">
            Auto Repair Workshop
          </span>
        </div>

        {/* Compact Switcher + Play/Pause Controls */}
        <div className="flex items-center gap-1.5">
          <div className="hidden sm:inline-flex items-center p-0.5 rounded-full bg-white/10 border border-white/15">
            {VIDEO_SOURCES.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSwitchSource(idx)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition cursor-pointer ${
                  idx === sourceIdx
                    ? "bg-[#DC2626] text-white shadow-sm"
                    : "text-white/70 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? "Pause workshop video" : "Play workshop video"}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/10 hover:bg-red-600 border border-white/15 text-white flex items-center justify-center transition cursor-pointer backdrop-blur-sm"
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5 translate-x-[1px]" />
            )}
          </button>
        </div>
      </div>

      {/* Main Video-Inside-Text Masked Canvas */}
      <div className="relative h-[120px] sm:h-[175px] md:h-[220px] lg:h-[260px] w-full overflow-hidden flex items-center justify-center">
        {/* Animated Garage Gradient Fallback Underneath Video */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,#ef4444_0%,#991b1b_35%,#18181b_85%)] animate-pulse"
        />

        {/* Real Looping Repair Shop Video */}
        <video
          key={activeSource.id}
          ref={videoRef}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          className="absolute inset-0 w-full h-full object-cover scale-105 brightness-125 contrast-115 saturate-125"
        >
          <source src={activeSource.src} type="video/mp4" />
          <source src={activeSource.fallback} type="video/mp4" />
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
