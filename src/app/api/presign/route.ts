import { db } from "@/lib/firebase/admin";
import { getSession, handler, HttpError } from "@/lib/auth/session";
import { PresignBody, badRequest } from "@/lib/schemas";
import { keyAllowed } from "@/lib/authorize-keys";
import { noteShareDownload, resolveShareToken } from "@/lib/data/links";
import { GET_EXPIRES_IN, GUEST_GET_EXPIRES_IN, presignGet } from "@/lib/s3";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import type { DeliveryDoc } from "@/lib/types";

/**
 * The one door to delivery content, for both kinds of caller:
 *   · a signed-in client or admin (session cookie), or
 *   · a temporary-link guest, whose raw token is the whole credential.
 *
 * Callers get `expiresAtMs` back so a long download can re-presign *before*
 * the URL lapses instead of discovering it as a mid-transfer 403.
 */
export const POST = handler(async (request) => {
  const parsed = PresignBody.safeParse(await request.json());
  if (!parsed.success) return badRequest(parsed.error);
  const { deliveryId, keys, token } = parsed.data;

  const deliverySnap = await db().collection("deliveries").doc(deliveryId).get();
  const delivery = deliverySnap.data() as DeliveryDoc | undefined;
  if (!deliverySnap.exists || !delivery || delivery.status !== "ready") {
    throw new HttpError(404, "That delivery is no longer available.");
  }

  let expiresIn = GET_EXPIRES_IN;
  let shareTokenHash: string | null = null;

  if (token) {
    // Guests are rate-limited by IP: the token is the only thing standing
    // between the internet and this content.
    rateLimit(`presign-token:${clientIp(request)}`, {
      limit: 120,
      windowMs: 60_000,
    });

    const link = await resolveShareToken(token);
    if (!link || link.deliveryId !== deliveryId) {
      throw new HttpError(403, "This link has expired or was revoked.");
    }
    // Short-lived on purpose: revocation can't reach URLs already handed out,
    // so the window in which a revoked link still works stays small.
    expiresIn = GUEST_GET_EXPIRES_IN;
    shareTokenHash = link.tokenHash;
  } else {
    const session = await getSession();
    if (!session) throw new HttpError(401, "Not signed in.");

    if (session.role !== "admin") {
      if (!session.clientId) throw new HttpError(403, "Not permitted.");
      const recipient = await db()
        .collection("deliveries")
        .doc(deliveryId)
        .collection("recipients")
        .doc(session.clientId)
        .get();
      const data = recipient.data();
      if (!recipient.exists || !data) {
        throw new HttpError(403, "This delivery wasn't sent to you.");
      }
      if (data.expiresAt?.toMillis() <= Date.now()) {
        throw new HttpError(410, "This delivery has expired.");
      }
    }
  }

  // Never sign a key the delivery doesn't actually contain.
  for (const key of keys) {
    if (!keyAllowed(key, delivery.items)) {
      throw new HttpError(403, "That file isn't part of this delivery.");
    }
  }

  const urls = await Promise.all(
    keys.map(async (key) => ({ key, url: await presignGet(key, expiresIn) })),
  );

  if (shareTokenHash) await noteShareDownload(shareTokenHash);

  return Response.json({
    urls,
    // Absolute, with a safety margin against clock skew and slow responses.
    expiresAtMs: Date.now() + (expiresIn - 30) * 1000,
  });
});
