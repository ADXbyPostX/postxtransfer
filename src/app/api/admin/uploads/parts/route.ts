import { handler, requireApiRole, HttpError } from "@/lib/auth/session";
import { presignParts } from "@/lib/s3";
import { PresignPartsBody, badRequest } from "@/lib/schemas";

export const POST = handler(async (request) => {
  await requireApiRole("admin");

  const parsed = PresignPartsBody.safeParse(await request.json());
  if (!parsed.success) return badRequest(parsed.error);
  const { key, uploadId, partNumbers } = parsed.data;

  if (!key.startsWith("uploads/")) {
    throw new HttpError(400, "Uploads must stay under the uploads/ prefix.");
  }

  return Response.json({ urls: await presignParts(key, uploadId, partNumbers) });
});
