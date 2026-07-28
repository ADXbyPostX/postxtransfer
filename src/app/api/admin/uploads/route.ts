import { handler, requireApiRole, HttpError } from "@/lib/auth/session";
import { createMultipart, partSizeFor } from "@/lib/s3";
import { CreateUploadBody, badRequest } from "@/lib/schemas";

/** Rejects anything that would escape the batch folder or hide a path. */
function safeRelpath(relpath: string): string {
  const cleaned = relpath.replace(/\\/g, "/").replace(/^\/+/, "");
  const parts = cleaned.split("/");
  if (parts.some((p) => p === "" || p === "." || p === "..")) {
    throw new HttpError(400, "Invalid file path.");
  }
  return parts.join("/");
}

export const POST = handler(async (request) => {
  await requireApiRole("admin");

  const parsed = CreateUploadBody.safeParse(await request.json());
  if (!parsed.success) return badRequest(parsed.error);
  const { batchId, size, contentType } = parsed.data;

  if (!/^[A-Za-z0-9_-]{6,64}$/.test(batchId)) {
    throw new HttpError(400, "Invalid batch id.");
  }

  // Uploads land in their own prefix so a bucket lifecycle rule can sweep
  // abandoned multiparts without touching delivered content.
  const key = `uploads/${batchId}/${safeRelpath(parsed.data.relpath)}`;
  const uploadId = await createMultipart(key, contentType);

  return Response.json({ key, uploadId, partSize: partSizeFor(size) });
});
