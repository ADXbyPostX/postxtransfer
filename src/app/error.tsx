"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/Button";
import { Wordmark } from "@/components/Wordmark";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-16">
      <div className="w-full max-w-md animate-fade-up text-center">
        <div className="flex justify-center">
          <Wordmark />
        </div>

        <div className="mt-10 rounded-xl border border-line bg-surface p-8 shadow-card">
          <span className="mx-auto grid size-11 place-items-center rounded-lg border border-danger/25 bg-danger/10">
            <TriangleAlert aria-hidden="true" className="size-5 text-danger" />
          </span>
          <h1 className="mt-5 font-display text-xl font-medium tracking-tight">
            Something went wrong
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            The page couldn’t be loaded. If this keeps happening, send PostX ops
            the reference below.
          </p>
          {error.digest ? (
            <code className="mt-4 block select-all font-mono text-[11px] text-faint">
              {error.digest}
            </code>
          ) : null}
        </div>

        <Button onClick={reset} className="mt-5 w-full">
          Try again
        </Button>
      </div>
    </main>
  );
}
