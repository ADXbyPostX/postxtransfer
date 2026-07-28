import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Film, Folder, TriangleAlert } from "lucide-react";
import { DownloadPanel } from "@/components/DownloadPanel";
import { StatusPill } from "@/components/StatusPill";
import { requireRole } from "@/lib/auth/session";
import {
  getAssets,
  getDelivery,
  getRecipient,
  toTransfer,
} from "@/lib/data/deliveries";
import { daysUntil, formatBytes, formatDateTime } from "@/lib/format";
import { requestNow } from "@/lib/now";
import { cn } from "@/lib/cn";

export default async function TransferPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireRole("client", `/portal/${id}`);
  if (!session.clientId) notFound();

  const [delivery, recipient] = await Promise.all([
    getDelivery(id),
    getRecipient(id, session.clientId),
  ]);
  // No recipient row means this delivery wasn't addressed to them. Treating it
  // as missing rather than forbidden keeps other clients' deliveries invisible.
  if (!delivery || !recipient) notFound();

  const assets = await getAssets(id);
  const t = toTransfer(delivery, recipient, assets);

  const now = await requestNow();
  const days = daysUntil(t.expiresAt, now);
  const expired = days <= 0;
  const expiring = !expired && days <= 5;

  return (
    <main className="mx-auto max-w-5xl px-5 py-10">
      <Link
        href="/portal"
        className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-md text-xs text-muted transition-colors duration-200 hover:text-fg"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" />
        Deliveries
      </Link>

      <header className="mt-6 animate-fade-up">
        <div className="flex flex-wrap items-center gap-3">
          <StatusPill status={t.status} />
          <span className="rounded border border-line px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-faint">
            {t.items[0]?.type ?? "file"}
          </span>
        </div>
        <h1 className="mt-3 font-display text-3xl font-medium tracking-tight">
          {t.title}
        </h1>
        <p className="mt-2 break-all font-mono text-xs text-faint">
          {t.items[0]?.name}
        </p>
      </header>

      {expired || expiring ? (
        <div
          className={cn(
            "mt-6 flex items-center gap-3 rounded-lg border px-4 py-3 text-sm",
            expired
              ? "border-danger/25 bg-danger/10 text-danger"
              : "border-warn/25 bg-warn/10 text-warn",
          )}
        >
          <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
          {expired
            ? "This delivery has expired. Contact PostX ops for a resend."
            : `This delivery expires in ${days} day${days === 1 ? "" : "s"}.`}
        </div>
      ) : null}

      <dl
        className="mt-6 grid animate-fade-up grid-cols-2 gap-3 sm:grid-cols-4"
        style={{ animationDelay: "60ms" }}
      >
        <Cell label="Sent" value={formatDateTime(t.createdAt)} />
        <Cell label="From" value="PostX operations" />
        <Cell label="Size" value={formatBytes(t.totals.bytes)} />
        <Cell
          label="Expires"
          value={expired ? "Expired" : `in ${days} days`}
          tone={expired ? "danger" : expiring ? "warn" : undefined}
        />
      </dl>

      {t.note ? (
        <p
          className="mt-5 animate-fade-up rounded-lg border border-line border-l-2 border-l-accent bg-surface px-4 py-3 text-sm leading-relaxed text-muted"
          style={{ animationDelay: "100ms" }}
        >
          {t.note}
        </p>
      ) : null}

      <div className="mt-6 animate-fade-up" style={{ animationDelay: "140ms" }}>
        <DownloadPanel transfer={t} disabled={expired} />
      </div>

      <section
        className="mt-10 animate-fade-up"
        style={{ animationDelay: "180ms" }}
      >
        <h2 className="font-display text-lg font-medium text-fg">Contents</h2>

        <div className="mt-3 grid gap-3">
          {t.items.map((item) => (
            <div
              key={item.key}
              className="overflow-hidden rounded-xl border border-line bg-surface shadow-card"
            >
              <div className="flex items-center gap-3 border-b border-line bg-raised/50 px-4 py-3">
                <Folder aria-hidden="true" className="size-4 shrink-0 text-muted" />
                <p className="min-w-0 flex-1 truncate font-mono text-xs text-muted">
                  {item.name}
                </p>
                <p className="shrink-0 text-xs tabular-nums text-faint">
                  {item.assets.length} files
                </p>
              </div>
              <ul>
                {item.assets.map((a) => {
                  const file = a.relpath ?? a.key.split("/").pop() ?? a.key;
                  const Icon = file.endsWith(".xml") ? FileText : Film;
                  return (
                    <li
                      key={a.key}
                      className="flex items-center gap-3 border-b border-line px-4 py-2.5 transition-colors duration-150 last:border-b-0 hover:bg-raised/50"
                    >
                      <Icon
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-faint"
                      />
                      <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted">
                        {file}
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-faint">
                        {formatBytes(a.size)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

function Cell({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "warn" | "danger";
}) {
  return (
    <div className="rounded-lg border border-line bg-surface px-4 py-3 shadow-card">
      <dt className="font-mono text-[10px] uppercase tracking-[0.15em] text-faint">
        {label}
      </dt>
      <dd
        className={cn(
          "mt-1.5 truncate text-sm text-fg",
          tone === "warn" && "text-warn",
          tone === "danger" && "text-danger",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
