import { SearchX } from "lucide-react";
import { ButtonLink } from "@/components/Button";
import { Wordmark } from "@/components/Wordmark";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-16">
      <div className="w-full max-w-md animate-fade-up text-center">
        <div className="flex justify-center">
          <Wordmark />
        </div>

        <div className="mt-10 rounded-xl border border-line bg-surface p-8 shadow-card">
          <span className="mx-auto grid size-11 place-items-center rounded-lg border border-line bg-raised">
            <SearchX aria-hidden="true" className="size-5 text-faint" />
          </span>
          <h1 className="mt-5 font-display text-xl font-medium tracking-tight">
            Not found
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            This page doesn’t exist, or it isn’t yours to see.
          </p>
        </div>

        <ButtonLink href="/" variant="secondary" className="mt-5 w-full">
          Back to sign in
        </ButtonLink>
      </div>
    </main>
  );
}
