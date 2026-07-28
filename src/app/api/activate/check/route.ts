import { db } from "@/lib/firebase/admin";
import { handler, HttpError } from "@/lib/auth/session";
import { CheckKeyBody, badRequest } from "@/lib/schemas";
import { effectiveStatus } from "@/lib/data/keys";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import {
  isPlausibleActivationKey,
  normalizeActivationKey,
  sha256hex,
} from "@/lib/tokens";
import type { ActivationKeyDoc, ClientDoc } from "@/lib/types";

/**
 * Step one of redemption: confirm the key is live and tell the visitor which
 * cinema they're joining, so a mistyped key fails before they pick a password.
 */
export const POST = handler(async (request) => {
  rateLimit(`activate-check:${clientIp(request)}`, {
    limit: 10,
    windowMs: 60_000,
  });

  const parsed = CheckKeyBody.safeParse(await request.json());
  if (!parsed.success) return badRequest(parsed.error);

  const normalized = normalizeActivationKey(parsed.data.key);
  // Every rejection below says the same thing — a key prober learns nothing
  // about which half of the check it failed.
  const rejected = new HttpError(
    400,
    "That activation key isn't valid, or it has already been used.",
  );
  if (!isPlausibleActivationKey(normalized)) throw rejected;

  const snap = await db()
    .collection("activationKeys")
    .doc(sha256hex(normalized))
    .get();
  const key = snap.data() as ActivationKeyDoc | undefined;
  if (!snap.exists || !key) throw rejected;
  if (effectiveStatus(key) !== "pending") throw rejected;

  const client = await db().collection("clients").doc(key.clientId).get();
  const clientData = client.data() as ClientDoc | undefined;
  if (!client.exists || clientData?.status !== "active") throw rejected;

  return Response.json({
    clientName: clientData.name,
    lockedToEmail: key.lockedToEmail ?? null,
  });
});
