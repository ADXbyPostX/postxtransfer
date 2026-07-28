import "server-only";
import { z } from "zod";

/**
 * Configuration is validated lazily and in scopes, so a partially-provisioned
 * install still works as far as it can: with Firebase alone you get accounts,
 * clients and keys, and only the S3-backed routes report themselves offline.
 * `next build` also has to stay green on a machine holding no credentials.
 */

export class ConfigError extends Error {
  constructor(missing: string[], hint = "See .env.local.example.") {
    super(
      `postxtransfer is not configured. Missing or invalid in .env.local: ${missing.join(", ")}. ${hint}`,
    );
    this.name = "ConfigError";
  }
}

function parse<T extends z.ZodType>(schema: T, hint?: string): z.infer<T> {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    throw new ConfigError(
      result.error.issues.map((i) => String(i.path[0] ?? "?")),
      hint,
    );
  }
  return result.data;
}

// ── Firebase ────────────────────────────────────────────────────────────────

/**
 * The emulator suite issues its own tokens and needs no service account, so
 * credentials are only demanded when talking to the real thing.
 */
export function usingEmulators(): boolean {
  return Boolean(
    process.env.FIREBASE_AUTH_EMULATOR_HOST &&
      process.env.FIRESTORE_EMULATOR_HOST,
  );
}

const FirebaseEnv = z.object({
  FIREBASE_SERVICE_ACCOUNT_B64: z.string().min(1),
});

const EmulatorEnv = z.object({
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().min(1),
});

export function firebaseEnv():
  | { mode: "emulator"; projectId: string }
  | { mode: "live"; serviceAccountB64: string } {
  if (usingEmulators()) {
    return {
      mode: "emulator",
      projectId: parse(EmulatorEnv).NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    };
  }
  return {
    mode: "live",
    serviceAccountB64: parse(FirebaseEnv).FIREBASE_SERVICE_ACCOUNT_B64,
  };
}

// ── S3 ──────────────────────────────────────────────────────────────────────

const S3Env = z.object({
  AWS_REGION: z.string().min(1),
  AWS_ACCESS_KEY_ID: z.string().min(1),
  AWS_SECRET_ACCESS_KEY: z.string().min(1),
  PXT_S3_BUCKET: z.string().min(1),
});

export type S3Env = z.infer<typeof S3Env>;

export function s3Env(): S3Env {
  return parse(
    S3Env,
    "Storage isn't connected yet, so browsing and downloads are unavailable.",
  );
}

export function s3Configured(): boolean {
  return S3Env.safeParse(process.env).success;
}

// ── App ─────────────────────────────────────────────────────────────────────

/** Origin share links are built against. Defaults to local dev. */
export function appBaseUrl(): string {
  return (process.env.APP_BASE_URL ?? "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
}
