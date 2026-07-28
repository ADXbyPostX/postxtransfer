"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { Wordmark } from "@/components/Wordmark";
import { ButtonLink } from "@/components/Button";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { cn } from "@/lib/cn";

const NAV = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/clients", label: "Clients", exact: false },
  { href: "/admin/transfers", label: "Transfers", exact: false },
];

export function AdminShell({
  email,
  children,
}: {
  email: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-line bg-ink/80 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-7xl items-center gap-6 px-5">
          <Link
            href="/admin"
            className="cursor-pointer rounded-md transition-opacity duration-200 hover:opacity-80"
          >
            <Wordmark />
          </Link>

          <span className="hidden rounded border border-accent/30 bg-accent/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-accent sm:inline">
            Ops
          </span>

          <nav className="ml-2 hidden items-center gap-1 md:flex">
            {NAV.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-9 cursor-pointer items-center rounded-md px-3 text-xs transition-colors duration-200",
                    active
                      ? "bg-raised text-fg"
                      : "text-muted hover:bg-raised/60 hover:text-fg",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <ButtonLink href="/admin/send" className="hidden sm:inline-flex">
              <Plus aria-hidden="true" className="size-4" />
              New transfer
            </ButtonLink>
            <span
              aria-hidden="true"
              className="hidden h-6 w-px bg-line-strong sm:block"
            />
            <p className="hidden font-mono text-[11px] text-faint lg:block">
              {email}
            </p>
            <SignOutButton />
          </div>
        </div>

        {/* Nav collapses below the logo on small screens rather than hiding. */}
        <nav className="flex items-center gap-1 border-t border-line px-5 py-1.5 md:hidden">
          {NAV.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-9 cursor-pointer items-center rounded-md px-3 text-xs transition-colors duration-200",
                  active ? "bg-raised text-fg" : "text-muted hover:text-fg",
                )}
              >
                {item.label}
              </Link>
            );
          })}
          <ButtonLink
            href="/admin/send"
            size="md"
            className="ml-auto sm:hidden"
          >
            <Plus aria-hidden="true" className="size-4" />
            Send
          </ButtonLink>
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-10">{children}</main>
    </>
  );
}
