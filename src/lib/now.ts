import "server-only";

/**
 * Request-time clock.
 *
 * Reading the clock is a side effect, not a render computation. Awaiting it
 * once per request also means every expiry comparison on a page is measured
 * against the same instant, instead of drifting between components.
 */
export async function requestNow(): Promise<number> {
  return Date.now();
}
