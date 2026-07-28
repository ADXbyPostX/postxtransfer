"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { signOut } from "firebase/auth";
import { clientAuth, firebaseConfigured } from "@/lib/firebase/client";
import { cn } from "@/lib/cn";

export function SignOutButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onClick() {
    if (pending) return;
    setPending(true);
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
      // Also drop the browser SDK's own persisted session, or a stale
      // credential could mint a fresh cookie without re-entering a password.
      if (firebaseConfigured()) await signOut(clientAuth()).catch(() => undefined);
    } finally {
      router.replace("/");
      router.refresh();
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs text-muted transition-colors duration-200 hover:bg-raised hover:text-fg disabled:opacity-50",
        className,
      )}
    >
      <LogOut aria-hidden="true" className="size-3.5" />
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
