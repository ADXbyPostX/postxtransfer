import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** Crockford base32 — no I, L, O or U, so keys survive being read aloud. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export function sha256hex(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/**
 * Activation key: PXK-XXXX-XXXX-XXXX-XXXX — 16 symbols of base32 ≈ 80 bits.
 * Shown to the admin exactly once; only its sha256 is ever stored.
 */
export function generateActivationKey(): string {
  const bytes = randomBytes(16);
  let out = "";
  for (let i = 0; i < 16; i++) out += ALPHABET[bytes[i] % 32];
  return `PXK-${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8, 12)}-${out.slice(12, 16)}`;
}

/**
 * Canonical form for lookup. People retype these, so fold the characters
 * Crockford treats as equivalent and drop any separators they invent.
 */
export function normalizeActivationKey(raw: string): string {
  const body = raw
    .trim()
    .toUpperCase()
    .replace(/^PXK[-\s]?/, "")
    .replace(/[^0-9A-Z]/g, "")
    .replace(/[IL]/g, "1")
    .replace(/O/g, "0")
    .replace(/U/g, "V");
  return `PXK-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}-${body.slice(12, 16)}`;
}

export function isPlausibleActivationKey(normalized: string): boolean {
  return /^PXK-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(
    normalized,
  );
}

/** Share-link token: 32 bytes base64url (256 bits). Lives only in the URL. */
export function generateLinkToken(): string {
  return randomBytes(32).toString("base64url");
}

export function newId(prefix: string, bytes = 10): string {
  const buf = randomBytes(bytes);
  let out = "";
  for (let i = 0; i < buf.length; i++) out += ALPHABET[buf[i] % 32];
  return `${prefix}_${out.toLowerCase()}`;
}
