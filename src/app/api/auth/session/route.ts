import { cookies } from "next/headers";
import { adminAuth, db } from "@/lib/firebase/admin";
import { SESSION_COOKIE, SESSION_MAX_AGE_MS } from "@/lib/auth/cookie";
import { getSession, handler, HttpError } from "@/lib/auth/session";
import { SessionBody, badRequest } from "@/lib/schemas";

/** Exchanges a fresh Firebase ID token for an httpOnly session cookie. */
export const POST = handler(async (request) => {
  const parsed = SessionBody.safeParse(await request.json());
  if (!parsed.success) return badRequest(parsed.error);

  const { idToken } = parsed.data;
  const auth = adminAuth();

  // checkRevoked: the token is seconds old, so this is cheap and catches a
  // disabled account signing in with a cached credential.
  const decoded = await auth.verifyIdToken(idToken, true).catch(() => null);
  if (!decoded) throw new HttpError(401, "Sign-in could not be verified.");

  const role = decoded.role;
  if (role !== "admin" && role !== "client") {
    throw new HttpError(
      403,
      "This account has no access yet. Ask PostX to finish setting it up.",
    );
  }

  // A disabled client org must not get in even if the Auth user still works.
  if (role === "client" && typeof decoded.clientId === "string") {
    const client = await db().collection("clients").doc(decoded.clientId).get();
    if (!client.exists || client.data()?.status !== "active") {
      throw new HttpError(403, "This account has been disabled.");
    }
  }

  const sessionCookie = await auth.createSessionCookie(idToken, {
    expiresIn: SESSION_MAX_AGE_MS,
  });

  const jar = await cookies();
  jar.set(SESSION_COOKIE, sessionCookie, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_MS / 1000,
  });

  return Response.json({
    role,
    clientId: typeof decoded.clientId === "string" ? decoded.clientId : null,
  });
});

export const DELETE = handler(async () => {
  const session = await getSession();
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);

  // Kills every other device too — the safe default for a shared booth machine.
  if (session) {
    await adminAuth()
      .revokeRefreshTokens(session.uid)
      .catch(() => undefined);
  }

  return Response.json({ ok: true });
});
