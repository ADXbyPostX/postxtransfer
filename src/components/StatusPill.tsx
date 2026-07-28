import { cn } from "@/lib/cn";
import type { TransferStatus } from "@/lib/types";

const LABEL: Record<TransferStatus, string> = {
  queued: "Ready",
  downloading: "Downloading",
  verifying: "Verifying",
  completed: "Complete",
  error: "Failed",
  canceled: "Canceled",
};

// Colour is never the only signal — the label carries the meaning.
const TONE: Record<TransferStatus, { pill: string; dot: string }> = {
  queued: {
    pill: "border-line-strong bg-raised text-muted",
    dot: "bg-muted",
  },
  downloading: {
    pill: "border-active/25 bg-active/10 text-active",
    dot: "bg-active animate-pulse-dot",
  },
  verifying: {
    pill: "border-warn/25 bg-warn/10 text-warn",
    dot: "bg-warn animate-pulse-dot",
  },
  completed: {
    pill: "border-ok/25 bg-ok/10 text-ok",
    dot: "bg-ok",
  },
  error: {
    pill: "border-danger/25 bg-danger/10 text-danger",
    dot: "bg-danger",
  },
  canceled: {
    pill: "border-line bg-surface text-faint",
    dot: "bg-faint",
  },
};

export function StatusPill({
  status,
  className = "",
}: {
  status: TransferStatus;
  className?: string;
}) {
  const tone = TONE[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        tone.pill,
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("block size-1.5 shrink-0 rounded-full", tone.dot)}
      />
      {LABEL[status]}
    </span>
  );
}
