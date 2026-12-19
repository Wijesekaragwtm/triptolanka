"use client";

import React, { useEffect, useRef } from "react";

export interface DotGridProps {
  className?: string;
  fpsCap?: number;
}

export function DotGrid({ className = "", fpsCap = 30 }: DotGridProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    // 1. Strict guard: No mobile execution (< 1024px) & respect reduced motion
    if (typeof window === "undefined") return;
    if (window.innerWidth < 1024) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let isVisible = true;
    let isIntersecting = true;
    let animationFrameId: number | null = null;
    let lastFrameTime = 0;
    const frameInterval = 1000 / fpsCap;

    let width = (canvas.width = canvas.parentElement?.clientWidth || 800);
    let height = (canvas.height = canvas.parentElement?.clientHeight || 400);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.parentElement?.clientWidth || 800;
      height = canvas.height = canvas.parentElement?.clientHeight || 400;
    };
    window.addEventListener("resize", handleResize);

    const spacing = 28;
    const mouse = { x: -1000, y: -1000, radius: 100 };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      startLoopIfNeeded();
    };

    const handleMouseLeave = () => {
      mouse.x = -1000;
      mouse.y = -1000;
    };

    window.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseleave", handleMouseLeave);

    // 2. Off-screen pause: IntersectionObserver
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        isIntersecting = entry?.isIntersecting ?? true;
        if (isIntersecting && isVisible) {
          startLoopIfNeeded();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(canvas);

    // 3. Tab visibility pause: document.visibilitychange
    const handleVisibilityChange = () => {
      isVisible = !document.hidden;
      if (isVisible && isIntersecting) {
        startLoopIfNeeded();
      } else {
        stopLoop();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const render = (now: number) => {
      if (!isVisible || !isIntersecting) {
        animationFrameId = null;
        return;
      }

      // 4. Frame Rate Capping (default: 30 FPS)
      const elapsed = now - lastFrameTime;
      if (elapsed >= frameInterval) {
        lastFrameTime = now - (elapsed % frameInterval);

        ctx.clearRect(0, 0, width, height);

        const isDark =
          document.documentElement.classList.contains("dark") ||
          document.documentElement.classList.contains("theme-dark");
        const baseColor = isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(10, 10, 10, 0.08)";
        // Genesis Primary fill #5B5DE8 (Indigo)
        const activeColor = isDark ? "rgba(91, 93, 232, 0.65)" : "rgba(91, 93, 232, 0.50)";

        for (let x = spacing; x < width; x += spacing) {
          for (let y = spacing; y < height; y += spacing) {
            const dx = mouse.x - x;
            const dy = mouse.y - y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            ctx.beginPath();
            if (dist < mouse.radius) {
              const factor = 1 - dist / mouse.radius;
              ctx.arc(x - (dx / dist) * factor * 4, y - (dy / dist) * factor * 4, 1.8, 0, Math.PI * 2);
              ctx.fillStyle = activeColor;
            } else {
              ctx.arc(x, y, 1.2, 0, Math.PI * 2);
              ctx.fillStyle = baseColor;
            }
            ctx.fill();
          }
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    function startLoopIfNeeded() {
      if (!animationFrameId && isVisible && isIntersecting) {
        animationFrameId = requestAnimationFrame(render);
      }
    }

    function stopLoop() {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
    }

    startLoopIfNeeded();

    return () => {
      stopLoop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [fpsCap]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${className}`}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}
