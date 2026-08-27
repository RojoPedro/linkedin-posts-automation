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
const REPEL_RADIUS = 160; // Raggio del campo magnetico repulsivo
const MAX_REPEL_FORCE = 26; // Spostamento massimo della particella
const SPRING = 0.12; // Tensione molla di ritorno
const DAMPING = 0.78; // Smorzamento per evitare oscillazioni infinite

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
      const cols = Math.ceil(width / STEP) + 1;
      const rows = Math.ceil(height / STEP) + 1;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const px = c * STEP;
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
    let isMoving = true;

    const handlePointerMove = (e: PointerEvent) => {
      targetMouseX = e.clientX;
      targetMouseY = e.clientY;
      if (!isInside) {
        isInside = true;
        mouseX = targetMouseX;
        mouseY = targetMouseY;
      }
      isMoving = true;
    };

    const handlePointerLeave = () => {
      isInside = false;
      targetMouseX = -2000;
      targetMouseY = -2000;
      isMoving = true;
    };

    const handleResize = () => {
      initParticles();
      isMoving = true;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("mouseleave", handlePointerLeave);
    window.addEventListener("resize", handleResize);

    const isDark = resolvedTheme === "dark";

    function render() {
      if (!ctx || !canvas) return;

      // Morbido Lerp della posizione del campo magnetico
      if (isInside) {
        mouseX += (targetMouseX - mouseX) * 0.1;
        mouseY += (targetMouseY - mouseY) * 0.1;
      } else {
        mouseX += (targetMouseX - mouseX) * 0.05;
        mouseY += (targetMouseY - mouseY) * 0.05;
      }

      ctx.clearRect(0, 0, width, height);

      let totalMotion = 0;

      // Colori calibrati per non disturbare la lettura
      const baseAlpha = isDark ? 0.32 : 0.28;
      const baseR = isDark ? 148 : 100;
      const baseG = isDark ? 163 : 116;
      const baseB = isDark ? 184 : 139;

      const activeR = isDark ? 56 : 28;
      const activeG = isDark ? 189 : 121;
      const activeB = isDark ? 248 : 196;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        // Distanza dall'origine al cursore mouse
        const dx = p.originX - mouseX;
        const dy = p.originY - mouseY;
        const dist = Math.hypot(dx, dy);

        let targetX = p.originX;
        let targetY = p.originY;
        let intensity = 0;

        if (dist < REPEL_RADIUS && dist > 0.01) {
          // Effetto Magnetico Repulsivo ("Poli opposti" - allontana i nodi formando la cresta)
          const normDist = dist / REPEL_RADIUS;
          // Curva a campana per creare la "collinetta" / deformazione elastica
          const hillCurve = Math.sin(normDist * Math.PI);
          const force = hillCurve * MAX_REPEL_FORCE;

          targetX = p.originX + (dx / dist) * force;
          targetY = p.originY + (dy / dist) * force;
          intensity = hillCurve;
        }

        // Fisica elastica con molla smorzata
        const ax = (targetX - p.x) * SPRING;
        const ay = (targetY - p.y) * SPRING;

        p.vx = (p.vx + ax) * DAMPING;
        p.vy = (p.vy + ay) * DAMPING;

        p.x += p.vx;
        p.y += p.vy;

        totalMotion += Math.abs(p.vx) + Math.abs(p.vy);

        // Raggio e colore: i nodi sulla cresta della collinetta crescono leggermente
        const radius = 1.15 + intensity * 0.9;
        const r = Math.round(baseR + (activeR - baseR) * intensity);
        const g = Math.round(baseG + (activeG - baseG) * intensity);
        const b = Math.round(baseB + (activeB - baseB) * intensity);
        const alpha = baseAlpha + intensity * 0.45;

        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Se non c'è più movimento, possiamo continuare a ciclare in modo fluido
      rafId = requestAnimationFrame(render);
    }

    rafId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("mouseleave", handlePointerLeave);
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
