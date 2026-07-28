import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Folder, Link2 } from "lucide-react";
import { Progress } from "@/components/Progress";
import { StatusPill } from "@/components/StatusPill";
import { ShareLinkPanel } from "@/components/admin/ShareLinkPanel";
import { requireRole } from "@/lib/auth/session";
import { getDelivery, getRecipients } from "@/lib/data/deliveries";
import { listShareLinks } from "@/lib/data/links";
import { listClients } from "@/lib/data/clients";
import { formatBytes, formatDateTime } from "@/lib/format";
import { requestNow } from "@/lib/now";

export default async function AdminTransferPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireRole("admin", `/admin/transfers/${id}`);

  const delivery = await getDelivery(id);
  if (!delivery) notFound();

  const [recipients, links, clients] = await Promise.all([
    getRecipients(id),
    listShareLinks(id),
    listClients(),
  ]);
  const nameOf = new Map(clients.map((c) => [c.id, c.name]));
  const now = await requestNow();

  return (
    <>
      <Link
        href="/admin/transfers"
        className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-md text-xs text-muted transition-colors duration-200 hover:text-fg"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" />
        Transfers
      </Link>

      <header className="mt-6 animate-fade-up">
        <h1 className="font-display text-3xl font-medium tracking-tight">
          {delivery.title}
        </h1>
        <p className="mt-2 text-xs text-faint">
          Sent {formatDateTime(delivery.createdAt)} ·{" "}
          {formatBytes(delivery.totals.bytes)} · {delivery.totals.files} files
        </p>
      </header>

      {delivery.note ? (
        <p className="mt-5 rounded-lg border border-line border-l-2 border-l-accent bg-surface px-4 py-3 text-sm leading-relaxed text-muted">
          {delivery.note}
        </p>
      ) : null}

      <section className="mt-8">
        <h2 className="font-display text-lg font-medium text-fg">Recipients</h2>
        <ul className="mt-3 grid gap-2">
          {recipients.map((r) => (
            <li
              key={r.id}
              className="rounded-lg border border-line bg-surface px-4 py-3 shadow-card"
            >
              <div className="flex flex-wrap items-center gap-3">
                <StatusPill status={r.status} />
                <span className="flex min-w-0 items-center gap-1.5 text-sm text-fg">
                  {r.kind === "link" ? (
                    <Link2 aria-hidden="true" className="size-3.5 text-faint" />
                  ) : null}
                  <span className="truncate">
                    {r.kind === "link"
                      ? "Temporary link"
                      : (nameOf.get(r.clientId ?? "") ??
                        r.clientId ??
                        "Unknown client")}
                  </span>
                </span>
                <span className="ml-auto text-xs tabular-nums text-faint">
                  {r.expiresAt > now
                    ? `expires ${formatDateTime(r.expiresAt)}`
                    : "expired"}
                </span>
              </div>

              {r.status !== "queued" ? (
                <div className="mt-3">
                  <Progress
                    value={r.progress}
                    tone={
                      r.status === "error"
                        ? "danger"
                        : r.status === "completed"
                          ? "ok"
                          : "active"
                    }
                    animated={
                      r.status === "downloading" || r.status === "verifying"
                    }
                    label={`Progress for ${r.id}`}
                    className="h-1.5"
                  />
                  <p className="mt-1.5 flex flex-wrap gap-x-2 text-xs tabular-nums text-faint">
                    <span>
                      {Math.round(r.progress)}% ·{" "}
                      {formatBytes(r.bytesDone)} of{" "}
                      {formatBytes(delivery.totals.bytes)}
                    </span>
                    {r.currentFile ? (
                      <span className="truncate font-mono">{r.currentFile}</span>
                    ) : null}
                    {r.error ? (
                      <span className="text-danger">{r.error}</span>
                    ) : null}
                  </p>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <ShareLinkPanel deliveryId={id} links={links} now={now} />

      <section className="mt-10">
        <h2 className="font-display text-lg font-medium text-fg">Contents</h2>
        <ul className="mt-3 grid gap-2">
          {delivery.items.map((item) => (
            <li
              key={item.keyPrefix}
              className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 shadow-card"
            >
              <Folder aria-hidden="true" className="size-4 shrink-0 text-muted" />
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-fg">
                {item.name}
              </span>
              <span className="shrink-0 rounded border border-line px-1.5 py-0.5 font-mono text-[10px] uppercase text-faint">
                {item.type}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-faint">
                {item.files} files · {formatBytes(item.bytes)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
