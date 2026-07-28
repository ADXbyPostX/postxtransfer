/**
 * Creates the first admin in a fresh Firebase project.
 *
 *   npm run bootstrap:admin
 *
 * Idempotent — re-running only re-applies the claims. There is deliberately no
 * in-app route that does this; an endpoint that can mint admins is a permanent
 * liability, a script you run once is not.
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

const {
  FIREBASE_SERVICE_ACCOUNT_B64,
  FIREBASE_AUTH_EMULATOR_HOST,
  FIRESTORE_EMULATOR_HOST,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  BOOTSTRAP_ADMIN_EMAIL,
  BOOTSTRAP_ADMIN_PASSWORD,
} = process.env;

function die(message) {
  console.error(`\n  ✗ ${message}\n`);
  process.exit(1);
}

if (!BOOTSTRAP_ADMIN_EMAIL) die("BOOTSTRAP_ADMIN_EMAIL is not set.");
if (!BOOTSTRAP_ADMIN_PASSWORD || BOOTSTRAP_ADMIN_PASSWORD.length < 8)
  die("BOOTSTRAP_ADMIN_PASSWORD must be at least 8 characters.");

// Against the emulator suite there is no project to authenticate to, so the
// service account is skipped entirely.
const onEmulators = Boolean(
  FIREBASE_AUTH_EMULATOR_HOST && FIRESTORE_EMULATOR_HOST,
);

let projectId;

if (onEmulators) {
  if (!NEXT_PUBLIC_FIREBASE_PROJECT_ID)
    die("NEXT_PUBLIC_FIREBASE_PROJECT_ID is not set.");
  projectId = NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (getApps().length === 0) initializeApp({ projectId });
} else {
  if (!FIREBASE_SERVICE_ACCOUNT_B64)
    die("FIREBASE_SERVICE_ACCOUNT_B64 is not set. See .env.local.example.");

  let credentials;
  try {
    credentials = JSON.parse(
      Buffer.from(FIREBASE_SERVICE_ACCOUNT_B64, "base64").toString("utf8"),
    );
  } catch {
    die("FIREBASE_SERVICE_ACCOUNT_B64 is not valid base64-encoded JSON.");
  }

  projectId = credentials.project_id;
  if (getApps().length === 0) {
    initializeApp({
      credential: cert({
        projectId: credentials.project_id,
        clientEmail: credentials.client_email,
        privateKey: credentials.private_key,
      }),
      projectId,
    });
  }
}

const auth = getAuth();
const db = getFirestore();

let user;
try {
  user = await auth.getUserByEmail(BOOTSTRAP_ADMIN_EMAIL);
  console.log(`  · Found existing user ${BOOTSTRAP_ADMIN_EMAIL}`);
} catch (err) {
  if (err?.code !== "auth/user-not-found") throw err;
  user = await auth.createUser({
    email: BOOTSTRAP_ADMIN_EMAIL,
    password: BOOTSTRAP_ADMIN_PASSWORD,
    emailVerified: true,
  });
  console.log(`  · Created user ${BOOTSTRAP_ADMIN_EMAIL}`);
}

await auth.setCustomUserClaims(user.uid, { role: "admin" });

await db.collection("users").doc(user.uid).set(
  {
    role: "admin",
    email: BOOTSTRAP_ADMIN_EMAIL,
    disabled: false,
    createdAt: FieldValue.serverTimestamp(),
  },
  { merge: true },
);

// Existing sessions carry the old claims until their tokens refresh.
await auth.revokeRefreshTokens(user.uid);

console.log(`
  ✓ Admin ready — project ${projectId}${onEmulators ? " (emulators)" : ""}
    ${BOOTSTRAP_ADMIN_EMAIL} (uid ${user.uid})

    Sign in at ${process.env.APP_BASE_URL ?? "http://localhost:3000"}
    Remove BOOTSTRAP_ADMIN_PASSWORD from .env.local once you have signed in.
`);
