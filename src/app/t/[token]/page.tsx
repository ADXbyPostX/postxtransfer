import Link from "next/link";
import { ChevronDown, FileText, Film, PackageOpen } from "lucide-react";
import { DownloadPanel } from "@/components/DownloadPanel";
import { HoursCountdown } from "@/components/HoursCountdown";
import { LinkDeadState } from "@/components/LinkDeadState";
import { Wordmark } from "@/components/Wordmark";
import { resolveShareToken } from "@/lib/data/links";
import {
  getAssets,
  getDelivery,
  getRecipient,
  toTransfer,
} from "@/lib/data/deliveries";
import { formatBytes } from "@/lib/format";
import { requestNow } from "@/lib/now";

export const metadata = {
  title: "A delivery for you · postxtransfer",
};

export default async function TokenLandingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  // The raw token is the entire credential — it is hashed for lookup and never
  // stored, logged, or echoed back into the page.
  const link = await resolveShareToken(token).catch(() => null);
  if (!link) return <LinkDeadState />;

  const delivery = await getDelivery(link.deliveryId);
  if (!delivery || delivery.status !== "ready") return <LinkDeadState />;

  const [assets, recipient] = await Promise.all([
    getAssets(link.deliveryId),
    getRecipient(link.deliveryId, link.recipientId),
  ]);
  const transfer = toTransfer(delivery, recipient, assets);
  const now = await requestNow();

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 animate-fade-up">
        <Wordmark />
        <HoursCountdown expiresAt={link.expiresAt} now={now} />
      </div>

      <div
        className="relative mt-10 animate-fade-up overflow-hidden rounded-xl border border-line bg-surface p-6 shadow-card"
        style={{ animationDelay: "60ms" }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent to-transparent"
        />

        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-raised">
            <PackageOpen aria-hidden="true" className="size-5 text-muted" />
          </span>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-faint">
              Delivery for you
            </p>
            <p className="mt-0.5 text-xs text-muted">From PostX operations</p>
          </div>
        </div>

        <h1 className="mt-5 font-display text-2xl font-medium tracking-tight">
          {delivery.title}
        </h1>

        <dl className="mt-5 grid grid-cols-3 gap-3 text-sm">
          <Stat label="Size" value={formatBytes(delivery.totals.bytes)} />
          <Stat label="Files" value={String(delivery.totals.files)} />
          <Stat label="Packages" value={String(delivery.items.length)} />
        </dl>

        {delivery.note ? (
          <p className="mt-5 rounded-lg border border-line border-l-2 border-l-accent bg-raised/50 px-3.5 py-3 text-sm leading-relaxed text-muted">
            {delivery.note}
          </p>
        ) : null}

        {delivery.preview.length > 0 ? (
          <ul className="mt-5 grid gap-1 border-t border-line pt-4">
            {delivery.preview.map((file) => {
              const Icon = file.name.endsWith(".xml") ? FileText : Film;
              return (
                <li key={file.name} className="flex items-center gap-3">
                  <Icon
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-faint"
                  />
                  <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted">
                    {file.name}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-faint">
                    {formatBytes(file.size)}
                  </span>
                </li>
              );
            })}
            {delivery.totals.files > delivery.preview.length ? (
              <li className="mt-1 text-xs text-faint">
                and {delivery.totals.files - delivery.preview.length} more files
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>

      <div
        className="mt-5 animate-fade-up"
        style={{ animationDelay: "100ms" }}
      >
        <DownloadPanel transfer={transfer} token={token} />
      </div>

      {/* Deliberately folded away: a temporary recipient needs no account, and
          a sign-in form in their face only makes them think they do. */}
      <details className="group mt-8">
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-md text-xs text-muted transition-colors duration-200 hover:text-fg">
          <ChevronDown
            aria-hidden="true"
            className="size-3.5 transition-transform duration-200 group-open:rotate-180"
          />
          Already a PostX user?
        </summary>
        <p className="mt-3 max-w-md text-xs leading-relaxed text-faint">
          Signing in isn’t required to download this. If you have an account,
          your deliveries live in the portal.{" "}
          <Link
            href="/?next=/portal"
            className="cursor-pointer text-muted underline-offset-4 transition-colors duration-200 hover:text-fg hover:underline"
          >
            Sign in
          </Link>
        </p>
      </details>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-raised/50 px-3 py-2.5">
      <dt className="font-mono text-[10px] uppercase tracking-[0.15em] text-faint">
        {label}
      </dt>
      <dd className="mt-1 truncate tabular-nums text-fg">{value}</dd>
    </div>
  );
}
