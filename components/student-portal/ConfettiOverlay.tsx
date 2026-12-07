"use client";

import { useEffect, useRef } from "react";
import { Zap } from "lucide-react";
import { useStudentPortal } from "./StudentPortalProvider";

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  shape: "rect" | "circle";
  color: string;
  rot: number;
  vRot: number;
  life: number;
}

const CONFETTI_PALETTE = [
  "#F5C518",
  "#86EFAC",
  "#C4B5FD",
  "#BAE6FD",
  "#F9A8D4",
  "#171714",
] as const;

export function ConfettiOverlay() {
  const { confettiTrigger, floatingXpQueue } = useStudentPortal();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<ConfettiParticle[]>([]);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    if (confettiTrigger.seq === 0) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const cx = canvas.width / 2;
    const cy = canvas.height * 0.36;
    const count = Math.min(confettiTrigger.count, 80);

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 6.5;
      particlesRef.current.push({
        x: cx + (Math.random() - 0.5) * 35,
        y: cy + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.2,
        size: 5 + Math.random() * 5,
        shape: i % 2 === 0 ? "rect" : "circle",
        color: CONFETTI_PALETTE[i % CONFETTI_PALETTE.length],
        rot: Math.random() * 360,
        vRot: (Math.random() - 0.5) * 14,
        life: 1,
      });
    }

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const alive: ConfettiParticle[] = [];
      for (let i = 0; i < particlesRef.current.length; i++) {
        const p = particlesRef.current[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.21;
        p.rot += p.vRot;
        p.life -= 0.018;
        if (p.life <= 0) continue;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.color;
        if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        }
        ctx.restore();
        alive.push(p);
      }
      particlesRef.current = alive;
      if (alive.length > 0) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(tick);
    }
  }, [confettiTrigger]);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[75] h-full w-full"
      />
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-0 z-[80] overflow-hidden"
      >
        {floatingXpQueue.map((item) => (
          <div
            key={item.id}
            className="portal-xp-popup font-display flex items-center gap-1 rounded-full border-[1.5px] border-[#171714] bg-[#F5C518] px-4 py-1.5 text-base font-bold text-[#171714] shadow-lg"
          >
            <Zap className="h-4 w-4 fill-[#171714]" aria-hidden="true" />
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </>
  );
}
