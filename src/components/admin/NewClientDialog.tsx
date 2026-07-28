"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, TriangleAlert, TriangleAlert as Warn } from "lucide-react";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { Dialog } from "@/components/ui/Dialog";
import { CopyField } from "@/components/ui/CopyField";

export function NewClientDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<{ name: string; key: string } | null>(
    null,
  );

  function close() {
    setOpen(false);
    // Let the dialog finish closing before resetting, so the content doesn't
    // visibly swap mid-animation.
    setTimeout(() => {
      setIssued(null);
      setError(null);
    }, 150);
    router.refresh();
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const contactEmail = String(form.get("contactEmail") ?? "").trim();

    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/admin/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, contactEmail, withKey: true }),
      });
      const data = (await res.json().catch(() => null)) as {
        key?: string;
        error?: string;
      } | null;

      if (!res.ok || !data?.key) {
        throw new Error(data?.error ?? "Could not create that client.");
      }
      setIssued({ name, key: data.key });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" className="size-4" />
        New client
      </Button>

      <Dialog
        open={open}
        onClose={close}
        title={issued ? "Activation key" : "New client"}
        description={
          issued
            ? `Send this to ${issued.name}. It expires in 7 days.`
            : "Creates the client and issues their first activation key."
        }
      >
        {issued ? (
          <div className="grid gap-4">
            <CopyField value={issued.key} label="Activation key" />
            <p className="flex items-start gap-2 rounded-md border border-warn/25 bg-warn/10 px-3 py-2.5 text-xs leading-relaxed text-warn">
              <Warn aria-hidden="true" className="mt-px size-3.5 shrink-0" />
              Only the hash is stored, so this is the one time it can be read.
              You can always issue a new key from the client’s page.
            </p>
            <Button onClick={close} className="w-full">
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="grid gap-4" noValidate>
            <Field
              id="client-name"
              label="Client name"
              name="name"
              required
              minLength={2}
              placeholder="Raj Mandir — Screen 3"
              disabled={pending}
            />
            <Field
              id="client-email"
              label="Contact email"
              name="contactEmail"
              type="email"
              required
              placeholder="projection@rajmandir.in"
              hint="Where you'll send the activation key. It doesn't create the login."
              disabled={pending}
            />

            {error ? (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-md border border-danger/25 bg-danger/10 px-3 py-2.5 text-xs leading-relaxed text-danger"
              >
                <TriangleAlert
                  aria-hidden="true"
                  className="mt-px size-3.5 shrink-0"
                />
                {error}
              </p>
            ) : null}

            <div className="mt-1 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Creating…" : "Create client"}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  );
}
