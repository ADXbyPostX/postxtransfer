import { handler, requireApiRole, HttpError } from "@/lib/auth/session";
import { completeMultipart } from "@/lib/s3";
import { CompleteUploadBody, badRequest } from "@/lib/schemas";

export const POST = handler(async (request) => {
  await requireApiRole("admin");

  const parsed = CompleteUploadBody.safeParse(await request.json());
  if (!parsed.success) return badRequest(parsed.error);
  const { key, uploadId, parts } = parsed.data;

  if (!key.startsWith("uploads/")) {
    throw new HttpError(400, "Uploads must stay under the uploads/ prefix.");
  }

  await completeMultipart(key, uploadId, parts);
  return Response.json({ ok: true, key });
});
