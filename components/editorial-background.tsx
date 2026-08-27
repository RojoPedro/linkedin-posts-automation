"use client";

import { useEffect, useRef } from "react";

export function EditorialBackground() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let targetX = -1000;
    let targetY = -1000;
    let currentX = -1000;
    let currentY = -1000;
    let isInside = false;
    let rafId: number | null = null;

    // Fattore di interpolazione (lerp): più basso = più inerzia/ritardo morbido
    const lerpFactor = 0.08;

    const animate = () => {
      if (isInside) {
        currentX += (targetX - currentX) * lerpFactor;
        currentY += (targetY - currentY) * lerpFactor;

        el.style.setProperty("--mouse-x", `${currentX.toFixed(1)}px`);
        el.style.setProperty("--mouse-y", `${currentY.toFixed(1)}px`);
        el.style.setProperty("--spotlight-opacity", "1");
      } else {
        el.style.setProperty("--spotlight-opacity", "0");
      }

      rafId = requestAnimationFrame(animate);
    };

    const handlePointerMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!isInside) {
        isInside = true;
        // Inizializza subito la posizione per evitare salti dal fuori-schermo
        if (currentX < -500) {
          currentX = targetX;
          currentY = targetY;
        }
      }
    };

    const handlePointerLeave = () => {
      isInside = false;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("mouseleave", handlePointerLeave);
    rafId = requestAnimationFrame(animate);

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
      {/* 1. Base subtle editorial grid (visibile e definita) */}
      <div className="editorial-dot-pattern absolute inset-0 opacity-80 dark:opacity-60" />

      {/* 2. Interactive Spotlight layer con animazione Lerp fluida */}
      <div
        className="editorial-spotlight-pattern absolute inset-0 transition-opacity duration-500"
        style={{
          opacity: "var(--spotlight-opacity, 0)",
          WebkitMaskImage:
            "radial-gradient(460px circle at var(--mouse-x, -1000px) var(--mouse-y, -1000px), black 0%, rgba(0,0,0,0.6) 40%, transparent 80%)",
          maskImage:
            "radial-gradient(460px circle at var(--mouse-x, -1000px) var(--mouse-y, -1000px), black 0%, rgba(0,0,0,0.6) 40%, transparent 80%)",
        }}
      />
    </div>
  );
}
