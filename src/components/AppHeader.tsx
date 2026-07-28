import Link from "next/link";
import { Wordmark } from "./Wordmark";
import { SignOutButton } from "./auth/SignOutButton";

/** Client-portal header. Identity comes from the session, not from fixtures. */
export function AppHeader({
  clientName,
  email,
}: {
  clientName: string;
  email: string;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-ink/80 backdrop-blur-md">
      <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-4 px-5">
        <Link
          href="/portal"
          className="cursor-pointer rounded-md transition-opacity duration-200 hover:opacity-80"
        >
          <Wordmark />
        </Link>

        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-xs font-medium text-fg">{clientName}</p>
            <p className="mt-0.5 font-mono text-[11px] text-faint">{email}</p>
          </div>
          <span
            aria-hidden="true"
            className="hidden h-6 w-px bg-line-strong sm:block"
          />
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}
