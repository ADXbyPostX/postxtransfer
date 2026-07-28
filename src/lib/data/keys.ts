import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { generateActivationKey, normalizeActivationKey, sha256hex } from "@/lib/tokens";
import type { ActivationKeyDoc } from "@/lib/types";

export type KeyStatus = "pending" | "used" | "revoked" | "expired";

export type ActivationKeyView = {
  hash: string;
  clientId: string;
  status: KeyStatus;
  createdAt: number;
  expiresAt: number;
  usedAt?: number;
  lockedToEmail?: string;
};

/** "expired" is derived, never stored — one less thing to keep in sync. */
export function effectiveStatus(
  doc: Pick<ActivationKeyDoc, "status" | "expiresAt">,
  now = Date.now(),
): KeyStatus {
  if (doc.status !== "pending") return doc.status;
  return doc.expiresAt.toMillis() <= now ? "expired" : "pending";
}

function toView(hash: string, doc: ActivationKeyDoc): ActivationKeyView {
  return {
    hash,
    clientId: doc.clientId,
    status: effectiveStatus(doc),
    createdAt: doc.createdAt?.toMillis() ?? 0,
    expiresAt: doc.expiresAt?.toMillis() ?? 0,
    usedAt: doc.usedAt?.toMillis(),
    lockedToEmail: doc.lockedToEmail,
  };
}

export async function issueKey(opts: {
  clientId: string;
  createdBy: string;
  expiresInDays: number;
  lockedToEmail?: string;
}): Promise<{ key: string; hash: string }> {
  const key = generateActivationKey();
  const hash = sha256hex(normalizeActivationKey(key));

  await db()
    .collection("activationKeys")
    .doc(hash)
    .set({
      clientId: opts.clientId,
      createdBy: opts.createdBy,
      createdAt: FieldValue.serverTimestamp(),
      expiresAt: Timestamp.fromMillis(
        Date.now() + opts.expiresInDays * 24 * 60 * 60 * 1000,
      ),
      status: "pending",
      lockedToEmail: opts.lockedToEmail,
    });

  // The only moment the raw key exists outside the admin's clipboard.
  return { key, hash };
}

export async function listKeysForClient(
  clientId: string,
): Promise<ActivationKeyView[]> {
  const snap = await db()
    .collection("activationKeys")
    .where("clientId", "==", clientId)
    .orderBy("createdAt", "desc")
    .limit(50)
    .get();
  return snap.docs.map((d) => toView(d.id, d.data() as ActivationKeyDoc));
}

export async function countPendingKeys(): Promise<number> {
  const snap = await db()
    .collection("activationKeys")
    .where("status", "==", "pending")
    .count()
    .get();
  return snap.data().count;
}

export async function revokeKey(hash: string): Promise<void> {
  await db()
    .collection("activationKeys")
    .doc(hash)
    .update({ status: "revoked" });
}
