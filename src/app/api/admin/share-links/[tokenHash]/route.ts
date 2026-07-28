import { db } from "@/lib/firebase/admin";
import { handler, requireApiRole, HttpError } from "@/lib/auth/session";
import { revokeShareLink } from "@/lib/data/links";

export const DELETE = handler(async (_request, ctx) => {
  await requireApiRole("admin");

  const params = await ctx.params;
  const tokenHash = params?.tokenHash;
  if (!tokenHash) throw new HttpError(400, "Missing link.");

  const snap = await db().collection("shareLinks").doc(tokenHash).get();
  if (!snap.exists) throw new HttpError(404, "No such link.");

  // Already-issued download URLs stay valid until they expire on S3's clock —
  // guest presigns are deliberately short so that window stays small.
  await revokeShareLink(tokenHash);
  return Response.json({ ok: true });
});
