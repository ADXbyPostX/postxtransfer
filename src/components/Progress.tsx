import { cn } from "@/lib/cn";

type Tone = "accent" | "active" | "ok" | "warn" | "danger";

const FILL: Record<Tone, string> = {
  accent: "bg-accent",
  active: "bg-active",
  ok: "bg-ok",
  warn: "bg-warn",
  danger: "bg-danger",
};

export function Progress({
  value,
  tone = "active",
  animated = false,
  label = "Progress",
  className = "",
}: {
  /** 0–100 */
  value: number;
  tone?: Tone;
  /** Shimmer sweep while work is happening. */
  animated?: boolean;
  label?: string;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn(
        "h-1.5 w-full overflow-hidden rounded-full bg-white/5",
        className,
      )}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={cn(
          "relative h-full overflow-hidden rounded-full transition-[width] duration-300 ease-out",
          FILL[tone],
        )}
        style={{ width: `${pct}%` }}
      >
        {animated ? (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 w-1/3 animate-shimmer bg-gradient-to-r from-transparent via-white/40 to-transparent"
          />
        ) : null}
      </div>
    </div>
  );
}
