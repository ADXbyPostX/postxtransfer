"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Cloud,
  Film,
  Link2,
  Send,
  Share2,
  TriangleAlert,
  Trash2,
  Wifi,
} from "lucide-react";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { Dialog } from "@/components/ui/Dialog";
import { CopyField } from "@/components/ui/CopyField";
import { S3Browser } from "@/components/admin/S3Browser";
import { UploadDropzone } from "@/components/admin/UploadDropzone";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/cn";
import { itemBytes, totals, type ComposeItem } from "@/lib/compose";

type ClientOption = { id: string; name: string };

const STEPS = ["Recipient", "Content", "Options", "Review"] as const;
const DAY_PRESETS = [7, 14, 30];
const HOUR_PRESETS = [6, 24, 48, 72];

export function ComposeWizard({
  clients,
  initialClientId,
}: {
  clients: ClientOption[];
  initialClientId?: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);

  const [clientIds, setClientIds] = useState<string[]>(
    initialClientId ? [initialClientId] : [],
  );
  const [tempLink, setTempLink] = useState(false);
  const [linkHours, setLinkHours] = useState(24);

  const [tab, setTab] = useState<"bucket" | "upload">("bucket");
  const [items, setItems] = useState<ComposeItem[]>([]);

  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [expiresInDays, setExpiresInDays] = useState(14);

  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ id: string; url?: string } | null>(null);

  const selectedPrefixes = useMemo(
    () => new Set(items.map((i) => (i.origin === "bucket" ? i.keyPrefix : i.id))),
    [items],
  );
  const sum = totals(items);

  function addItem(item: ComposeItem) {
    setItems((prev) =>
      prev.some((i) => i.id === item.id) ? prev : [...prev, item],
    );
    // The first package usually names the delivery; the admin can still edit it.
    setTitle((prev) => prev || item.name);
  }

  const canLeaveStep = [
    clientIds.length > 0 || tempLink,
    items.length > 0,
    title.trim().length > 0,
    true,
  ];

  async function send() {
    if (sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/deliveries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          note: note.trim() || undefined,
          items: items.map((i) => ({
            type: i.type,
            name: i.name,
            keyPrefix: i.keyPrefix,
            assets: i.assets,
          })),
          clientIds,
          expiresInDays,
          tempLink: tempLink ? { hours: linkHours } : undefined,
          transport: "s3",
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        deliveryId?: string;
        shareUrl?: string;
        error?: string;
      } | null;

      if (!res.ok || !data?.deliveryId) {
        throw new Error(data?.error ?? "Could not send that delivery.");
      }

      if (data.shareUrl) {
        setSent({ id: data.deliveryId, url: data.shareUrl });
      } else {
        router.push(`/admin/transfers/${data.deliveryId}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setSending(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[13rem_1fr]">
      <ol className="flex gap-2 lg:sticky lg:top-24 lg:h-fit lg:flex-col lg:gap-1">
        {STEPS.map((label, i) => {
          const done = i < step;
          const active = i === step;
          return (
            <li key={label} className="flex-1 lg:flex-none">
              <button
                type="button"
                onClick={() => i <= step && setStep(i)}
                disabled={i > step}
                className={cn(
                  "flex w-full min-h-11 cursor-pointer items-center gap-2.5 rounded-md px-3 text-xs transition-colors duration-200 disabled:cursor-default",
                  active
                    ? "bg-raised text-fg"
                    : done
                      ? "text-muted hover:bg-raised/60 hover:text-fg"
                      : "text-faint",
                )}
              >
                <span
                  className={cn(
                    "grid size-5 shrink-0 place-items-center rounded-full border text-[10px] tabular-nums",
                    active
                      ? "border-accent bg-accent text-white"
                      : done
                        ? "border-ok/40 bg-ok/10 text-ok"
                        : "border-line-strong text-faint",
                  )}
                >
                  {done ? <Check aria-hidden="true" className="size-3" /> : i + 1}
                </span>
                <span className="truncate">{label}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="min-w-0">
        {step === 0 && (
          <section className="animate-fade-up">
            <h2 className="font-display text-lg font-medium">Who is this for?</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Registered clients see it in their portal. A temporary link works
              without an account and expires in hours.
            </p>

            <div className="mt-5 grid gap-3">
              <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
                <p className="flex items-center gap-2 text-sm font-medium text-fg">
                  <Building2 aria-hidden="true" className="size-4 text-muted" />
                  Registered clients
                </p>
                {clients.length === 0 ? (
                  <p className="mt-3 text-xs text-faint">
                    No clients yet — add one first, or use a temporary link.
                  </p>
                ) : (
                  <ul className="mt-3 grid gap-1.5">
                    {clients.map((c) => {
                      const checked = clientIds.includes(c.id);
                      return (
                        <li key={c.id}>
                          <label
                            className={cn(
                              "flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 text-sm transition-colors duration-200",
                              checked
                                ? "border-accent/40 bg-accent/5 text-fg"
                                : "border-line text-muted hover:bg-raised/60",
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setClientIds((prev) =>
                                  checked
                                    ? prev.filter((id) => id !== c.id)
                                    : [...prev, c.id],
                                )
                              }
                              className="size-4 accent-accent"
                            />
                            {c.name}
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <label
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border bg-surface p-4 shadow-card transition-colors duration-200",
                  tempLink ? "border-accent/40 bg-accent/5" : "border-line",
                )}
              >
                <input
                  type="checkbox"
                  checked={tempLink}
                  onChange={() => setTempLink((v) => !v)}
                  className="mt-0.5 size-4 accent-accent"
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-2 text-sm font-medium text-fg">
                    <Link2 aria-hidden="true" className="size-4 text-muted" />
                    Also create a temporary link
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">
                    For a one-off recipient. No account needed — the link itself
                    is the credential, and it dies on schedule.
                  </span>
                </span>
              </label>
            </div>
          </section>
        )}

        {step === 1 && (
          <section className="animate-fade-up">
            <h2 className="font-display text-lg font-medium">
              What are you sending?
            </h2>

            <div className="mt-4 flex gap-1 border-b border-line">
              {(
                [
                  ["bucket", "Bucket library"],
                  ["upload", "Upload from this machine"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  aria-pressed={tab === key}
                  className={cn(
                    "-mb-px min-h-11 cursor-pointer border-b-2 px-3 text-xs transition-colors duration-200",
                    tab === key
                      ? "border-accent text-fg"
                      : "border-transparent text-muted hover:text-fg",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-4">
              {tab === "bucket" ? (
                <S3Browser onAdd={addItem} selectedPrefixes={selectedPrefixes} />
              ) : (
                <UploadDropzone onAdd={addItem} />
              )}
            </div>

            <div className="mt-5">
              <h3 className="text-xs font-medium text-muted">
                Selected · {sum.files} files · {formatBytes(sum.bytes)}
              </h3>
              {items.length === 0 ? (
                <p className="mt-2 rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-xs text-faint">
                  Nothing selected yet.
                </p>
              ) : (
                <ul className="mt-2 grid gap-2">
                  {items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3"
                    >
                      <Film
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted"
                      />
                      <span className="min-w-0 flex-1 truncate font-mono text-xs text-fg">
                        {item.name}
                      </span>
                      <span className="shrink-0 rounded border border-line px-1.5 py-0.5 font-mono text-[10px] uppercase text-faint">
                        {item.type}
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-faint">
                        {item.assets.length} · {formatBytes(itemBytes(item))}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${item.name}`}
                        onClick={() =>
                          setItems((prev) => prev.filter((i) => i.id !== item.id))
                        }
                        className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-faint transition-colors duration-200 hover:bg-raised hover:text-danger"
                      >
                        <Trash2 aria-hidden="true" className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="grid animate-fade-up gap-5">
            <h2 className="font-display text-lg font-medium">Delivery details</h2>

            <Field
              id="title"
              label="Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Kantara Chapter 1 — OV"
            />

            <div className="grid gap-2">
              <label htmlFor="note" className="text-xs font-medium text-muted">
                Note for the recipient
              </label>
              <textarea
                id="note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder="Ingest before Friday. KDM follows separately."
                className="rounded-md border border-line-strong bg-ink/60 px-3.5 py-2.5 text-sm text-fg transition-colors duration-200 placeholder:text-faint hover:border-white/25"
              />
            </div>

            {clientIds.length > 0 ? (
              <PresetPicker
                label="Available to clients for"
                unit="days"
                presets={DAY_PRESETS}
                value={expiresInDays}
                onChange={setExpiresInDays}
                max={365}
              />
            ) : null}

            {tempLink ? (
              <PresetPicker
                label="Temporary link expires in"
                unit="hours"
                presets={HOUR_PRESETS}
                value={linkHours}
                onChange={setLinkHours}
                max={168}
              />
            ) : null}

            <fieldset className="grid gap-2">
              <legend className="mb-1 text-xs font-medium text-muted">
                Transport
              </legend>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-accent/40 bg-accent/5 px-3.5 py-3">
                <input
                  type="radio"
                  name="transport"
                  defaultChecked
                  className="mt-0.5 size-4 accent-accent"
                />
                <span>
                  <span className="flex items-center gap-2 text-sm font-medium text-fg">
                    <Cloud aria-hidden="true" className="size-4 text-muted" />
                    PostX Cloud (store &amp; forward)
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">
                    Resumable, and the recipient can download whenever they like.
                  </span>
                </span>
              </label>
              <label className="flex cursor-not-allowed items-start gap-3 rounded-lg border border-line px-3.5 py-3 opacity-60">
                <input
                  type="radio"
                  name="transport"
                  disabled
                  className="mt-0.5 size-4"
                />
                <span>
                  <span className="flex items-center gap-2 text-sm font-medium text-muted">
                    <Wifi aria-hidden="true" className="size-4" />
                    Direct send (peer to peer)
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-faint">
                    For KDMs and trailers, with both sides online. Coming soon.
                  </span>
                </span>
              </label>
            </fieldset>
          </section>
        )}

        {step === 3 && (
          <section className="animate-fade-up">
            <h2 className="font-display text-lg font-medium">Review and send</h2>

            <dl className="mt-5 grid gap-3 sm:grid-cols-2">
              <Summary
                label="Recipients"
                value={
                  [
                    ...clientIds.map(
                      (id) => clients.find((c) => c.id === id)?.name ?? id,
                    ),
                    ...(tempLink ? [`Temporary link (${linkHours}h)`] : []),
                  ].join(", ") || "—"
                }
              />
              <Summary label="Title" value={title || "—"} />
              <Summary
                label="Content"
                value={`${items.length} packages · ${sum.files} files`}
              />
              <Summary label="Size" value={formatBytes(sum.bytes)} />
            </dl>

            {note ? (
              <p className="mt-4 rounded-lg border border-line border-l-2 border-l-accent bg-surface px-4 py-3 text-sm leading-relaxed text-muted">
                {note}
              </p>
            ) : null}

            {error ? (
              <p
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-md border border-danger/25 bg-danger/10 px-3 py-2.5 text-xs text-danger"
              >
                <TriangleAlert
                  aria-hidden="true"
                  className="mt-px size-3.5 shrink-0"
                />
                {error}
              </p>
            ) : null}

            <Button
              size="lg"
              onClick={send}
              disabled={sending}
              className="mt-6 w-full sm:w-auto"
            >
              <Send aria-hidden="true" className="size-4" />
              {sending ? "Sending…" : "Send delivery"}
            </Button>
          </section>
        )}

        {step < 3 ? (
          <div className="mt-8 flex items-center justify-between border-t border-line pt-5">
            <Button
              variant="ghost"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              Back
            </Button>
            <Button
              onClick={() => setStep((s) => s + 1)}
              disabled={!canLeaveStep[step]}
            >
              Continue
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        ) : (
          <div className="mt-8 border-t border-line pt-5">
            <Button variant="ghost" onClick={() => setStep(2)} disabled={sending}>
              <ArrowLeft aria-hidden="true" className="size-4" />
              Back
            </Button>
          </div>
        )}
      </div>

      <Dialog
        open={sent !== null}
        onClose={() => router.push(`/admin/transfers/${sent?.id ?? ""}`)}
        title="Delivery sent"
        description="Send this link to the temporary recipient. It is shown only once."
      >
        <div className="grid gap-4">
          <p className="flex items-center gap-2 text-sm text-fg">
            <Share2 aria-hidden="true" className="size-4 text-muted" />
            Expires in {linkHours} hours
          </p>
          <CopyField value={sent?.url ?? ""} label="Share link" />
          <Button
            onClick={() => router.push(`/admin/transfers/${sent?.id ?? ""}`)}
            className="w-full"
          >
            Done
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

function PresetPicker({
  label,
  unit,
  presets,
  value,
  onChange,
  max,
}: {
  label: string;
  unit: string;
  presets: number[];
  value: number;
  onChange: (n: number) => void;
  max: number;
}) {
  return (
    <div className="grid gap-2">
      <span className="text-xs font-medium text-muted">{label}</span>
      <div className="flex flex-wrap items-center gap-2">
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            aria-pressed={value === p}
            className={cn(
              "min-h-11 cursor-pointer rounded-md border px-3.5 text-xs transition-colors duration-200",
              value === p
                ? "border-accent/40 bg-accent/10 text-fg"
                : "border-line text-muted hover:bg-raised hover:text-fg",
            )}
          >
            {p} {unit}
          </button>
        ))}
        <label className="flex items-center gap-2 text-xs text-faint">
          <span className="sr-only">Custom {unit}</span>
          <input
            type="number"
            min={1}
            max={max}
            value={value}
            onChange={(e) =>
              onChange(
                Math.min(max, Math.max(1, Number(e.target.value) || 1)),
              )
            }
            className="min-h-11 w-20 rounded-md border border-line-strong bg-ink/60 px-3 text-sm tabular-nums text-fg"
          />
          {unit}
        </label>
      </div>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-4 py-3">
      <dt className="font-mono text-[10px] uppercase tracking-[0.15em] text-faint">
        {label}
      </dt>
      <dd className="mt-1.5 text-sm text-fg">{value}</dd>
    </div>
  );
}
