import { handler, requireApiRole, HttpError } from "@/lib/auth/session";
import { abortMultipart } from "@/lib/s3";
import { AbortUploadBody, badRequest } from "@/lib/schemas";

export const POST = handler(async (request) => {
  await requireApiRole("admin");

  const parsed = AbortUploadBody.safeParse(await request.json());
  if (!parsed.success) return badRequest(parsed.error);
  const { key, uploadId } = parsed.data;

  if (!key.startsWith("uploads/")) {
    throw new HttpError(400, "Uploads must stay under the uploads/ prefix.");
  }

  await abortMultipart(key, uploadId);
  return Response.json({ ok: true });
});
