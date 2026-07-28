import Link from "next/link";
import { Building2, ChevronRight } from "lucide-react";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { NewClientDialog } from "@/components/admin/NewClientDialog";
import { requireRole } from "@/lib/auth/session";
import { listClients, type Client } from "@/lib/data/clients";
import { formatDate } from "@/lib/format";

export default async function AdminClientsPage() {
  await requireRole("admin", "/admin/clients");
  const clients = await listClients();

  const columns: Column<Client>[] = [
    {
      key: "name",
      header: "Client",
      render: (c) => (
        <Link
          href={`/admin/clients/${c.id}`}
          className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-fg underline-offset-4 hover:underline"
        >
          {c.name}
          <ChevronRight aria-hidden="true" className="size-3.5 text-faint" />
        </Link>
      ),
    },
    {
      key: "contact",
      header: "Contact",
      render: (c) => (
        <span className="font-mono text-xs text-muted">{c.contactEmail}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (c) =>
        c.status === "active" ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-ok">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-ok" />
            Active
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs text-faint">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-faint"
            />
            Disabled
          </span>
        ),
    },
    {
      key: "created",
      header: "Added",
      className: "text-right tabular-nums",
      render: (c) => (
        <span className="text-xs text-faint">{formatDate(c.createdAt)}</span>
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
            Clients
          </h1>
        </div>
        <NewClientDialog />
      </header>

      <div className="mt-8 animate-fade-up">
        <DataTable
          columns={columns}
          rows={clients}
          getKey={(c) => c.id}
          empty={
            <EmptyState
              icon={Building2}
              title="No clients yet"
              body="Add a cinema to issue its first activation key. Once they redeem it, they can receive deliveries."
            />
          }
        />
      </div>
    </>
  );
}
