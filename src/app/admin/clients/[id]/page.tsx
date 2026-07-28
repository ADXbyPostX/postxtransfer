import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Send } from "lucide-react";
import { ButtonLink } from "@/components/Button";
import { KeyList } from "@/components/admin/KeyList";
import { requireRole } from "@/lib/auth/session";
import { getClient } from "@/lib/data/clients";
import { listKeysForClient } from "@/lib/data/keys";
import { formatDate } from "@/lib/format";

export default async function AdminClientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireRole("admin", `/admin/clients/${id}`);

  const client = await getClient(id);
  if (!client) notFound();

  const keys = await listKeysForClient(id);

  return (
    <>
      <Link
        href="/admin/clients"
        className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-md text-xs text-muted transition-colors duration-200 hover:text-fg"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" />
        Clients
      </Link>

      <header className="mt-6 flex flex-wrap items-end justify-between gap-4 animate-fade-up">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            {client.status === "active" ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-ok/25 bg-ok/10 px-2.5 py-0.5 text-[11px] font-medium text-ok">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-ok" />
                Active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-raised px-2.5 py-0.5 text-[11px] font-medium text-faint">
                Disabled
              </span>
            )}
            <span className="font-mono text-[11px] text-faint">{client.id}</span>
          </div>
          <h1 className="mt-3 font-display text-3xl font-medium tracking-tight">
            {client.name}
          </h1>
          <p className="mt-2 font-mono text-xs text-faint">
            {client.contactEmail} · added {formatDate(client.createdAt)}
          </p>
        </div>

        <ButtonLink href={`/admin/send?client=${client.id}`}>
          <Send aria-hidden="true" className="size-4" />
          Send to this client
        </ButtonLink>
      </header>

      <KeyList clientId={client.id} keys={keys} />
    </>
  );
}
