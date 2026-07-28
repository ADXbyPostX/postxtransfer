"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Link2, Plus, TriangleAlert } from "lucide-react";
import { Button } from "@/components/Button";
import { Dialog } from "@/components/ui/Dialog";
import { CopyField } from "@/components/ui/CopyField";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { ShareLinkView } from "@/lib/data/links";

const HOUR_PRESETS = [6, 24, 48, 72];

/** Hours-scale remaining time, phrased the way a countdown reads. */
function remaining(expiresAt: number, now: number): string {
  const ms = expiresAt - now;
  if (ms <= 0) return "Expired";
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `${days}d ${hours % 24}h left`;
  }
  if (hours >= 1) return `${hours}h left`;
  return `${Math.max(1, Math.round(ms / 60_000))}m left`;
}

export function ShareLinkPanel({
  deliveryId,
  links,
  now,
}: {
  deliveryId: string;
  links: ShareLinkView[];
  now: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [hours, setHours] = useState(24);
  const [minted, setMinted] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    if (busy) return;
    setBusy("new");
    setError(null);
    try {
      const res = await fetch("/api/admin/share-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deliveryId, hours }),
      });
      const data = (await res.json().catch(() => null)) as {
        url?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.url) {
        throw new Error(data?.error ?? "Could not create a link.");
      }
      setMinted(data.url);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  }

  async function revoke(tokenHash: string) {
    if (busy) return;
    setBusy(tokenHash);
    setError(null);
    try {
      const res = await fetch(`/api/admin/share-links/${tokenHash}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(data?.error ?? "Could not revoke that link.");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-medium text-fg">Share links</h2>
        <Button variant="secondary" onClick={() => setOpen(true)}>
          <Plus aria-hidden="true" className="size-4" />
          New link
        </Button>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-md border border-danger/25 bg-danger/10 px-3 py-2.5 text-xs text-danger"
        >
          <TriangleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0" />
          {error}
        </p>
      ) : null}

      {links.length === 0 ? (
        <EmptyState
          className="mt-4"
          icon={Link2}
          title="No share links"
          body="Create one to let a temporary recipient download without an account."
        />
      ) : (
        <ul className="mt-4 grid gap-2">
          {links.map((link) => {
            const live = link.status === "active" && link.expiresAt > now;
            return (
              <li
                key={link.tokenHash}
                className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 shadow-card"
              >
                <span
                  className={cn(
                    "shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                    live
                      ? "border-active/25 bg-active/10 text-active"
                      : "border-line-strong bg-raised text-faint",
                  )}
                >
                  {link.status === "revoked"
                    ? "Revoked"
                    : live
                      ? remaining(link.expiresAt, now)
                      : "Expired"}
                </span>

                {/* Only the fingerprint survives — the URL was shown once. */}
                <code className="font-mono text-xs text-faint">
                  …{link.tokenHash.slice(-8)}
                </code>

                <span className="text-xs text-muted">
                  Created {formatDateTime(link.createdAt)}
                </span>
                <span className="text-xs tabular-nums text-faint">
                  {link.downloadCount}{" "}
                  {link.downloadCount === 1 ? "download" : "downloads"}
                </span>

                {live ? (
                  <button
                    type="button"
                    onClick={() => revoke(link.tokenHash)}
                    disabled={busy !== null}
                    className="ml-auto inline-flex min-h-9 cursor-pointer items-center rounded-md px-2.5 text-xs text-muted transition-colors duration-200 hover:bg-raised hover:text-danger disabled:opacity-50"
                  >
                    {busy === link.tokenHash ? "Revoking…" : "Revoke"}
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <Dialog
        open={open}
        onClose={() => {
          setOpen(false);
          setTimeout(() => setMinted(null), 150);
        }}
        title={minted ? "Share link" : "New share link"}
        description={
          minted
            ? "Send this to the recipient. It is shown only once."
            : "Anyone with this link can download, until it expires."
        }
      >
        {minted ? (
          <div className="grid gap-4">
            <CopyField value={minted} label="Share link" />
            <Button
              onClick={() => {
                setOpen(false);
                setTimeout(() => setMinted(null), 150);
              }}
              className="w-full"
            >
              Done
            </Button>
          </div>
        ) : (
          <div className="grid gap-4">
            <div className="grid gap-2">
              <span className="text-xs font-medium text-muted">Expires in</span>
              <div className="flex flex-wrap items-center gap-2">
                {HOUR_PRESETS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHours(h)}
                    aria-pressed={hours === h}
                    className={cn(
                      "min-h-11 cursor-pointer rounded-md border px-3.5 text-xs transition-colors duration-200",
                      hours === h
                        ? "border-accent/40 bg-accent/10 text-fg"
                        : "border-line text-muted hover:bg-raised hover:text-fg",
                    )}
                  >
                    {h} hours
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={168}
                  value={hours}
                  aria-label="Custom hours"
                  onChange={(e) =>
                    setHours(
                      Math.min(168, Math.max(1, Number(e.target.value) || 1)),
                    )
                  }
                  className="min-h-11 w-20 rounded-md border border-line-strong bg-ink/60 px-3 text-sm tabular-nums text-fg"
                />
              </div>
            </div>
            <Button onClick={create} disabled={busy !== null} className="w-full">
              {busy === "new" ? "Creating…" : "Create link"}
            </Button>
          </div>
        )}
      </Dialog>
    </section>
  );
}
