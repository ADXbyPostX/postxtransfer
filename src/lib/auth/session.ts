import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminAuth } from "@/lib/firebase/admin";
import { ConfigError } from "@/lib/env";
import { SESSION_COOKIE, homeFor } from "@/lib/auth/cookie";
import type { Role } from "@/lib/types";

export type Session = {
  uid: string;
  email: string;
  role: Role;
  clientId?: string;
};

/**
 * The single source of truth for "who is asking".
 *
 * Every page, server component and route handler calls this itself. Next's own
 * guidance is that layouts don't re-run on client-side navigation, so a layout
 * check alone is not a gate — it only decorates the shell.
 *
 * `cache()` collapses the repeat calls within one render pass into one verify.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!raw) return null;

  try {
    // checkRevoked stays false here: this runs on every request, and a network
    // round-trip to Firebase per navigation is not worth it. Mutations that
    // matter re-verify with requireFreshSession().
    const decoded = await adminAuth().verifySessionCookie(raw, false);
    const role = decoded.role;
    if (role !== "admin" && role !== "client") return null;
    return {
      uid: decoded.uid,
      email: decoded.email ?? "",
      role,
      clientId: typeof decoded.clientId === "string" ? decoded.clientId : undefined,
    };
  } catch (err) {
    // A missing service account is a deployment fault, not a signed-out user —
    // surfacing it beats an unexplained redirect to the sign-in page.
    if (err instanceof ConfigError) throw err;
    return null;
  }
});

/** Re-verifies against Firebase, catching sessions revoked since sign-in. */
export async function requireFreshSession(): Promise<Session | null> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  try {
    const decoded = await adminAuth().verifySessionCookie(raw, true);
    const role = decoded.role;
    if (role !== "admin" && role !== "client") return null;
    return {
      uid: decoded.uid,
      email: decoded.email ?? "",
      role,
      clientId: typeof decoded.clientId === "string" ? decoded.clientId : undefined,
    };
  } catch (err) {
    if (err instanceof ConfigError) throw err;
    return null;
  }
}

/** Page-side guard: redirects rather than throwing. */
export async function requireRole(
  role: Role,
  currentPath?: string,
): Promise<Session> {
  const session = await getSession();
  if (!session) {
    redirect(
      currentPath ? `/?next=${encodeURIComponent(currentPath)}` : "/",
    );
  }
  if (session.role !== role) redirect(homeFor(session.role));
  return session;
}

// ── Route-handler guards (return responses, never redirect) ─────────────────

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export async function requireApiRole(role: Role): Promise<Session> {
  const session = await getSession();
  if (!session) throw new HttpError(401, "Not signed in.");
  if (session.role !== role) throw new HttpError(403, "Not permitted.");
  return session;
}

export async function requireApiSession(): Promise<Session> {
  const session = await getSession();
  if (!session) throw new HttpError(401, "Not signed in.");
  return session;
}

/** Wraps a handler so thrown HttpErrors and config faults become clean JSON. */
export function handler(
  fn: (request: Request, ctx: { params?: Promise<Record<string, string>> }) => Promise<Response>,
) {
  return async (
    request: Request,
    ctx: { params?: Promise<Record<string, string>> },
  ): Promise<Response> => {
    try {
      return await fn(request, ctx);
    } catch (err) {
      if (err instanceof HttpError) {
        return Response.json({ error: err.message }, { status: err.status });
      }
      if (err instanceof ConfigError) {
        console.error(err);
        return Response.json({ error: err.message }, { status: 503 });
      }
      console.error("Unhandled route error:", err);
      return Response.json(
        { error: "Something went wrong. Try again." },
        { status: 500 },
      );
    }
  };
}
