"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";

/**
 * Browser SDK — used only to exchange credentials for an ID token, which is
 * then swapped for an httpOnly session cookie by /api/auth/session. No app data
 * is read through it, so the client never holds a long-lived Firebase session.
 *
 * NEXT_PUBLIC_* reads must be literal so the bundler can inline them.
 */
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const authEmulatorHost = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST;

export function firebaseConfigured(): boolean {
  return Boolean(config.apiKey && config.projectId);
}

function clientApp(): FirebaseApp {
  if (!firebaseConfigured()) {
    throw new Error(
      "Firebase web config is missing. Set NEXT_PUBLIC_FIREBASE_* in .env.local.",
    );
  }
  return getApps().length > 0 ? getApp() : initializeApp(config);
}

let auth: Auth | null = null;

export function clientAuth(): Auth {
  if (auth) return auth;
  auth = getAuth(clientApp());
  if (authEmulatorHost) {
    connectAuthEmulator(auth, `http://${authEmulatorHost}`, {
      disableWarnings: true,
    });
  }
  return auth;
}
