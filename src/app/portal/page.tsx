import { Inbox } from "lucide-react";
import { TransferList } from "@/components/TransferList";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireRole } from "@/lib/auth/session";
import { listDeliveriesForClient, toTransfer } from "@/lib/data/deliveries";
import { requestNow } from "@/lib/now";

export default async function PortalPage() {
  const session = await requireRole("client", "/portal");

  const rows = session.clientId
    ? await listDeliveriesForClient(session.clientId)
    : [];
  const now = await requestNow();
  // Assets aren't loaded here — the list only needs titles, sizes and status.
  const transfers = rows.map(({ delivery, recipient }) =>
    toTransfer(delivery, recipient),
  );

  return (
    <main className="mx-auto max-w-6xl px-5 py-10">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-faint">
            Your screen
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-tight">
            Deliveries
          </h1>
        </div>
        <p className="text-xs tabular-nums text-faint">
          {transfers.length} total
        </p>
      </div>

      {transfers.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={Inbox}
          title="No deliveries yet"
          body="When PostX sends you a package it will appear here, ready to download."
        />
      ) : (
        <TransferList transfers={transfers} now={now} />
      )}
    </main>
  );
}
