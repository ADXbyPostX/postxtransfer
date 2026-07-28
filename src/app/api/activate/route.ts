import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, db } from "@/lib/firebase/admin";
import { handler, HttpError } from "@/lib/auth/session";
import { ActivateBody, badRequest } from "@/lib/schemas";
import { effectiveStatus } from "@/lib/data/keys";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import {
  isPlausibleActivationKey,
  normalizeActivationKey,
  sha256hex,
} from "@/lib/tokens";
import type { ActivationKeyDoc, ClientDoc } from "@/lib/types";

/**
 * Redeems an activation key into a real client login (Logic 1).
 *
 * Auth user creation can't join a Firestore transaction, so the key is claimed
 * transactionally *after* the user exists, and the user is deleted again if a
 * concurrent redemption won the race. One key, one account, always.
 */
export const POST = handler(async (request) => {
  const ip = clientIp(request);
  rateLimit(`activate:${ip}`, { limit: 5, windowMs: 60_000 });

  const parsed = ActivateBody.safeParse(await request.json());
  if (!parsed.success) return badRequest(parsed.error);
  const { email, password } = parsed.data;

  const normalized = normalizeActivationKey(parsed.data.key);
  const rejected = new HttpError(
    400,
    "That activation key isn't valid, or it has already been used.",
  );
  if (!isPlausibleActivationKey(normalized)) throw rejected;

  const keyHash = sha256hex(normalized);
  const keyRef = db().collection("activationKeys").doc(keyHash);

  const keySnap = await keyRef.get();
  const key = keySnap.data() as ActivationKeyDoc | undefined;
  if (!keySnap.exists || !key || effectiveStatus(key) !== "pending") {
    throw rejected;
  }
  if (
    key.lockedToEmail &&
    key.lockedToEmail.toLowerCase() !== email.toLowerCase()
  ) {
    throw new HttpError(
      400,
      "This key was issued for a different email address.",
    );
  }

  const clientSnap = await db().collection("clients").doc(key.clientId).get();
  const client = clientSnap.data() as ClientDoc | undefined;
  if (!clientSnap.exists || client?.status !== "active") throw rejected;

  const auth = adminAuth();
  const user = await auth
    .createUser({ email, password, emailVerified: false })
    .catch((err: { code?: string }) => {
      if (err?.code === "auth/email-already-exists") {
        throw new HttpError(
          409,
          "An account already exists for that email. Sign in instead.",
        );
      }
      if (err?.code === "auth/invalid-password") {
        throw new HttpError(400, "Choose a password of at least 8 characters.");
      }
      throw err;
    });

  try {
    await db().runTransaction(async (tx) => {
      const fresh = await tx.get(keyRef);
      const freshKey = fresh.data() as ActivationKeyDoc | undefined;
      if (!fresh.exists || !freshKey || effectiveStatus(freshKey) !== "pending") {
        throw rejected;
      }

      tx.update(keyRef, {
        status: "used",
        usedAt: FieldValue.serverTimestamp(),
        usedByUid: user.uid,
      });

      tx.set(db().collection("users").doc(user.uid), {
        role: "client",
        clientId: key.clientId,
        email,
        disabled: false,
        createdAt: FieldValue.serverTimestamp(),
      });
    });

    await auth.setCustomUserClaims(user.uid, {
      role: "client",
      clientId: key.clientId,
    });
  } catch (err) {
    // Never leave a claimless orphan account behind.
    await auth.deleteUser(user.uid).catch(() => undefined);
    throw err;
  }

  // The browser signs in with this, then trades the ID token for a cookie.
  const customToken = await auth.createCustomToken(user.uid);
  return Response.json({ customToken, clientName: client.name });
});
