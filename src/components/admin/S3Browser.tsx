"use client";

import { useEffect, useState } from "react";
import {
  ChevronRight,
  File as FileIcon,
  Folder,
  FolderOpen,
  Loader2,
  Plus,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/Button";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  folderName,
  inferItemType,
  relpathFor,
  type ComposeItem,
} from "@/lib/compose";

type Listing = {
  prefix: string;
  folders: string[];
  files: { key: string; size: number }[];
};

/** Browses content already in the bucket — the fast path when the pipeline has
 *  already put a DCP there and nothing needs re-uploading. */
export function S3Browser({
  onAdd,
  selectedPrefixes,
}: {
  onAdd: (item: ComposeItem) => void;
  selectedPrefixes: Set<string>;
}) {
  const [prefix, setPrefix] = useState("");
  const [listing, setListing] = useState<Listing | null>(null);
  const [failure, setFailure] = useState<{ prefix: string; message: string } | null>(
    null,
  );
  const [reloads, setReloads] = useState(0);
  const [adding, setAdding] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);

  // Both results carry the prefix they belong to, so "still loading" is derived
  // rather than a third piece of state that can fall out of sync.
  const current = listing?.prefix === prefix ? listing : null;
  const error = failure?.prefix === prefix ? failure.message : null;
  const loading = !current && !error;

  useEffect(() => {
    const controller = new AbortController();

    fetch(`/api/admin/s3/list?prefix=${encodeURIComponent(prefix)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as
          | (Listing & { error?: string })
          | null;
        if (!res.ok || !data) {
          throw new Error(data?.error ?? "Could not read the bucket.");
        }
        setListing({
          prefix,
          folders: data.folders ?? [],
          files: data.files ?? [],
        });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setFailure({
          prefix,
          message:
            err instanceof Error ? err.message : "Could not read the bucket.",
        });
      });

    return () => controller.abort();
  }, [prefix, reloads]);

  async function addFolder(folderPrefix: string) {
    if (adding) return;
    setAdding(folderPrefix);
    setAddError(null);
    try {
      // The one-level listing doesn't know what's nested, so resolve the whole
      // tree before adding — a DCP is every object under its prefix.
      const res = await fetch(
        `/api/admin/s3/list?deep=1&prefix=${encodeURIComponent(folderPrefix)}`,
      );
      const data = (await res.json().catch(() => null)) as {
        files?: { key: string; size: number }[];
        error?: string;
      } | null;
      if (!res.ok || !data?.files) {
        throw new Error(data?.error ?? "Could not read that folder.");
      }
      if (data.files.length === 0) throw new Error("That folder is empty.");

      onAdd({
        id: `bucket:${folderPrefix}`,
        type: inferItemType(
          folderPrefix,
          data.files.map((f) => f.key),
        ),
        name: folderName(folderPrefix),
        keyPrefix: folderPrefix,
        origin: "bucket",
        assets: data.files.map((f) => ({
          key: f.key,
          size: f.size,
          relpath: relpathFor(f.key, folderPrefix),
        })),
      });
    } catch (err) {
      setAddError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setAdding(null);
    }
  }

  function addFile(file: { key: string; size: number }) {
    const name = file.key.split("/").pop() ?? file.key;
    onAdd({
      id: `bucket:${file.key}`,
      type: "file",
      name,
      // The exact key, not its folder: presign authorization treats a
      // slash-terminated prefix as "everything beneath", and a lone file must
      // not drag its siblings along with it.
      keyPrefix: file.key,
      origin: "bucket",
      assets: [{ key: file.key, size: file.size, relpath: name }],
    });
  }

  const crumbs = prefix.split("/").filter(Boolean);
  const message = error ?? addError;

  return (
    <div className="rounded-xl border border-line bg-surface shadow-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
        <nav
          aria-label="Bucket path"
          className="flex min-w-0 flex-wrap items-center gap-1"
        >
          <button
            type="button"
            onClick={() => setPrefix("")}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs text-muted transition-colors duration-200 hover:bg-raised hover:text-fg"
          >
            <FolderOpen aria-hidden="true" className="size-3.5" />
            Bucket
          </button>
          {crumbs.map((crumb, i) => (
            <span key={crumb + i} className="flex items-center gap-1">
              <ChevronRight aria-hidden="true" className="size-3 text-faint" />
              <button
                type="button"
                onClick={() => setPrefix(`${crumbs.slice(0, i + 1).join("/")}/`)}
                className="inline-flex min-h-9 cursor-pointer items-center rounded-md px-2 font-mono text-xs text-muted transition-colors duration-200 hover:bg-raised hover:text-fg"
              >
                {crumb}
              </button>
            </span>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => {
            setListing(null);
            setFailure(null);
            setReloads((n) => n + 1);
          }}
          aria-label="Refresh"
          className="ml-auto grid size-9 cursor-pointer place-items-center rounded-md text-muted transition-colors duration-200 hover:bg-raised hover:text-fg"
        >
          <RefreshCw
            aria-hidden="true"
            className={cn("size-3.5", loading && "animate-spin")}
          />
        </button>
      </div>

      {message ? (
        <p
          role="alert"
          className="flex items-start gap-2 border-b border-line bg-danger/10 px-4 py-3 text-xs text-danger"
        >
          <TriangleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0" />
          {message}
        </p>
      ) : null}

      {loading ? (
        <p className="flex items-center gap-2 px-4 py-8 text-xs text-faint">
          <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
          Reading bucket…
        </p>
      ) : null}

      {current && current.folders.length === 0 && current.files.length === 0 ? (
        <p className="px-4 py-8 text-center text-xs text-faint">
          Nothing here yet.
        </p>
      ) : null}

      <ul className="max-h-96 overflow-y-auto">
        {current?.folders.map((f) => {
          const selected = selectedPrefixes.has(f);
          return (
            <li
              key={f}
              className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0"
            >
              <button
                type="button"
                onClick={() => setPrefix(f)}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
              >
                <Folder aria-hidden="true" className="size-4 shrink-0 text-muted" />
                <span className="min-w-0 truncate font-mono text-xs text-fg">
                  {folderName(f)}
                </span>
              </button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => void addFolder(f)}
                disabled={selected || adding !== null}
                className="shrink-0"
              >
                {adding === f ? (
                  <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                ) : (
                  <Plus aria-hidden="true" className="size-3.5" />
                )}
                {selected ? "Added" : "Add"}
              </Button>
            </li>
          );
        })}

        {current?.files.map((file) => {
          const selected = selectedPrefixes.has(file.key);
          return (
            <li
              key={file.key}
              className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0"
            >
              <FileIcon aria-hidden="true" className="size-4 shrink-0 text-faint" />
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted">
                {file.key.split("/").pop()}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-faint">
                {formatBytes(file.size)}
              </span>
              <Button
                type="button"
                variant="ghost"
                onClick={() => addFile(file)}
                disabled={selected}
                className="shrink-0"
              >
                <Plus aria-hidden="true" className="size-3.5" />
                {selected ? "Added" : "Add"}
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
