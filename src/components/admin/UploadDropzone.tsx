"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FolderUp, TriangleAlert, Upload, X } from "lucide-react";
import { Button } from "@/components/Button";
import { Progress } from "@/components/Progress";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/cn";
import { inferItemType, type ComposeItem } from "@/lib/compose";
import { useMultipartUpload, type PendingFile } from "@/lib/useMultipartUpload";

/** Folder picks arrive with a relative path; plain file picks don't. */
function relpathOf(file: File): string {
  const rel = (file as File & { webkitRelativePath?: string })
    .webkitRelativePath;
  return rel && rel.length > 0 ? rel : file.name;
}

/** Splits a selection into one group per top-level folder, plus loose files. */
function group(files: File[]): { name: string | null; files: PendingFile[] }[] {
  const folders = new Map<string, PendingFile[]>();
  const loose: PendingFile[] = [];

  for (const file of files) {
    const rel = relpathOf(file);
    const slash = rel.indexOf("/");
    if (slash === -1) {
      loose.push({ file, relpath: rel });
      continue;
    }
    const top = rel.slice(0, slash);
    const rest = rel.slice(slash + 1);
    const bucket = folders.get(top) ?? [];
    bucket.push({ file, relpath: rest });
    folders.set(top, bucket);
  }

  return [
    ...[...folders.entries()].map(([name, f]) => ({ name, files: f })),
    ...loose.map((f) => ({ name: null, files: [f] })),
  ];
}

export function UploadDropzone({
  onAdd,
}: {
  onAdd: (item: ComposeItem) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const dirRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [staged, setStaged] = useState<File[]>([]);
  const { progress, upload, cancel, reset } = useMultipartUpload();

  // React has no typed prop for directory pickers; set the attributes directly.
  useEffect(() => {
    const el = dirRef.current;
    if (!el) return;
    el.setAttribute("webkitdirectory", "");
    el.setAttribute("directory", "");
  }, []);

  const groups = useMemo(() => group(staged), [staged]);
  const stagedBytes = staged.reduce((sum, f) => sum + f.size, 0);
  const busy = progress.status === "uploading";

  function stage(list: FileList | null) {
    if (!list) return;
    reset();
    setStaged(Array.from(list));
  }

  async function startUpload() {
    if (busy || staged.length === 0) return;
    const batchId = crypto.randomUUID();

    try {
      for (const g of groups) {
        const assets = await upload(g.files, batchId);
        const name = g.name ?? g.files[0].relpath;
        onAdd({
          id: `upload:${batchId}:${name}`,
          type: g.name
            ? inferItemType("", g.files.map((f) => f.relpath))
            : "file",
          name,
          // Folders authorize everything beneath them; a loose file authorizes
          // only itself, so it points at its exact key.
          keyPrefix: g.name
            ? `uploads/${batchId}/${g.name}/`
            : assets[0].key,
          origin: "upload",
          assets,
        });
      }
      setStaged([]);
    } catch {
      // The hook already surfaced the message in `progress.error`.
    }
  }

  return (
    <div className="grid gap-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          stage(e.dataTransfer.files);
        }}
        className={cn(
          "grid place-items-center rounded-xl border border-dashed px-6 py-10 text-center transition-colors duration-200",
          dragging
            ? "border-accent bg-accent/5"
            : "border-line-strong bg-surface/50",
        )}
      >
        <span className="grid size-11 place-items-center rounded-lg border border-line bg-raised">
          <Upload aria-hidden="true" className="size-5 text-faint" />
        </span>
        <p className="mt-4 text-sm font-medium text-fg">
          Drop files here, or choose from your machine
        </p>
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted">
          Pick a DCP folder to keep its structure. Uploads run while this tab
          stays open.
        </p>

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => dirRef.current?.click()}
            disabled={busy}
          >
            <FolderUp aria-hidden="true" className="size-4" />
            Choose folder
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
          >
            Choose files
          </Button>
        </div>

        <input
          ref={dirRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => stage(e.target.files)}
        />
        <input
          ref={fileRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => stage(e.target.files)}
        />
      </div>

      {staged.length > 0 && !busy ? (
        <div className="rounded-lg border border-line bg-surface px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted">
              <span className="font-medium text-fg">
                {groups.length} {groups.length === 1 ? "package" : "packages"}
              </span>{" "}
              · {staged.length} files · {formatBytes(stagedBytes)}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStaged([])}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs text-muted transition-colors duration-200 hover:bg-raised hover:text-fg"
              >
                <X aria-hidden="true" className="size-3.5" />
                Clear
              </button>
              <Button type="button" onClick={startUpload}>
                <Upload aria-hidden="true" className="size-4" />
                Upload
              </Button>
            </div>
          </div>
          <ul className="mt-3 grid gap-1">
            {groups.slice(0, 6).map((g) => (
              <li
                key={g.name ?? g.files[0].relpath}
                className="truncate font-mono text-[11px] text-faint"
              >
                {g.name ? `${g.name}/ · ${g.files.length} files` : g.files[0].relpath}
              </li>
            ))}
            {groups.length > 6 ? (
              <li className="text-[11px] text-faint">
                and {groups.length - 6} more
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}

      {busy ? (
        <div className="rounded-lg border border-line bg-surface px-4 py-3">
          <Progress
            value={
              progress.totalBytes > 0
                ? (progress.uploadedBytes / progress.totalBytes) * 100
                : 0
            }
            tone="active"
            animated
            label="Upload progress"
            className="h-2"
          />
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="tabular-nums text-muted">
              {formatBytes(progress.uploadedBytes)} of{" "}
              {formatBytes(progress.totalBytes)}
              <span className="text-faint"> · </span>
              file {progress.fileIndex + 1} of {progress.fileCount}
            </span>
            <button
              type="button"
              onClick={cancel}
              className="cursor-pointer text-xs text-muted underline-offset-4 transition-colors duration-200 hover:text-danger hover:underline"
            >
              Cancel
            </button>
          </div>
          <p className="mt-1.5 truncate font-mono text-[11px] text-faint">
            {progress.currentFile}
          </p>
        </div>
      ) : null}

      {progress.status === "error" && progress.error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-md border border-danger/25 bg-danger/10 px-3 py-2.5 text-xs leading-relaxed text-danger"
        >
          <TriangleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0" />
          {progress.error}
        </p>
      ) : null}
    </div>
  );
}
