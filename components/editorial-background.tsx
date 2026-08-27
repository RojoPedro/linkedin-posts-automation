"use client";

import { useEffect, useRef } from "react";

export function EditorialBackground() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let rafId: number | null = null;
    let targetX = -1000;
    let targetY = -1000;

    const handlePointerMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;

      if (!rafId) {
        rafId = requestAnimationFrame(() => {
          if (el) {
            el.style.setProperty("--mouse-x", `${targetX}px`);
            el.style.setProperty("--mouse-y", `${targetY}px`);
            el.style.setProperty("--spotlight-opacity", "1");
          }
          rafId = null;
        });
      }
    };

    const handlePointerLeave = () => {
      if (el) {
        el.style.setProperty("--spotlight-opacity", "0");
      }
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("mouseleave", handlePointerLeave);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("mouseleave", handlePointerLeave);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none -z-10 overflow-hidden"
      style={
        {
          "--mouse-x": "-1000px",
          "--mouse-y": "-1000px",
          "--spotlight-opacity": "0",
        } as React.CSSProperties
      }
    >
      {/* 1. Base subtle editorial grid (sempre presente e leggerissima) */}
      <div className="editorial-dot-pattern absolute inset-0 opacity-[0.35] dark:opacity-[0.22]" />

      {/* 2. Interactive Spotlight layer (si illumina delicatamente attorno al cursore) */}
      <div
        className="editorial-spotlight-pattern absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: "var(--spotlight-opacity, 0)",
          WebkitMaskImage:
            "radial-gradient(360px circle at var(--mouse-x, -1000px) var(--mouse-y, -1000px), black 0%, transparent 80%)",
          maskImage:
            "radial-gradient(360px circle at var(--mouse-x, -1000px) var(--mouse-y, -1000px), black 0%, transparent 80%)",
        }}
      />
    </div>
  );
}
