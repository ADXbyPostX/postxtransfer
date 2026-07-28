import Link from "next/link";
import { redirect } from "next/navigation";
import { ActivateForm } from "@/components/auth/ActivateForm";
import { Wordmark } from "@/components/Wordmark";
import { getSession } from "@/lib/auth/session";
import { homeFor } from "@/lib/auth/cookie";

export const metadata = {
  title: "Set up your account · postxtransfer",
};

export default async function ActivatePage() {
  const session = await getSession();
  if (session) redirect(homeFor(session.role));

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-16">
      <div className="w-full max-w-sm animate-fade-up">
        <Wordmark />

        <h1 className="mt-10 font-display text-2xl font-medium tracking-tight">
          Set up your account
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Enter the activation key PostX sent you to create a login for your
          screen.
        </p>

        <ActivateForm />

        <p className="mt-10 border-t border-line pt-5 text-xs text-faint">
          Already set up?{" "}
          <Link
            href="/"
            className="cursor-pointer text-muted underline-offset-4 transition-colors duration-200 hover:text-fg hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
