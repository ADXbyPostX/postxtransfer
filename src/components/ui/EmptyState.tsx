import { cn } from "@/lib/cn";

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  className = "",
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  body?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid place-items-center rounded-xl border border-dashed border-line-strong bg-surface/50 px-6 py-14 text-center",
        className,
      )}
    >
      <span className="grid size-11 place-items-center rounded-lg border border-line bg-raised">
        <Icon aria-hidden className="size-5 text-faint" />
      </span>
      <p className="mt-4 text-sm font-medium text-fg">{title}</p>
      {body ? (
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted">
          {body}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
