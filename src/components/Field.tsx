import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export function Field({
  label,
  id,
  hint,
  className = "",
  ...props
}: ComponentProps<"input"> & { label: string; id: string; hint?: string }) {
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-xs font-medium text-muted">
        {label}
      </label>
      <input
        id={id}
        aria-describedby={hintId}
        className={cn(
          "min-h-11 rounded-md border border-line-strong bg-ink/60 px-3.5 text-sm text-fg transition-colors duration-200 placeholder:text-faint hover:border-white/25",
          className,
        )}
        {...props}
      />
      {hint ? (
        <p id={hintId} className="text-xs text-faint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
