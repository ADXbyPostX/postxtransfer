"use client";

import { useCallback, useRef, useState } from "react";
import type { ComposeAsset } from "@/lib/compose";

export type PendingFile = { file: File; relpath: string };

export type UploadProgress = {
  status: "idle" | "uploading" | "done" | "error";
  uploadedBytes: number;
  totalBytes: number;
  fileIndex: number;
  fileCount: number;
  currentFile?: string;
  error?: string;
};

const IDLE: UploadProgress = {
  status: "idle",
  uploadedBytes: 0,
  totalBytes: 0,
  fileIndex: 0,
  fileCount: 0,
};

const PART_CONCURRENCY = 4;
const PART_ATTEMPTS = 3;

async function postJson<T>(url: string, body: unknown, signal?: AbortSignal) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const data = (await res.json().catch(() => null)) as
    | (T & { error?: string })
    | null;
  if (!res.ok || !data) {
    throw new Error(data?.error ?? "Upload request failed.");
  }
  return data;
}

/**
 * Browser → S3 multipart upload.
 *
 * Parts are retried individually, so a dropped connection costs one part rather
 * than the whole file. Cross-session resume is not here: the uploadId and part
 * list live in this hook, so closing the tab abandons the upload (the bucket's
 * incomplete-multipart lifecycle rule cleans it up).
 */
export function useMultipartUpload() {
  const [progress, setProgress] = useState<UploadProgress>(IDLE);
  const abortRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setProgress(IDLE);
  }, []);

  const reset = useCallback(() => setProgress(IDLE), []);

  const upload = useCallback(
    async (files: PendingFile[], batchId: string): Promise<ComposeAsset[]> => {
      const controller = new AbortController();
      abortRef.current = controller;
      const { signal } = controller;

      const totalBytes = files.reduce((sum, f) => sum + f.file.size, 0);
      let uploadedBytes = 0;

      setProgress({
        status: "uploading",
        uploadedBytes: 0,
        totalBytes,
        fileIndex: 0,
        fileCount: files.length,
        currentFile: files[0]?.relpath,
      });

      const assets: ComposeAsset[] = [];

      try {
        for (let i = 0; i < files.length; i++) {
          const { file, relpath } = files[i];
          setProgress((p) => ({
            ...p,
            fileIndex: i,
            currentFile: relpath,
          }));

          const { key, uploadId, partSize } = await postJson<{
            key: string;
            uploadId: string;
            partSize: number;
          }>(
            "/api/admin/uploads",
            {
              batchId,
              relpath,
              size: file.size,
              contentType: file.type || undefined,
            },
            signal,
          );

          const partCount = Math.max(1, Math.ceil(file.size / partSize));
          const parts: { PartNumber: number; ETag: string }[] = [];

          try {
            // Presign in batches so a 10k-part upload doesn't need one huge
            // request, and so URLs stay fresh for later parts.
            for (let start = 1; start <= partCount; start += 100) {
              const numbers = Array.from(
                { length: Math.min(100, partCount - start + 1) },
                (_, n) => start + n,
              );
              const { urls } = await postJson<{
                urls: { partNumber: number; url: string }[];
              }>(
                "/api/admin/uploads/parts",
                { key, uploadId, partNumbers: numbers },
                signal,
              );

              let cursor = 0;
              const workers = Array.from(
                { length: Math.min(PART_CONCURRENCY, urls.length) },
                async () => {
                  for (;;) {
                    const index = cursor++;
                    if (index >= urls.length) return;
                    const { partNumber, url } = urls[index];

                    const from = (partNumber - 1) * partSize;
                    const blob = file.slice(from, Math.min(from + partSize, file.size));

                    let etag: string | null = null;
                    for (let attempt = 1; attempt <= PART_ATTEMPTS; attempt++) {
                      try {
                        const res = await fetch(url, {
                          method: "PUT",
                          body: blob,
                          signal,
                        });
                        if (!res.ok) throw new Error(`Part ${partNumber} failed.`);
                        etag = res.headers.get("ETag");
                        if (!etag) {
                          // The bucket's CORS config must expose ETag or the
                          // upload can never be completed — say so plainly.
                          throw new Error(
                            "S3 did not return an ETag. Add ETag to the bucket's CORS ExposeHeaders.",
                          );
                        }
                        break;
                      } catch (err) {
                        if (signal.aborted) throw err;
                        if (attempt === PART_ATTEMPTS) throw err;
                        await new Promise((r) => setTimeout(r, 400 * attempt));
                      }
                    }

                    parts.push({ PartNumber: partNumber, ETag: etag as string });
                    uploadedBytes += blob.size;
                    setProgress((p) => ({ ...p, uploadedBytes }));
                  }
                },
              );

              await Promise.all(workers);
            }

            await postJson(
              "/api/admin/uploads/complete",
              { key, uploadId, parts },
              signal,
            );
          } catch (err) {
            // Leave no half-written object holding storage.
            await postJson("/api/admin/uploads/abort", { key, uploadId }).catch(
              () => undefined,
            );
            throw err;
          }

          assets.push({ key, size: file.size, relpath });
        }

        setProgress({
          status: "done",
          uploadedBytes: totalBytes,
          totalBytes,
          fileIndex: files.length,
          fileCount: files.length,
        });
        return assets;
      } catch (err) {
        const message =
          signal.aborted
            ? "Upload canceled."
            : err instanceof Error
              ? err.message
              : "Upload failed.";
        setProgress((p) => ({ ...p, status: "error", error: message }));
        throw new Error(message);
      } finally {
        abortRef.current = null;
      }
    },
    [],
  );

  return { progress, upload, cancel, reset };
}
