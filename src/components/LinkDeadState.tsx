import { Unlink } from "lucide-react";
import { ButtonLink } from "@/components/Button";
import { Wordmark } from "@/components/Wordmark";

/**
 * Expired, revoked and never-existed all render identically on purpose —
 * anyone probing tokens learns nothing from the difference.
 */
export function LinkDeadState() {
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-16">
      <div className="w-full max-w-md animate-fade-up text-center">
        <div className="flex justify-center">
          <Wordmark />
        </div>

        <div className="mt-10 rounded-xl border border-line bg-surface p-8 shadow-card">
          <span className="mx-auto grid size-11 place-items-center rounded-lg border border-line bg-raised">
            <Unlink aria-hidden="true" className="size-5 text-faint" />
          </span>
          <h1 className="mt-5 font-display text-xl font-medium tracking-tight">
            This link is no longer active
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            It has expired or was withdrawn. Ask your PostX contact to send a
            fresh one.
          </p>
        </div>

        <ButtonLink href="/" variant="secondary" className="mt-5 w-full">
          Sign in instead
        </ButtonLink>
      </div>
    </main>
  );
}
