"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Plus, TriangleAlert } from "lucide-react";
import { Button } from "@/components/Button";
import { Dialog } from "@/components/ui/Dialog";
import { CopyField } from "@/components/ui/CopyField";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { ActivationKeyView, KeyStatus } from "@/lib/data/keys";

const TONE: Record<KeyStatus, string> = {
  pending: "border-active/25 bg-active/10 text-active",
  used: "border-ok/25 bg-ok/10 text-ok",
  expired: "border-line-strong bg-raised text-faint",
  revoked: "border-line-strong bg-raised text-faint",
};

const LABEL: Record<KeyStatus, string> = {
  pending: "Unused",
  used: "Redeemed",
  expired: "Expired",
  revoked: "Revoked",
};

export function KeyList({
  clientId,
  keys,
}: {
  clientId: string;
  keys: ActivationKeyView[];
}) {
  const router = useRouter();
  const [issued, setIssued] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    if (busy) return;
    setBusy("new");
    setError(null);
    try {
      const res = await fetch("/api/admin/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, expiresInDays: 7 }),
      });
      const data = (await res.json().catch(() => null)) as {
        key?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.key) {
        throw new Error(data?.error ?? "Could not issue a key.");
      }
      setIssued(data.key);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  }

  async function revoke(hash: string) {
    if (busy) return;
    setBusy(hash);
    setError(null);
    try {
      const res = await fetch(`/api/admin/keys/${hash}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(data?.error ?? "Could not revoke that key.");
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
        <h2 className="font-display text-lg font-medium text-fg">
          Activation keys
        </h2>
        <Button variant="secondary" onClick={generate} disabled={busy !== null}>
          <Plus aria-hidden="true" className="size-4" />
          {busy === "new" ? "Issuing…" : "Issue key"}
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

      {keys.length === 0 ? (
        <EmptyState
          className="mt-4"
          icon={KeyRound}
          title="No keys issued"
          body="Issue a key and send it to the client so they can create their login."
        />
      ) : (
        <ul className="mt-4 grid gap-2">
          {keys.map((k) => (
            <li
              key={k.hash}
              className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 shadow-card"
            >
              <span
                className={cn(
                  "shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                  TONE[k.status],
                )}
              >
                {LABEL[k.status]}
              </span>

              {/* The key itself is unrecoverable — only its fingerprint. */}
              <code className="font-mono text-xs text-faint">
                …{k.hash.slice(-8)}
              </code>

              <span className="text-xs text-muted">
                {k.status === "used" && k.usedAt
                  ? `Redeemed ${formatDate(k.usedAt)}`
                  : `Issued ${formatDate(k.createdAt)} · expires ${formatDate(k.expiresAt)}`}
              </span>

              {k.lockedToEmail ? (
                <span className="font-mono text-[11px] text-faint">
                  {k.lockedToEmail}
                </span>
              ) : null}

              {k.status === "pending" ? (
                <button
                  type="button"
                  onClick={() => revoke(k.hash)}
                  disabled={busy !== null}
                  className="ml-auto inline-flex min-h-9 cursor-pointer items-center rounded-md px-2.5 text-xs text-muted transition-colors duration-200 hover:bg-raised hover:text-danger disabled:opacity-50"
                >
                  {busy === k.hash ? "Revoking…" : "Revoke"}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={issued !== null}
        onClose={() => setIssued(null)}
        title="Activation key"
        description="Send this to the client. It expires in 7 days and is shown only once."
      >
        <div className="grid gap-4">
          <CopyField value={issued ?? ""} label="Activation key" />
          <Button onClick={() => setIssued(null)} className="w-full">
            Done
          </Button>
        </div>
      </Dialog>
    </section>
  );
}
