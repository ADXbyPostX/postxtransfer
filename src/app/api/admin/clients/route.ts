import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { handler, requireApiRole } from "@/lib/auth/session";
import { CreateClientBody, badRequest } from "@/lib/schemas";
import { issueKey } from "@/lib/data/keys";
import { newId } from "@/lib/tokens";

export const POST = handler(async (request) => {
  const session = await requireApiRole("admin");

  const parsed = CreateClientBody.safeParse(await request.json());
  if (!parsed.success) return badRequest(parsed.error);
  const { name, contactEmail, notes, withKey } = parsed.data;

  const clientId = newId("cl");
  await db()
    .collection("clients")
    .doc(clientId)
    .set({
      name,
      contactEmail,
      status: "active",
      notes,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: session.uid,
    });

  // The usual flow mints the key in the same step, so the admin leaves the
  // dialog with something to send.
  const key = withKey
    ? await issueKey({ clientId, createdBy: session.uid, expiresInDays: 7 })
    : null;

  return Response.json({ clientId, key: key?.key ?? null });
});
