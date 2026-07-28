"use client";

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Check,
  Download,
  FolderOpen,
  Info,
  TriangleAlert,
  X,
} from "lucide-react";
import { Button } from "./Button";
import { Progress } from "./Progress";
import { formatBytes } from "@/lib/format";
import {
  downloadSingle,
  runDownload,
  supportsDirectoryPicker,
  type DownloadTarget,
  type EnginePhase,
} from "@/lib/download-engine";
import type { Transfer, TransferItem } from "@/lib/types";

/** How often progress is pushed to the server while a transfer runs. */
const REPORT_EVERY_MS = 3_000;

function basename(target: { relpath?: string; key: string }): string {
  return target.relpath ?? target.key.split("/").pop() ?? target.key;
}

/**
 * A DCP or PXP keeps its own folder; loose files land directly in whatever
 * destination the user picked, which is what they expect from a file transfer.
 */
function targetsFor(items: TransferItem[]): DownloadTarget[] {
  return items.flatMap((item) =>
    item.assets.map((asset) => {
      const rel = basename(asset).split("/");
      return {
        key: asset.key,
        size: asset.size,
        path: item.type === "file" ? rel : [item.name, ...rel],
      };
    }),
  );
}

function formatEta(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  if (seconds < 60) return `${Math.ceil(seconds)}s left`;
  const m = Math.round(seconds / 60);
  return m < 60 ? `${m} min left` : `${Math.round(m / 60)} h left`;
}

export function DownloadPanel({
  transfer,
  token,
  disabled = false,
}: {
  transfer: Transfer;
  /** Set on the guest page — the share token stands in for a session. */
  token?: string;
  disabled?: boolean;
}) {
  const total = transfer.totals.bytes;
  const reduceMotion = useReducedMotion();
  const targets = useMemo(() => targetsFor(transfer.items), [transfer.items]);

  const [phase, setPhase] = useState<EnginePhase>(
    transfer.status === "completed" ? "completed" : "idle",
  );
  const [done, setDone] = useState(
    transfer.progress ? Math.round((transfer.progress / 100) * total) : 0,
  );
  const [currentFile, setCurrentFile] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [dirName, setDirName] = useState<string | null>(null);
  /** Bytes per second, measured as the transfer runs. */
  const [rate, setRate] = useState(0);

  const abortRef = useRef<AbortController | null>(null);
  const startedAt = useRef(0);
  const lastReport = useRef(0);

  // Assume support while rendering on the server, then settle to the truth on
  // the client — an effect here would flash the wrong panel on first paint.
  const supported = useSyncExternalStore(
    useCallback(() => () => {}, []),
    supportsDirectoryPicker,
    () => true,
  );

  const report = useCallback(
    async (
      status: Transfer["status"],
      progress: number,
      bytesDone: number,
      file?: string,
      message?: string,
    ) => {
      const url = token
        ? `/api/progress?token=${encodeURIComponent(token)}`
        : "/api/progress";
      await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliveryId: transfer.id,
          status,
          progress,
          bytesDone,
          currentFile: file,
          error: message,
        }),
        keepalive: true,
      }).catch(() => undefined);
    },
    [transfer.id, token],
  );

  async function start() {
    if (phase === "downloading" || phase === "verifying" || disabled) return;

    let dir: FileSystemDirectoryHandle;
    try {
      dir = await window.showDirectoryPicker!({ mode: "readwrite" });
    } catch {
      // The picker throws on cancel; that isn't an error worth showing.
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setDirName(dir.name);
    setError(null);
    setDone(0);
    startedAt.current = Date.now();
    lastReport.current = 0;

    try {
      await runDownload({
        deliveryId: transfer.id,
        token,
        targets,
        dir,
        signal: controller.signal,
        emit: (event) => {
          if (event.type === "progress") {
            setDone(event.bytesDone);
            setCurrentFile(event.currentFile);

            const now = Date.now();
            const elapsed = (now - startedAt.current) / 1000;
            if (elapsed > 1) setRate(event.bytesDone / elapsed);

            if (now - lastReport.current > REPORT_EVERY_MS) {
              lastReport.current = now;
              void report(
                "downloading",
                total > 0 ? (event.bytesDone / total) * 100 : 0,
                event.bytesDone,
                event.currentFile,
              );
            }
          } else if (event.type === "phase") {
            setPhase(event.phase);
            if (event.phase === "verifying") void report("verifying", 100, total);
            if (event.phase === "completed") void report("completed", 100, total);
          }
        },
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "The download failed.";
      const canceled = controller.signal.aborted;
      setPhase("error");
      setError(message);
      void report(
        canceled ? "canceled" : "error",
        total > 0 ? (done / total) * 100 : 0,
        done,
        undefined,
        canceled ? undefined : message,
      );
    } finally {
      abortRef.current = null;
    }
  }

  function cancel() {
    abortRef.current?.abort();
  }

  const pct = total > 0 ? Math.min(100, (done / total) * 100) : 0;
  const speed = phase === "downloading" ? rate : 0;
  const eta = speed > 0 ? formatEta((total - done) / speed) : "—";
  const running = phase === "downloading" || phase === "verifying";
  const showProgress = running || phase === "error";

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex min-w-0 items-center gap-4">
          <span className="hidden size-11 shrink-0 place-items-center rounded-lg border border-line bg-raised sm:grid">
            <FolderOpen aria-hidden="true" className="size-5 text-muted" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-fg">
              {formatBytes(total)}
              <span className="font-normal text-faint"> · </span>
              <span className="font-normal text-muted">
                {transfer.totals.count} files
              </span>
            </p>
            <p className="mt-1 truncate text-xs text-faint">
              {dirName
                ? `Writing to ${dirName}`
                : "You'll be asked to choose a destination folder."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {phase === "completed" ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-ok/25 bg-ok/10 px-3 py-1.5 text-xs font-medium text-ok">
              <Check aria-hidden="true" className="size-3.5" />
              Downloaded
            </span>
          ) : running ? (
            <Button variant="secondary" onClick={cancel}>
              <X aria-hidden="true" className="size-4" />
              Cancel
            </Button>
          ) : (
            <Button size="lg" onClick={start} disabled={disabled || !supported}>
              <Download aria-hidden="true" className="size-4" />
              {phase === "error" ? "Try again" : "Download"}
            </Button>
          )}
        </div>
      </div>

      {!supported ? (
        <div className="border-t border-line p-5">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
            <Info aria-hidden="true" className="mt-px size-3.5 shrink-0 text-warn" />
            This browser can’t write folders to disk, so a package can’t be
            rebuilt automatically. Use Chrome or Edge for full deliveries, or
            download files one at a time below.
          </p>
          <ul className="mt-3 grid max-h-64 gap-1 overflow-y-auto">
            {targets.map((t) => (
              <li key={t.key} className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    downloadSingle({
                      deliveryId: transfer.id,
                      token,
                      key: t.key,
                      filename: t.path[t.path.length - 1],
                    }).catch((err: unknown) =>
                      setError(
                        err instanceof Error ? err.message : "Download failed.",
                      ),
                    )
                  }
                  className="min-w-0 flex-1 cursor-pointer truncate rounded-md px-2 py-1.5 text-left font-mono text-xs text-muted transition-colors duration-200 hover:bg-raised hover:text-fg"
                >
                  {t.path.join("/")}
                </button>
                <span className="shrink-0 text-xs tabular-nums text-faint">
                  {formatBytes(t.size)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <AnimatePresence initial={false}>
        {showProgress && (
          <motion.div
            key="progress"
            initial={reduceMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduceMotion ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="border-t border-line p-5">
              <Progress
                value={pct}
                tone={
                  phase === "error"
                    ? "danger"
                    : phase === "verifying"
                      ? "warn"
                      : "active"
                }
                animated={running}
                label="Download progress"
                className="h-2"
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="tabular-nums text-muted">
                  {formatBytes(done)} of {formatBytes(total)}
                  <span className="text-faint"> · </span>
                  {Math.round(pct)}%
                  {phase === "downloading" && speed > 0 ? (
                    <>
                      <span className="text-faint"> · </span>
                      {formatBytes(speed)}/s
                      <span className="text-faint"> · </span>
                      {eta}
                    </>
                  ) : null}
                </span>
                <span className="truncate font-mono text-faint">
                  {phase === "verifying" ? "Checking file sizes" : currentFile}
                </span>
              </div>

              {phase === "error" && error ? (
                <p className="mt-3 inline-flex items-start gap-2 text-xs leading-relaxed text-muted">
                  <TriangleAlert
                    aria-hidden="true"
                    className="mt-px size-3.5 shrink-0 text-danger"
                  />
                  {error} Choosing the same folder again will overwrite what was
                  already written.
                </p>
              ) : null}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
