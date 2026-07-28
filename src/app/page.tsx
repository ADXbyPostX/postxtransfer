import Link from "next/link";
import { redirect } from "next/navigation";
import { FolderTree, KeyRound, ShieldCheck, Lock } from "lucide-react";
import { SignInForm } from "@/components/auth/SignInForm";
import { Wordmark } from "@/components/Wordmark";
import { getSession } from "@/lib/auth/session";
import { homeFor } from "@/lib/auth/cookie";

const FEATURES = [
  {
    icon: FolderTree,
    title: "Folder-true",
    body: "Packages are written straight to disk as folder trees, ready to ingest.",
  },
  {
    icon: ShieldCheck,
    title: "Checked on arrival",
    body: "Every file is verified against its expected size before a delivery is marked done.",
  },
  {
    icon: Lock,
    title: "Access-scoped",
    body: "Deliveries are visible only to the screen they were sent to.",
  },
];

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await getSession();
  if (session) redirect(homeFor(session.role));

  const { next } = await searchParams;
  // Only same-site paths, so the sign-in page can't be turned into a redirector.
  const safeNext =
    next && next.startsWith("/") && !next.startsWith("//") ? next : undefined;

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel */}
      <section className="relative hidden overflow-hidden border-r border-line lg:flex lg:flex-col lg:justify-between lg:p-12">
        {/* Sprocket-hole strip, purely decorative */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-6 border-r border-line bg-[repeating-linear-gradient(to_bottom,transparent_0_14px,rgba(255,255,255,0.06)_14px_24px)]"
        />
        <div
          aria-hidden="true"
          className="absolute -top-32 left-1/3 h-80 w-[36rem] rounded-full bg-accent/10 blur-[100px]"
        />

        <Wordmark size="lg" className="relative" />

        <div className="relative max-w-md">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-faint">
            PostX content delivery
          </p>
          <h2 className="mt-4 font-display text-4xl font-medium leading-[1.1] tracking-tight text-fg">
            Cinema-grade delivery,
            <br />
            straight to your booth.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            DCPs and packages arrive as valid folder trees, verified end to
            end — no archives, no re-wrapping, no surprises at ingest.
          </p>
        </div>

        <ul className="relative grid max-w-md gap-5">
          {FEATURES.map((f) => (
            <li key={f.title} className="flex gap-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-md border border-line bg-surface">
                <f.icon aria-hidden="true" className="size-4 text-muted" />
              </span>
              <div>
                <p className="text-sm font-medium text-fg">{f.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">
                  {f.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Form panel */}
      <section className="grid place-items-center px-5 py-16">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="lg:hidden">
            <Wordmark />
          </div>

          <h1 className="mt-10 font-display text-2xl font-medium tracking-tight lg:mt-0">
            Sign in
          </h1>
          <p className="mt-2 text-sm text-muted">
            Access your screen’s deliveries.
          </p>

          <SignInForm next={safeNext} />

          <Link
            href="/activate"
            className="mt-6 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md text-xs text-muted transition-colors duration-200 hover:text-fg"
          >
            <KeyRound aria-hidden="true" className="size-3.5" />
            Have an activation key? Set up your account
          </Link>

          <p className="mt-8 border-t border-line pt-5 text-xs leading-relaxed text-faint">
            PostX internal system. Accounts are created from an activation key
            issued by PostX operations.
          </p>
        </div>
      </section>
    </main>
  );
}
