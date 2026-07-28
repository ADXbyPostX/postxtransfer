"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Building2, TriangleAlert } from "lucide-react";
import { signInWithCustomToken } from "firebase/auth";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { clientAuth, firebaseConfigured } from "@/lib/firebase/client";

type Verified = { key: string; clientName: string; lockedToEmail: string | null };

/** Logic 1, client side: validate the key first, then collect credentials. */
export function ActivateForm() {
  const router = useRouter();
  const [verified, setVerified] = useState<Verified | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function post(url: string, body: unknown) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => null)) as
      | Record<string, unknown>
      | null;
    if (!res.ok) {
      throw new Error(
        typeof data?.error === "string" ? data.error : "Something went wrong.",
      );
    }
    return data ?? {};
  }

  async function checkKey(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const key = String(new FormData(event.currentTarget).get("key") ?? "");

    setError(null);
    setPending(true);
    try {
      const data = await post("/api/activate/check", { key });
      setVerified({
        key,
        clientName: String(data.clientName ?? "your cinema"),
        lockedToEmail:
          typeof data.lockedToEmail === "string" ? data.lockedToEmail : null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  async function createAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !verified) return;

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");

    setError(null);
    if (password !== confirm) {
      setError("Those passwords don't match.");
      return;
    }

    setPending(true);
    try {
      if (!firebaseConfigured()) {
        throw new Error("This app is not connected to Firebase yet.");
      }

      const data = await post("/api/activate", {
        key: verified.key,
        email,
        password,
      });

      const credential = await signInWithCustomToken(
        clientAuth(),
        String(data.customToken),
      );
      const idToken = await credential.user.getIdToken();
      await post("/api/auth/session", { idToken });

      router.replace("/portal");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setPending(false);
    }
  }

  if (!verified) {
    return (
      <form onSubmit={checkKey} className="mt-8 grid gap-4" noValidate>
        <Field
          id="key"
          label="Activation key"
          name="key"
          required
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="PXK-XXXX-XXXX-XXXX-XXXX"
          hint="Sent to you by PostX operations."
          className="font-mono uppercase"
          disabled={pending}
        />

        <ErrorNote message={error} />

        <Button type="submit" size="lg" className="mt-2 w-full" disabled={pending}>
          {pending ? "Checking…" : "Continue"}
          {!pending && <ArrowRight aria-hidden="true" className="size-4" />}
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={createAccount} className="mt-8 grid gap-4" noValidate>
      <div className="flex items-center gap-3 rounded-lg border border-line border-l-2 border-l-accent bg-raised/50 px-3.5 py-3">
        <Building2 aria-hidden="true" className="size-4 shrink-0 text-muted" />
        <p className="min-w-0 text-xs leading-relaxed text-muted">
          You’re setting up access for{" "}
          <span className="font-medium text-fg">{verified.clientName}</span>.
        </p>
      </div>

      <Field
        id="email"
        label="Email"
        type="email"
        name="email"
        autoComplete="email"
        required
        defaultValue={verified.lockedToEmail ?? ""}
        readOnly={Boolean(verified.lockedToEmail)}
        placeholder="you@cinema.com"
        hint={
          verified.lockedToEmail
            ? "This key was issued for this address."
            : undefined
        }
        disabled={pending}
      />
      <Field
        id="password"
        label="Password"
        type="password"
        name="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint="At least 8 characters."
        disabled={pending}
      />
      <Field
        id="confirm"
        label="Confirm password"
        type="password"
        name="confirm"
        autoComplete="new-password"
        required
        minLength={8}
        disabled={pending}
      />

      <ErrorNote message={error} />

      <Button type="submit" size="lg" className="mt-2 w-full" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
        {!pending && <ArrowRight aria-hidden="true" className="size-4" />}
      </Button>

      <button
        type="button"
        onClick={() => {
          setVerified(null);
          setError(null);
        }}
        disabled={pending}
        className="mx-auto inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md text-xs text-muted transition-colors duration-200 hover:text-fg disabled:opacity-50"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" />
        Use a different key
      </button>
    </form>
  );
}

function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-md border border-danger/25 bg-danger/10 px-3 py-2.5 text-xs leading-relaxed text-danger"
    >
      <TriangleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0" />
      {message}
    </p>
  );
}
