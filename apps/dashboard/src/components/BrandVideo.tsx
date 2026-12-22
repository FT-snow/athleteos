"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export function BrandVideo({ className }: { className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      if (query.matches) ref.current?.pause();
      else ref.current?.play().catch(() => {});
    };
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  return (
    <video
      ref={ref}
      src="/bg-video.mp4#t=0.1"
      className={cn("h-full w-full object-cover", className)}
      loop
      muted
      playsInline
      preload="metadata"
      aria-hidden
      tabIndex={-1}
    />
  );
}
