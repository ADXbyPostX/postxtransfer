import "server-only";
import { HttpError } from "@/lib/auth/session";

/**
 * Per-process sliding window. Enough to make key and token guessing pointless
 * at 80/256 bits of entropy; it is not a substitute for a WAF if this ever
 * faces the open internet behind more than one instance.
 */
const buckets = new Map<string, number[]>();

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

export function rateLimit(
  key: string,
  { limit, windowMs }: { limit: number; windowMs: number },
): void {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);

  if (hits.length >= limit) {
    throw new HttpError(429, "Too many attempts. Wait a minute and try again.");
  }

  hits.push(now);
  buckets.set(key, hits);

  // Opportunistic sweep so the map can't grow without bound.
  if (buckets.size > 5_000) {
    for (const [k, v] of buckets) {
      if (v.every((t) => now - t >= windowMs)) buckets.delete(k);
    }
  }
}
