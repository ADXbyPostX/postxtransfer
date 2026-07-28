import { db } from "@/lib/firebase/admin";
import { handler, requireApiRole, HttpError } from "@/lib/auth/session";
import { CreateKeyBody, badRequest } from "@/lib/schemas";
import { issueKey } from "@/lib/data/keys";

export const POST = handler(async (request) => {
  const session = await requireApiRole("admin");

  const parsed = CreateKeyBody.safeParse(await request.json());
  if (!parsed.success) return badRequest(parsed.error);
  const { clientId, expiresInDays, lockedToEmail } = parsed.data;

  const client = await db().collection("clients").doc(clientId).get();
  if (!client.exists) throw new HttpError(404, "No such client.");
  if (client.data()?.status !== "active") {
    throw new HttpError(409, "That client is disabled.");
  }

  const { key } = await issueKey({
    clientId,
    createdBy: session.uid,
    expiresInDays,
    lockedToEmail,
  });

  return Response.json({ key });
});
