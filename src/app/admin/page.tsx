import Link from "next/link";
import { ArrowRight, KeyRound, Send, Users } from "lucide-react";
import { StatusPill } from "@/components/StatusPill";
import { requireRole } from "@/lib/auth/session";
import { listClients } from "@/lib/data/clients";
import { listDeliveries, getRecipients } from "@/lib/data/deliveries";
import { countPendingKeys } from "@/lib/data/keys";
import { formatBytes, formatDateTime } from "@/lib/format";

export default async function AdminDashboardPage() {
  await requireRole("admin", "/admin");

  const [clients, deliveries, pendingKeys] = await Promise.all([
    listClients(),
    listDeliveries(6),
    countPendingKeys().catch(() => 0),
  ]);

  const recent = await Promise.all(
    deliveries.map(async (d) => ({
      delivery: d,
      recipients: await getRecipients(d.id),
    })),
  );
  const awaiting = recent.filter(({ recipients }) =>
    recipients.some((r) => r.status === "queued"),
  ).length;

  return (
    <>
      <header>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-faint">
          PostX operations
        </p>
        <h1 className="mt-2 font-display text-3xl font-medium tracking-tight">
          Dashboard
        </h1>
      </header>

      <dl className="mt-8 grid gap-3 sm:grid-cols-3">
        <Stat
          label="Active clients"
          value={String(clients.filter((c) => c.status === "active").length)}
        />
        <Stat label="Keys awaiting redemption" value={String(pendingKeys)} />
        <Stat label="Deliveries not started" value={String(awaiting)} />
      </dl>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <QuickLink
          href="/admin/clients"
          icon={Users}
          title="Clients"
          body="Add a cinema and issue an activation key."
        />
        <QuickLink
          href="/admin/send"
          icon={Send}
          title="New transfer"
          body="Pick content, choose a client or a temporary link."
        />
        <QuickLink
          href="/admin/transfers"
          icon={KeyRound}
          title="Transfers"
          body="Watch progress and manage share links."
        />
      </div>

      {recent.length > 0 ? (
        <section className="mt-10">
          <h2 className="font-display text-lg font-medium text-fg">
            Recent transfers
          </h2>
          <ul className="mt-3 grid gap-2">
            {recent.map(({ delivery, recipients }) => (
              <li key={delivery.id}>
                <Link
                  href={`/admin/transfers/${delivery.id}`}
                  className="flex cursor-pointer flex-wrap items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 shadow-card transition-colors duration-200 hover:border-line-strong hover:bg-raised/50"
                >
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg">
                    {delivery.title}
                  </span>
                  <span className="flex shrink-0 flex-wrap gap-1.5">
                    {recipients.slice(0, 3).map((r) => (
                      <StatusPill key={r.id} status={r.status} />
                    ))}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-faint">
                    {formatBytes(delivery.totals.bytes)} ·{" "}
                    {formatDateTime(delivery.createdAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-5 py-4 shadow-card">
      <dt className="font-mono text-[10px] uppercase tracking-[0.15em] text-faint">
        {label}
      </dt>
      <dd className="mt-2 font-display text-2xl tabular-nums text-fg">
        {value}
      </dd>
    </div>
  );
}

function QuickLink({
  href,
  icon: Icon,
  title,
  body,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  body: string;
}) {
  return (
    <Link
      href={href}
      className="group flex cursor-pointer items-start gap-4 rounded-xl border border-line bg-surface p-5 shadow-card transition-colors duration-200 hover:border-line-strong hover:bg-raised/50"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-raised">
        <Icon aria-hidden className="size-5 text-muted" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-sm font-medium text-fg">
          {title}
          <ArrowRight
            aria-hidden="true"
            className="size-3.5 text-faint transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted">{body}</p>
      </div>
    </Link>
  );
}
