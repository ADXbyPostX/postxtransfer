import { db } from "@/lib/firebase/admin";
import { handler, requireApiRole, HttpError } from "@/lib/auth/session";
import { revokeKey } from "@/lib/data/keys";

export const DELETE = handler(async (_request, ctx) => {
  await requireApiRole("admin");

  const params = await ctx.params;
  const keyHash = params?.keyHash;
  if (!keyHash) throw new HttpError(400, "Missing key.");

  const snap = await db().collection("activationKeys").doc(keyHash).get();
  if (!snap.exists) throw new HttpError(404, "No such key.");
  if (snap.data()?.status === "used") {
    throw new HttpError(409, "That key was already redeemed.");
  }

  await revokeKey(keyHash);
  return Response.json({ ok: true });
});
