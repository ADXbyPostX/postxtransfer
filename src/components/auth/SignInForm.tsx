"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, TriangleAlert } from "lucide-react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { clientAuth, firebaseConfigured } from "@/lib/firebase/client";
import { homeFor } from "@/lib/auth/cookie";

/**
 * Signs in with the browser SDK purely to obtain an ID token, then trades it
 * for an httpOnly session cookie. The browser never holds the app's authority.
 */
export function SignInForm({ next }: { next?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");

    setError(null);
    setPending(true);

    try {
      if (!firebaseConfigured()) {
        throw new Error(
          "This app is not connected to Firebase yet. Add NEXT_PUBLIC_FIREBASE_* to .env.local.",
        );
      }

      const credential = await signInWithEmailAndPassword(
        clientAuth(),
        email,
        password,
      ).catch(() => {
        // Firebase distinguishes wrong-password from no-such-user; we don't,
        // so the form can't be used to enumerate who has an account.
        throw new Error("That email and password don't match.");
      });

      const idToken = await credential.user.getIdToken();
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });

      const data = (await res.json().catch(() => null)) as
        | { role?: "admin" | "client"; error?: string }
        | null;

      if (!res.ok || !data?.role) {
        throw new Error(data?.error ?? "Sign-in failed. Try again.");
      }

      router.replace(next || homeFor(data.role));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 grid gap-4" noValidate>
      <Field
        id="email"
        label="Email"
        type="email"
        name="email"
        autoComplete="email"
        required
        placeholder="you@cinema.com"
        disabled={pending}
      />
      <Field
        id="password"
        label="Password"
        type="password"
        name="password"
        autoComplete="current-password"
        required
        disabled={pending}
      />

      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-md border border-danger/25 bg-danger/10 px-3 py-2.5 text-xs leading-relaxed text-danger"
        >
          <TriangleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0" />
          {error}
        </p>
      ) : null}

      <Button type="submit" size="lg" className="mt-2 w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
        {!pending && <ArrowRight aria-hidden="true" className="size-4" />}
      </Button>
    </form>
  );
}
