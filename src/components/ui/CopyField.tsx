"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/cn";

/** For values shown exactly once — activation keys and share URLs. */
export function CopyField({
  value,
  label,
  className = "",
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Clipboard is blocked outside secure contexts; selecting the text still
      // works, so fall back to that rather than pretending it succeeded.
      setCopied(false);
    }
  }

  return (
    <div className={className}>
      {label ? (
        <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.15em] text-faint">
          {label}
        </p>
      ) : null}
      <div className="flex items-stretch gap-2">
        <code className="min-w-0 flex-1 select-all overflow-x-auto rounded-md border border-line-strong bg-ink/60 px-3 py-2.5 font-mono text-xs leading-6 text-fg">
          {value}
        </code>
        <button
          type="button"
          onClick={copy}
          className={cn(
            "inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors duration-200",
            copied
              ? "border-ok/30 bg-ok/10 text-ok"
              : "border-line-strong text-muted hover:bg-raised hover:text-fg",
          )}
        >
          {copied ? (
            <Check aria-hidden="true" className="size-3.5" />
          ) : (
            <Copy aria-hidden="true" className="size-3.5" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
