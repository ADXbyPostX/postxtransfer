"use client";

declare global {
  interface Window {
    showDirectoryPicker?: (options?: {
      mode?: "read" | "readwrite";
      id?: string;
    }) => Promise<FileSystemDirectoryHandle>;
  }
}

export type DownloadTarget = {
  key: string;
  size: number;
  /** Path segments beneath the chosen folder — this is what rebuilds the tree. */
  path: string[];
};

export type EnginePhase =
  | "idle"
  | "downloading"
  | "verifying"
  | "completed"
  | "error";

export type EngineEvent =
  | { type: "progress"; bytesDone: number; currentFile: string; index: number }
  | { type: "phase"; phase: EnginePhase }
  | { type: "error"; message: string };

/** Presigns come in batches; the schema caps a request at 50 keys. */
const PRESIGN_BATCH = 50;
/** Re-presign this far before expiry rather than waiting for a 403. */
const REFRESH_MARGIN_MS = 120_000;

export function supportsDirectoryPicker(): boolean {
  return typeof window !== "undefined" && typeof window.showDirectoryPicker === "function";
}

async function presign(
  deliveryId: string,
  keys: string[],
  token: string | undefined,
  signal: AbortSignal,
): Promise<{ urls: Map<string, string>; expiresAtMs: number }> {
  const res = await fetch("/api/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ deliveryId, keys, token }),
    signal,
  });
  const data = (await res.json().catch(() => null)) as {
    urls?: { key: string; url: string }[];
    expiresAtMs?: number;
    error?: string;
  } | null;

  if (!res.ok || !data?.urls) {
    throw new Error(data?.error ?? "Could not get download links.");
  }
  return {
    urls: new Map(data.urls.map((u) => [u.key, u.url])),
    expiresAtMs: data.expiresAtMs ?? Date.now() + 300_000,
  };
}

/** Walks (and creates) the folder chain, returning a handle for the leaf file. */
async function fileHandleFor(
  root: FileSystemDirectoryHandle,
  path: string[],
): Promise<FileSystemFileHandle> {
  let dir = root;
  for (const segment of path.slice(0, -1)) {
    dir = await dir.getDirectoryHandle(segment, { create: true });
  }
  return dir.getFileHandle(path[path.length - 1], { create: true });
}

/**
 * Streams a delivery to disk as a folder tree.
 *
 * DCPs are flat objects in the bucket but must land as a valid directory
 * structure, so every file is written at its own relative path — never zipped,
 * never flattened.
 */
export async function runDownload(opts: {
  deliveryId: string;
  token?: string;
  targets: DownloadTarget[];
  dir: FileSystemDirectoryHandle;
  signal: AbortSignal;
  /** Bytes already written in a previous run, so resumed totals stay honest. */
  startBytes?: number;
  emit: (event: EngineEvent) => void;
}): Promise<void> {
  const { deliveryId, token, targets, dir, signal, emit } = opts;
  let bytesDone = opts.startBytes ?? 0;

  emit({ type: "phase", phase: "downloading" });

  for (let start = 0; start < targets.length; start += PRESIGN_BATCH) {
    const batch = targets.slice(start, start + PRESIGN_BATCH);
    let signed = await presign(
      deliveryId,
      batch.map((t) => t.key),
      token,
      signal,
    );

    for (let i = 0; i < batch.length; i++) {
      if (signal.aborted) throw new Error("Download canceled.");

      const target = batch[i];
      const name = target.path.join("/");
      emit({
        type: "progress",
        bytesDone,
        currentFile: name,
        index: start + i,
      });

      // A large package outlives a single presign, so refresh on the clock.
      if (Date.now() > signed.expiresAtMs - REFRESH_MARGIN_MS) {
        signed = await presign(
          deliveryId,
          batch.slice(i).map((t) => t.key),
          token,
          signal,
        );
      }

      let url = signed.urls.get(target.key);
      if (!url) throw new Error(`No download link for ${name}.`);

      let res = await fetch(url, { signal });
      if (res.status === 403) {
        // Belt and braces: a clock we disagree with, or a URL that aged out
        // between batches. One silent re-presign, then it's a real error.
        const fresh = await presign(deliveryId, [target.key], token, signal);
        url = fresh.urls.get(target.key);
        if (!url) throw new Error(`No download link for ${name}.`);
        res = await fetch(url, { signal });
      }
      if (!res.ok || !res.body) {
        throw new Error(`Could not download ${name} (${res.status}).`);
      }

      const handle = await fileHandleFor(dir, target.path);
      const writable = await handle.createWritable();
      const reader = res.body.getReader();

      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          await writable.write(value);
          bytesDone += value.byteLength;
          emit({
            type: "progress",
            bytesDone,
            currentFile: name,
            index: start + i,
          });
        }
        await writable.close();
      } catch (err) {
        await writable.abort().catch(() => undefined);
        throw err;
      }
    }
  }

  // Size check only. Verifying PKL hashes needs a streaming SHA-1 the platform
  // doesn't provide, so this deliberately claims no more than it does.
  emit({ type: "phase", phase: "verifying" });
  for (const target of targets) {
    if (signal.aborted) throw new Error("Download canceled.");
    const handle = await fileHandleFor(dir, target.path);
    const file = await handle.getFile();
    if (file.size !== target.size) {
      throw new Error(
        `${target.path.join("/")} is ${file.size} bytes, expected ${target.size}.`,
      );
    }
  }

  emit({ type: "phase", phase: "completed" });
}

/** Fallback for browsers without a directory picker — one file at a time. */
export async function downloadSingle(opts: {
  deliveryId: string;
  token?: string;
  key: string;
  filename: string;
}): Promise<void> {
  const controller = new AbortController();
  const { urls } = await presign(
    opts.deliveryId,
    [opts.key],
    opts.token,
    controller.signal,
  );
  const url = urls.get(opts.key);
  if (!url) throw new Error("Could not get a download link.");

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = opts.filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}
