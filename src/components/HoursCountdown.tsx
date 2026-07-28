"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { cn } from "@/lib/cn";

function phrase(ms: number): string {
  if (ms <= 0) return "Expired";
  const minutes = Math.floor(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `${days}d ${hours % 24}h`;
  }
  if (hours >= 1) return `${hours}h ${minutes % 60}m`;
  return `${Math.max(1, minutes)}m`;
}

/**
 * Share links live in hours, so the countdown ticks per minute. The first
 * render uses the server's value to avoid a hydration mismatch.
 */
export function HoursCountdown({
  expiresAt,
  now,
  className = "",
}: {
  expiresAt: number;
  now: number;
  className?: string;
}) {
  const [remaining, setRemaining] = useState(expiresAt - now);

  useEffect(() => {
    const tick = () => setRemaining(expiresAt - Date.now());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [expiresAt]);

  const urgent = remaining < 3 * 60 * 60 * 1000;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums",
        urgent
          ? "border-warn/25 bg-warn/10 text-warn"
          : "border-line-strong bg-raised text-muted",
        className,
      )}
    >
      <Clock aria-hidden="true" className="size-3.5" />
      {remaining > 0 ? `Expires in ${phrase(remaining)}` : "Expired"}
    </span>
  );
}
