"use client";

import { useEffect, useRef, useState } from "react";
import { Timer } from "lucide-react";

interface CbtArenaTimerProps {
  durationSeconds: number;
  active: boolean;
  onExpire: () => void;
}

/**
 * Isolated leaf timer component (Zero-Trust Pillar 3.3):
 * Tick state lives strictly inside this leaf so 1s updates never re-render the question tree.
 */
export function CbtArenaTimer({
  durationSeconds,
  active,
  onExpire,
}: CbtArenaTimerProps) {
  const [timeLeft, setTimeLeft] = useState(durationSeconds);
  const onExpireRef = useRef(onExpire);
  const expiredRef = useRef(false);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (!active) return;
    expiredRef.current = false;
    const startedAt = Date.now();
    const id = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      const remaining = Math.max(0, durationSeconds - elapsed);
      setTimeLeft(remaining);
      if (remaining <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        clearInterval(id);
        onExpireRef.current();
      }
    }, 250);

    return () => clearInterval(id);
  }, [active, durationSeconds]);

  const pct = Math.max(0, Math.min(100, (timeLeft / Math.max(1, durationSeconds)) * 100));
  const urgent = timeLeft <= 10;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-end">
        <span
          aria-live="off"
          className={`font-display inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold tabular-nums transition-colors ${
            urgent
              ? "bg-[#F43F5E] text-white"
              : "bg-[#171714] text-[#F5C518]"
          }`}
        >
          <Timer className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{timeLeft}s</span>
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-black/10">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            urgent ? "bg-[#F43F5E]" : "bg-[#F5C518]"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
