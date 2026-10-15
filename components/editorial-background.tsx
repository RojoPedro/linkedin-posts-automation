"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "@/components/theme-provider";

interface Particle {
  originX: number;
  originY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const STEP = 28; // Spaziatura griglia (px)
const REPEL_RADIUS = 160; // Raggio del campo magnetico repulsivo originale
const MAX_REPEL_FORCE = 26; // Spostamento massimo della particella originale
const SPRING = 0.12; // Tensione molla di ritorno
const DAMPING = 0.78; // Smorzamento originale

const CARD_AURA_RADIUS = 56; // Raggio calibrato (2 passi esatti di griglia)
const CARD_MAX_FORCE = 8; // Spostamento morbido a contorno

export function EditorialBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    let particles: Particle[] = [];

    function initParticles() {
      if (!canvas) return;
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx?.scale(dpr, dpr);

      particles = [];

      // Griglia specchiata e centrata rispetto all'asse orizzontale centrale (width / 2)
      // Questo garantisce che qualsiasi card centrata con mx-auto abbia i bordi destro e sinistro a identica distanza dai pallini!
      const centerX = width / 2;
      const numHalfCols = Math.ceil(centerX / STEP) + 2;
      const totalRows = Math.ceil(height / STEP) + 2;

      for (let c = -numHalfCols; c <= numHalfCols; c++) {
        const px = Math.round(centerX + c * STEP);
        for (let r = 0; r < totalRows; r++) {
          const py = r * STEP;
          particles.push({
            originX: px,
            originY: py,
            x: px,
            y: py,
            vx: 0,
            vy: 0,
          });
        }
      }
    }

    initParticles();

    let mouseX = -2000;
    let mouseY = -2000;
    let targetMouseX = -2000;
    let targetMouseY = -2000;
    let isInside = false;
    let rafId: number | null = null;

    // Gestione Handoff alla Card
    let hoveredCardEl: HTMLElement | null = null;
    let targetCard = { left: 0, top: 0, right: 0, bottom: 0, active: false };
    const currentCard = { left: 0, top: 0, right: 0, bottom: 0, weight: 0 };

    const updateHoveredCard = () => {
      if (hoveredCardEl && document.contains(hoveredCardEl)) {
        const rect = hoveredCardEl.getBoundingClientRect();
        targetCard = {
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          active: true,
        };
      } else {
        targetCard.active = false;
      }
    };

    // Rileva in modo preciso quale elemento si trova sotto il cursore (anche durante lo scroll con mouse fermo)
    const checkCardUnderCursor = () => {
      if (!isInside || targetMouseX < 0 || targetMouseY < 0) {
        if (hoveredCardEl) {
          hoveredCardEl = null;
          targetCard.active = false;
        }
        return;
      }

      const underCursor = document.elementFromPoint(targetMouseX, targetMouseY);
      const cardEl = (underCursor as HTMLElement | null)?.closest?.(
        "[data-magnetic-card]",
      ) as HTMLElement | null;

      if (cardEl !== hoveredCardEl) {
        hoveredCardEl = cardEl;
        updateHoveredCard();
        if (cardEl && currentCard.weight === 0) {
          const rect = cardEl.getBoundingClientRect();
          currentCard.left = rect.left;
          currentCard.top = rect.top;
          currentCard.right = rect.right;
          currentCard.bottom = rect.bottom;
        }
      } else if (cardEl) {
        updateHoveredCard();
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      targetMouseX = e.clientX;
      targetMouseY = e.clientY;
      if (!isInside) {
        isInside = true;
        mouseX = targetMouseX;
        mouseY = targetMouseY;
      }
      checkCardUnderCursor();
    };

    const handlePointerLeave = () => {
      isInside = false;
      targetMouseX = -2000;
      targetMouseY = -2000;
      hoveredCardEl = null;
      targetCard.active = false;
    };

    const handleScroll = () => {
      checkCardUnderCursor();
    };

    const handleResize = () => {
      initParticles();
      checkCardUnderCursor();
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("mouseleave", handlePointerLeave);
    window.addEventListener("scroll", handleScroll, { passive: true, capture: true });
    window.addEventListener("resize", handleResize);

    const isDark = resolvedTheme === "dark";

    function render() {
      if (!ctx || !canvas) return;

      // 1. Sfera magnetica del cursore
      if (isInside) {
        mouseX += (targetMouseX - mouseX) * 0.1;
        mouseY += (targetMouseY - mouseY) * 0.1;
      } else {
        mouseX += (targetMouseX - mouseX) * 0.05;
        mouseY += (targetMouseY - mouseY) * 0.05;
      }

      // 2. Transizione fluida alla Card
      const targetWeight = targetCard.active ? 1 : 0;
      currentCard.weight += (targetWeight - currentCard.weight) * 0.14;

      if (currentCard.weight > 0.001) {
        currentCard.left += (targetCard.left - currentCard.left) * 0.16;
        currentCard.top += (targetCard.top - currentCard.top) * 0.16;
        currentCard.right += (targetCard.right - currentCard.right) * 0.16;
        currentCard.bottom += (targetCard.bottom - currentCard.bottom) * 0.16;
      }

      ctx.clearRect(0, 0, width, height);

      const baseAlpha = isDark ? 0.32 : 0.28;
      const baseR = isDark ? 148 : 100;
      const baseG = isDark ? 163 : 116;
      const baseB = isDark ? 184 : 139;

      const activeR = isDark ? 56 : 28;
      const activeG = isDark ? 189 : 121;
      const activeB = isDark ? 248 : 196;

      const cardWeight = currentCard.weight;
      const cursorWeight = 1 - cardWeight;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        let targetX = p.originX;
        let targetY = p.originY;
        let intensity = 0;

        // A. Cursore Libero: Sfera a campana originale (f578c99)
        if (cursorWeight > 0.01) {
          const dx = p.originX - mouseX;
          const dy = p.originY - mouseY;
          const dist = Math.hypot(dx, dy);

          if (dist < REPEL_RADIUS && dist > 0.01) {
            const normDist = dist / REPEL_RADIUS;
            const hillCurve = Math.sin(normDist * Math.PI);
            const force = hillCurve * MAX_REPEL_FORCE * cursorWeight;

            targetX += (dx / dist) * force;
            targetY += (dy / dist) * force;
            intensity += hillCurve * cursorWeight;
          }
        }

        // B. Card Hover: Aura geometrica bilanciata e uniforme su tutti i 4 lati
        if (cardWeight > 0.01) {
          const dxLeft = currentCard.left - p.originX;
          const dxRight = p.originX - currentCard.right;
          const dyTop = currentCard.top - p.originY;
          const dyBottom = p.originY - currentCard.bottom;

          const inSpanX = p.originX >= currentCard.left && p.originX <= currentCard.right;
          const inSpanY = p.originY >= currentCard.top && p.originY <= currentCard.bottom;

          let distCard = 9999;
          let dirX = 0;
          let dirY = 0;

          if (inSpanX && dyTop > 0) {
            // Fascia superiore
            distCard = dyTop;
            dirY = -1;
          } else if (inSpanX && dyBottom > 0) {
            // Fascia inferiore
            distCard = dyBottom;
            dirY = 1;
          } else if (inSpanY && dxLeft > 0) {
            // Fascia sinistra
            distCard = dxLeft;
            dirX = -1;
          } else if (inSpanY && dxRight > 0) {
            // Fascia destra
            distCard = dxRight;
            dirX = 1;
          } else if (dxLeft > 0 && dyTop > 0) {
            // Angolo Top-Left
            distCard = Math.hypot(dxLeft, dyTop);
            dirX = -dxLeft / distCard;
            dirY = -dyTop / distCard;
          } else if (dxRight > 0 && dyTop > 0) {
            // Angolo Top-Right
            distCard = Math.hypot(dxRight, dyTop);
            dirX = dxRight / distCard;
            dirY = -dyTop / distCard;
          } else if (dxLeft > 0 && dyBottom > 0) {
            // Angolo Bottom-Left
            distCard = Math.hypot(dxLeft, dyBottom);
            dirX = -dxLeft / distCard;
            dirY = dyBottom / distCard;
          } else if (dxRight > 0 && dyBottom > 0) {
            // Angolo Bottom-Right
            distCard = Math.hypot(dxRight, dyBottom);
            dirX = dxRight / distCard;
            dirY = dyBottom / distCard;
          }

          if (distCard < CARD_AURA_RADIUS && distCard > 0) {
            const stepNorm = 1 - (distCard / CARD_AURA_RADIUS);
            // Curva bilanciata che uniforma la luce su tutti i 4 lati
            const snugIntensity = Math.pow(stepNorm, 0.75) * cardWeight;
            const snugForce = Math.pow(stepNorm, 1.8) * CARD_MAX_FORCE * cardWeight;

            targetX += dirX * snugForce;
            targetY += dirY * snugForce;
            intensity += snugIntensity;
          }
        }

        // Fisica elastica
        const ax = (targetX - p.x) * SPRING;
        const ay = (targetY - p.y) * SPRING;

        p.vx = (p.vx + ax) * DAMPING;
        p.vy = (p.vy + ay) * DAMPING;

        p.x += p.vx;
        p.y += p.vy;

        // Raggio e colore
        const radius = 1.15 + intensity * 0.95;
        const r = Math.round(baseR + (activeR - baseR) * Math.min(intensity, 1));
        const g = Math.round(baseG + (activeG - baseG) * Math.min(intensity, 1));
        const b = Math.round(baseB + (activeB - baseB) * Math.min(intensity, 1));
        const alpha = baseAlpha + Math.min(intensity, 1) * 0.55;

        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    }

    rafId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("mouseleave", handlePointerLeave);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [resolvedTheme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 block h-full w-full"
    />
  );
}
