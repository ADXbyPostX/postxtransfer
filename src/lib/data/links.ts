import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { appBaseUrl } from "@/lib/env";
import { generateLinkToken, newId, sha256hex } from "@/lib/tokens";
import type { ShareLinkDoc } from "@/lib/types";

export type ShareLinkView = {
  tokenHash: string;
  deliveryId: string;
  recipientId: string;
  label?: string;
  createdAt: number;
  expiresAt: number;
  status: "active" | "revoked";
  downloadCount: number;
  /** Derived — an expired link is dead whatever its stored status says. */
  live: boolean;
};

function toView(hash: string, doc: ShareLinkDoc): ShareLinkView {
  const expiresAt = doc.expiresAt?.toMillis() ?? 0;
  return {
    tokenHash: hash,
    deliveryId: doc.deliveryId,
    recipientId: doc.recipientId,
    label: doc.label,
    createdAt: doc.createdAt?.toMillis() ?? 0,
    expiresAt,
    status: doc.status,
    downloadCount: doc.downloadCount ?? 0,
    live: doc.status === "active" && expiresAt > Date.now(),
  };
}

/**
 * Mints a temporary-client link (Logic 2). Writes both the credential document
 * and the delivery's recipient row, so a link's downloads show up next to
 * account recipients in the admin view.
 */
export async function createShareLink(opts: {
  deliveryId: string;
  hours: number;
  label?: string;
  createdBy: string;
}): Promise<{ url: string; tokenHash: string; recipientId: string }> {
  const token = generateLinkToken();
  const tokenHash = sha256hex(token);
  const recipientId = newId("lnk");
  const expiresAt = Timestamp.fromMillis(
    Date.now() + opts.hours * 60 * 60 * 1000,
  );

  const batch = db().batch();

  batch.set(db().collection("shareLinks").doc(tokenHash), {
    deliveryId: opts.deliveryId,
    recipientId,
    createdBy: opts.createdBy,
    createdAt: FieldValue.serverTimestamp(),
    expiresAt,
    label: opts.label,
    status: "active",
    downloadCount: 0,
  });

  batch.set(
    db()
      .collection("deliveries")
      .doc(opts.deliveryId)
      .collection("recipients")
      .doc(recipientId),
    {
      kind: "link",
      shareLinkRef: tokenHash,
      status: "queued",
      progress: 0,
      bytesDone: 0,
      updatedAt: FieldValue.serverTimestamp(),
      expiresAt,
    },
  );

  await batch.commit();

  // The raw token exists only in this return value and the URL built from it.
  return {
    url: `${appBaseUrl()}/t/${token}`,
    tokenHash,
    recipientId,
  };
}

export async function listShareLinks(
  deliveryId: string,
): Promise<ShareLinkView[]> {
  const snap = await db()
    .collection("shareLinks")
    .where("deliveryId", "==", deliveryId)
    .orderBy("createdAt", "desc")
    .limit(50)
    .get();
  return snap.docs.map((d) => toView(d.id, d.data() as ShareLinkDoc));
}

/** Resolves a raw token from a /t/ URL. Returns null for anything not live. */
export async function resolveShareToken(
  token: string,
): Promise<ShareLinkView | null> {
  const hash = sha256hex(token);
  const snap = await db().collection("shareLinks").doc(hash).get();
  const doc = snap.data() as ShareLinkDoc | undefined;
  if (!snap.exists || !doc) return null;

  const view = toView(hash, doc);
  return view.live ? view : null;
}

export async function revokeShareLink(tokenHash: string): Promise<void> {
  await db().collection("shareLinks").doc(tokenHash).update({
    status: "revoked",
  });
}

export async function noteShareDownload(tokenHash: string): Promise<void> {
  await db()
    .collection("shareLinks")
    .doc(tokenHash)
    .update({
      downloadCount: FieldValue.increment(1),
      lastAccessAt: FieldValue.serverTimestamp(),
    })
    .catch(() => undefined);
}
