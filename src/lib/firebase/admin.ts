import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { firebaseEnv } from "@/lib/env";

/**
 * Admin SDK singleton. Writes made through it bypass firestore.rules, so every
 * route handler must do its own authorization — see src/lib/auth/session.ts.
 */
let app: App | null = null;

function adminApp(): App {
  if (app) return app;
  const existing = getApps();
  if (existing.length > 0) {
    app = existing[0];
    return app;
  }

  const env = firebaseEnv();

  // Against the emulator suite there is nothing to authenticate to: the SDK
  // routes everything at FIREBASE_AUTH_EMULATOR_HOST / FIRESTORE_EMULATOR_HOST
  // and a service account would be meaningless.
  if (env.mode === "emulator") {
    app = initializeApp({ projectId: env.projectId });
    return app;
  }

  const json = Buffer.from(env.serviceAccountB64, "base64").toString("utf8");

  let parsed: { project_id: string; client_email: string; private_key: string };
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error(
      "FIREBASE_SERVICE_ACCOUNT_B64 is not valid base64-encoded JSON.",
    );
  }

  app = initializeApp({
    credential: cert({
      projectId: parsed.project_id,
      clientEmail: parsed.client_email,
      privateKey: parsed.private_key,
    }),
    projectId: parsed.project_id,
  });
  return app;
}

export function adminAuth(): Auth {
  return getAuth(adminApp());
}

export function db(): Firestore {
  const firestore = getFirestore(adminApp());
  try {
    firestore.settings({ ignoreUndefinedProperties: true });
  } catch {
    // settings() throws once the instance has been used. Module-level state
    // can't guard this: in dev each route bundle re-evaluates this file while
    // the SDK keeps one Firestore per app, so the second caller lands here.
    // The setting is already applied to that instance, so there is nothing
    // to redo.
  }
  return firestore;
}
