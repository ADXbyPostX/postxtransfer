import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { getSession, handler, HttpError } from "@/lib/auth/session";
import { ProgressBody, badRequest } from "@/lib/schemas";
import { resolveShareToken } from "@/lib/data/links";

/**
 * Records how far a recipient has got.
 *
 * Only ever touches the recipient document, and only these fields — delivery
 * content is immutable, so no amount of progress reporting can disturb what
 * was sent or what another recipient has already pulled down.
 */
export const POST = handler(async (request) => {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");

  const parsed = ProgressBody.safeParse(await request.json());
  if (!parsed.success) return badRequest(parsed.error);
  const { deliveryId, status, progress, bytesDone, currentFile, error } =
    parsed.data;

  let recipientId: string;

  if (token) {
    const link = await resolveShareToken(token);
    if (!link || link.deliveryId !== deliveryId) {
      throw new HttpError(403, "This link has expired or was revoked.");
    }
    recipientId = link.recipientId;
  } else {
    const session = await getSession();
    if (!session?.clientId) throw new HttpError(401, "Not signed in.");
    recipientId = session.clientId;
  }

  const ref = db()
    .collection("deliveries")
    .doc(deliveryId)
    .collection("recipients")
    .doc(recipientId);

  const snap = await ref.get();
  if (!snap.exists) throw new HttpError(403, "Not a recipient of this delivery.");

  await ref.set(
    {
      status,
      progress,
      bytesDone,
      currentFile: currentFile ?? FieldValue.delete(),
      error: error ?? FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    // merge, always: a full overwrite here would drop kind/clientId/expiresAt
    // and quietly detach the row from its recipient.
    { merge: true },
  );

  return Response.json({ ok: true });
});
