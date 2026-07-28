/** Shared by the proxy (edge-ish, no Node deps) and the server session layer. */
export const SESSION_COOKIE = "__session";

/** Firebase caps session cookies at 14 days. */
export const SESSION_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

export function homeFor(role: "admin" | "client"): string {
  return role === "admin" ? "/admin" : "/portal";
}
