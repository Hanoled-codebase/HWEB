"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Timer } from "lucide-react";

export function CbtArenaTimer({ deadline, onExpire }: { deadline: number; onExpire: () => void }) {
  const [timeLeft, setTimeLeft] = useState(() => Math.max(0, Math.ceil((deadline - performance.now()) / 1000)));
  const expire = useEffectEvent(onExpire);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    function tick() {
      const remaining = Math.max(0, deadline - performance.now());
      setTimeLeft(Math.ceil(remaining / 1000));
      if (remaining === 0) expire();
      else timeout = setTimeout(tick, remaining % 1000 || 1000);
    }
    timeout = setTimeout(tick, 0);
    return () => clearTimeout(timeout);
  }, [deadline]);

  return (
    <p className="flex items-center gap-1.5 text-sm font-bold tabular-nums text-[#171714]" role="timer">
      <Timer className="size-4" aria-hidden="true" />
      {timeLeft}s remaining
    </p>
  );
}
