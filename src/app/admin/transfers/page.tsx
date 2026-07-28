import Link from "next/link";
import { ChevronRight, Send } from "lucide-react";
import { ButtonLink } from "@/components/Button";
import { StatusPill } from "@/components/StatusPill";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireRole } from "@/lib/auth/session";
import { listDeliveries, getRecipients } from "@/lib/data/deliveries";
import { listClients } from "@/lib/data/clients";
import { formatBytes, formatDateTime } from "@/lib/format";
import type { AdminTransferRow } from "@/lib/types";

export default async function AdminTransfersPage() {
  await requireRole("admin", "/admin/transfers");

  const [deliveries, clients] = await Promise.all([
    listDeliveries(),
    listClients(),
  ]);
  const nameOf = new Map(clients.map((c) => [c.id, c.name]));

  const rows: AdminTransferRow[] = await Promise.all(
    deliveries.map(async (d) => ({
      id: d.id,
      title: d.title,
      createdAt: d.createdAt,
      createdBy: d.createdBy,
      totals: { count: d.totals.files, bytes: d.totals.bytes },
      recipients: (await getRecipients(d.id)).map((r) => ({
        id: r.id,
        kind: r.kind,
        label:
          r.kind === "link"
            ? "Temporary link"
            : (nameOf.get(r.clientId ?? "") ?? r.clientId ?? "Unknown"),
        status: r.status,
        progress: r.progress,
        expiresAt: r.expiresAt,
      })),
    })),
  );

  const columns: Column<AdminTransferRow>[] = [
    {
      key: "title",
      header: "Delivery",
      render: (row) => (
        <Link
          href={`/admin/transfers/${row.id}`}
          className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-fg underline-offset-4 hover:underline"
        >
          <span className="truncate">{row.title}</span>
          <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-faint" />
        </Link>
      ),
    },
    {
      key: "recipients",
      header: "Recipients",
      render: (row) =>
        row.recipients.length === 0 ? (
          <span className="text-xs text-faint">None</span>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {row.recipients.slice(0, 3).map((r) => (
              <span key={r.id} className="flex items-center gap-1.5">
                <StatusPill status={r.status} />
                <span className="text-xs text-muted">{r.label}</span>
              </span>
            ))}
            {row.recipients.length > 3 ? (
              <span className="text-xs text-faint">
                +{row.recipients.length - 3}
              </span>
            ) : null}
          </div>
        ),
    },
    {
      key: "size",
      header: "Size",
      className: "tabular-nums",
      render: (row) => (
        <span className="text-xs text-muted">
          {formatBytes(row.totals.bytes)}
          <span className="text-faint"> · {row.totals.count} files</span>
        </span>
      ),
    },
    {
      key: "sent",
      header: "Sent",
      className: "text-right tabular-nums",
      render: (row) => (
        <span className="text-xs text-faint">
          {formatDateTime(row.createdAt)}
        </span>
      ),
    },
  ];

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-faint">
            PostX operations
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-tight">
            Transfers
          </h1>
        </div>
        <ButtonLink href="/admin/send">
          <Send aria-hidden="true" className="size-4" />
          New transfer
        </ButtonLink>
      </header>

      <div className="mt-8 animate-fade-up">
        <DataTable
          columns={columns}
          rows={rows}
          getKey={(r) => r.id}
          empty={
            <EmptyState
              icon={Send}
              title="Nothing sent yet"
              body="Compose a transfer to send a DCP to a client, or mint a temporary link."
            />
          }
        />
      </div>
    </>
  );
}
