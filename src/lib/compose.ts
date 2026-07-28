import type { ItemType } from "@/lib/types";

/** One selected package in the compose wizard, before it becomes a delivery. */
export type ComposeAsset = { key: string; size: number; relpath: string };

export type ComposeItem = {
  /** Local list key; never sent to the server. */
  id: string;
  type: ItemType;
  name: string;
  keyPrefix: string;
  assets: ComposeAsset[];
  /** Where it came from, so the tray can explain itself. */
  origin: "bucket" | "upload";
};

export function itemBytes(item: ComposeItem): number {
  return item.assets.reduce((sum, a) => sum + a.size, 0);
}

export function totals(items: ComposeItem[]): { files: number; bytes: number } {
  return items.reduce(
    (acc, item) => ({
      files: acc.files + item.assets.length,
      bytes: acc.bytes + itemBytes(item),
    }),
    { files: 0, bytes: 0 },
  );
}

/** Trailing segment of a prefix — `DCP/KANTARA_OV/` → `KANTARA_OV`. */
export function folderName(prefix: string): string {
  const parts = prefix.replace(/\/+$/, "").split("/");
  return parts[parts.length - 1] || prefix;
}

/**
 * A DCP is identified by its ASSETMAP, not by where it happens to be filed —
 * folders get moved around, and a mislabelled package still has to ingest.
 */
export function inferItemType(prefix: string, filenames: string[]): ItemType {
  const hasAssetmap = filenames.some((f) =>
    /(^|\/)assetmap(\.xml)?$/i.test(f),
  );
  if (hasAssetmap) return "dcp";
  if (/^pxp\//i.test(prefix)) return "pxp";
  return "file";
}

/** Path inside the destination folder — this is what rebuilds the tree on disk. */
export function relpathFor(key: string, prefix: string): string {
  const suffix = key.startsWith(prefix) ? key.slice(prefix.length) : key;
  const cleaned = suffix.replace(/^\/+/, "");
  return cleaned || (key.split("/").pop() ?? key);
}
