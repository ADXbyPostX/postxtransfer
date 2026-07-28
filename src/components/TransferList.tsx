"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronRight, Clock, Film, Search, SearchX } from "lucide-react";
import { cn } from "@/lib/cn";
import { daysUntil, formatBytes, formatDate } from "@/lib/format";
import type { Transfer, TransferStatus } from "@/lib/types";
import { Progress } from "./Progress";
import { StatusPill } from "./StatusPill";

type FilterKey = "all" | "active" | "ready" | "complete" | "issues";

const FILTERS: { key: FilterKey; label: string; match: TransferStatus[] }[] = [
  { key: "all", label: "All", match: [] },
  { key: "active", label: "Active", match: ["downloading", "verifying"] },
  { key: "ready", label: "Ready", match: ["queued"] },
  { key: "complete", label: "Complete", match: ["completed"] },
  { key: "issues", label: "Issues", match: ["error", "canceled"] },
];

/** "…_51_2K_2026…" → "2K" — best-effort read of the DCN resolution token. */
function resolutionOf(name: string): string | null {
  return name.split("_").find((t) => /^[24]K$/.test(t)) ?? null;
}

const PROGRESS_TONE: Partial<
  Record<TransferStatus, "active" | "warn" | "danger">
> = {
  downloading: "active",
  verifying: "warn",
  error: "danger",
};

export function TransferList({
  transfers,
  now,
}: {
  transfers: Transfer[];
  now: number;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = FILTERS.find((f) => f.key === filter)?.match ?? [];
    return transfers.filter((t) => {
      if (match.length > 0 && !match.includes(t.status)) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [transfers, query, filter]);

  const countFor = (f: (typeof FILTERS)[number]) =>
    f.match.length === 0
      ? transfers.length
      : transfers.filter((t) => f.match.includes(t.status)).length;

  return (
    <div>
      {/* Toolbar */}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Filter deliveries by status"
        >
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(f.key)}
                className={cn(
                  "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors duration-200",
                  active
                    ? "border-fg/20 bg-fg text-ink"
                    : "border-line-strong bg-surface text-muted hover:border-white/25 hover:text-fg",
                )}
              >
                {f.label}
                <span
                  className={cn(
                    "tabular-nums",
                    active ? "text-ink/60" : "text-faint",
                  )}
                >
                  {countFor(f)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative sm:w-64">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search deliveries"
            aria-label="Search deliveries"
            className="min-h-10 w-full rounded-md border border-line-strong bg-surface pl-9 pr-3 text-sm text-fg transition-colors duration-200 placeholder:text-faint hover:border-white/25"
          />
        </div>
      </div>

      {/* Cards */}
      {visible.length === 0 ? (
        <div className="mt-10 grid place-items-center rounded-xl border border-line bg-surface px-6 py-16 text-center">
          <SearchX aria-hidden="true" className="size-8 text-faint" />
          <p className="mt-4 text-sm font-medium text-fg">
            No deliveries match
          </p>
          <p className="mt-1 text-xs text-muted">
            Try a different search or clear the filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setFilter("all");
            }}
            className="mt-5 inline-flex min-h-10 cursor-pointer items-center rounded-md px-4 text-xs font-medium text-muted transition-colors duration-200 hover:bg-raised hover:text-fg"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <ul className="mt-6 grid gap-3">
          {visible.map((t, i) => {
            const days = daysUntil(t.expiresAt, now);
            const expired = days <= 0;
            const expiring = !expired && days <= 5;
            const res = resolutionOf(t.items[0].name);
            const tone = PROGRESS_TONE[t.status];

            return (
              <li
                key={t.id}
                className="animate-fade-up"
                style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }}
              >
                <Link
                  href={`/portal/${t.id}`}
                  className="group block cursor-pointer rounded-xl border border-line bg-surface shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift"
                >
                  <div className="flex items-center gap-4 p-4 sm:p-5">
                    <span className="hidden size-11 shrink-0 place-items-center rounded-lg border border-line bg-raised sm:grid">
                      <Film aria-hidden="true" className="size-5 text-muted" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-[15px] font-medium text-fg">
                          {t.title}
                        </p>
                        <span className="rounded border border-line px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-faint">
                          {t.items[0].type}
                          {res ? ` · ${res}` : ""}
                        </span>
                      </div>
                      <p className="mt-1 truncate font-mono text-xs text-faint">
                        {t.items[0].name}
                      </p>
                      <p className="mt-2 text-xs tabular-nums text-muted">
                        {formatBytes(t.totals.bytes)}
                        <span className="text-faint"> · </span>
                        {t.totals.count} files
                        <span className="text-faint"> · </span>
                        {formatDate(t.createdAt)}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <StatusPill status={t.status} />
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 text-xs tabular-nums",
                          expired
                            ? "text-danger"
                            : expiring
                              ? "text-warn"
                              : "text-faint",
                        )}
                      >
                        <Clock aria-hidden="true" className="size-3" />
                        {expired ? "Expired" : `${days}d left`}
                      </span>
                    </div>

                    <ChevronRight
                      aria-hidden="true"
                      className="size-4 shrink-0 text-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-fg"
                    />
                  </div>

                  {tone && typeof t.progress === "number" ? (
                    <div className="flex items-center gap-3 border-t border-line px-4 py-3 sm:px-5">
                      <Progress
                        value={t.progress}
                        tone={tone}
                        animated={t.status !== "error"}
                        label={`${t.title} progress`}
                      />
                      <span className="shrink-0 text-xs tabular-nums text-muted">
                        {t.progress}%
                      </span>
                    </div>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
