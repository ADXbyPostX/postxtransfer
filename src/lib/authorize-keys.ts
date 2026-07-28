import type { DeliveryDoc } from "@/lib/types";

/**
 * Decides whether an S3 key is inside a delivery, without reading its asset
 * pages (a feature DCP is tens of thousands of objects).
 *
 * The distinction that makes this safe: a prefix ending in `/` was composed as
 * "this whole folder", so anything beneath it belongs. Anything else was
 * composed as a single file and matches only itself — otherwise a delivery of
 * one file out of a folder would hand over the entire folder.
 */
export function keyAllowed(
  key: string,
  items: Pick<DeliveryDoc["items"][number], "keyPrefix">[],
): boolean {
  if (key.includes("..")) return false;
  return items.some((item) =>
    item.keyPrefix.endsWith("/")
      ? key.startsWith(item.keyPrefix)
      : key === item.keyPrefix,
  );
}
