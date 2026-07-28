import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { s3Env } from "@/lib/env";
import { newId } from "@/lib/tokens";
import { createShareLink } from "@/lib/data/links";
import {
  ASSETS_PER_PAGE,
  type AssetPageDoc,
  type DeliveryDoc,
  type ItemType,
  type RecipientDoc,
  type Transfer,
  type TransferStatus,
} from "@/lib/types";

/** Firestore caps a batch at 500 writes; stay well under it. */
const BATCH_LIMIT = 400;

export type ComposeInput = {
  title: string;
  note?: string;
  items: {
    type: ItemType;
    name: string;
    keyPrefix: string;
    assets: { key: string; size: number; relpath: string }[];
  }[];
  clientIds: string[];
  expiresInDays: number;
  tempLink?: { hours: number; label?: string };
  createdBy: string;
};

export async function createDelivery(
  input: ComposeInput,
): Promise<{ deliveryId: string; shareUrl?: string }> {
  const env = s3Env();
  const deliveryId = newId("dl", 12);
  const deliveryRef = db().collection("deliveries").doc(deliveryId);

  const allAssets = input.items.flatMap((item) =>
    item.assets.map((a) => ({ ...a, itemName: item.name })),
  );
  const totals = {
    files: allAssets.length,
    bytes: allAssets.reduce((sum, a) => sum + a.size, 0),
  };

  const delivery: Omit<DeliveryDoc, "createdAt"> & {
    createdAt: FirebaseFirestore.FieldValue;
  } = {
    title: input.title,
    note: input.note,
    createdAt: FieldValue.serverTimestamp(),
    createdBy: input.createdBy,
    transport: "s3",
    s3: { bucket: env.PXT_S3_BUCKET, region: env.AWS_REGION },
    totals,
    items: input.items.map((item) => ({
      type: item.type,
      name: item.name,
      keyPrefix: item.keyPrefix,
      files: item.assets.length,
      bytes: item.assets.reduce((sum, a) => sum + a.size, 0),
    })),
    // Enough for the guest landing page to describe the delivery without
    // touching a single asset page.
    preview: allAssets.slice(0, 8).map((a) => ({
      name: a.relpath,
      size: a.size,
    })),
    recipientClientIds: input.clientIds,
    status: "ready",
  };

  const expiresAt = Timestamp.fromMillis(
    Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000,
  );

  // Writes are chunked because a feature DCP can be thousands of objects.
  let batch = db().batch();
  let count = 0;

  const flushIfFull = async () => {
    if (count >= BATCH_LIMIT) {
      await batch.commit();
      batch = db().batch();
      count = 0;
    }
  };

  batch.set(deliveryRef, delivery);
  count++;

  const assetsFlat = input.items.flatMap((item) => item.assets);
  for (let i = 0; i < assetsFlat.length; i += ASSETS_PER_PAGE) {
    const index = i / ASSETS_PER_PAGE;
    const page: AssetPageDoc = {
      index,
      assets: assetsFlat.slice(i, i + ASSETS_PER_PAGE),
    };
    batch.set(
      deliveryRef.collection("assetPages").doc(String(index).padStart(5, "0")),
      page,
    );
    count++;
    await flushIfFull();
  }

  for (const clientId of input.clientIds) {
    const recipient: Omit<RecipientDoc, "updatedAt"> & {
      updatedAt: FirebaseFirestore.FieldValue;
    } = {
      kind: "client",
      clientId,
      status: "queued",
      progress: 0,
      bytesDone: 0,
      updatedAt: FieldValue.serverTimestamp(),
      expiresAt,
    };
    // recipientId === clientId, so the security rule can compare it directly
    // to the caller's claim without a lookup.
    batch.set(deliveryRef.collection("recipients").doc(clientId), recipient);
    count++;
    await flushIfFull();
  }

  await batch.commit();

  let shareUrl: string | undefined;
  if (input.tempLink) {
    const link = await createShareLink({
      deliveryId,
      hours: input.tempLink.hours,
      label: input.tempLink.label,
      createdBy: input.createdBy,
    });
    shareUrl = link.url;
  }

  return { deliveryId, shareUrl };
}

// ── Reads ───────────────────────────────────────────────────────────────────

export type DeliveryView = {
  id: string;
  title: string;
  note?: string;
  createdAt: number;
  createdBy: string;
  totals: { files: number; bytes: number };
  items: DeliveryDoc["items"];
  preview: DeliveryDoc["preview"];
  status: DeliveryDoc["status"];
};

function toView(id: string, doc: DeliveryDoc): DeliveryView {
  return {
    id,
    title: doc.title,
    note: doc.note,
    createdAt: doc.createdAt?.toMillis() ?? 0,
    createdBy: doc.createdBy,
    totals: doc.totals,
    items: doc.items,
    preview: doc.preview ?? [],
    status: doc.status,
  };
}

export async function getDelivery(id: string): Promise<DeliveryView | null> {
  const snap = await db().collection("deliveries").doc(id).get();
  const doc = snap.data() as DeliveryDoc | undefined;
  return snap.exists && doc ? toView(snap.id, doc) : null;
}

export async function getAssets(
  deliveryId: string,
): Promise<{ key: string; size: number; relpath: string }[]> {
  const snap = await db()
    .collection("deliveries")
    .doc(deliveryId)
    .collection("assetPages")
    .orderBy("index")
    .get();
  return snap.docs.flatMap((d) => (d.data() as AssetPageDoc).assets);
}

export type RecipientView = {
  id: string;
  kind: "client" | "link";
  clientId?: string;
  shareLinkRef?: string;
  status: TransferStatus;
  progress: number;
  bytesDone: number;
  currentFile?: string;
  error?: string;
  expiresAt: number;
  updatedAt: number;
};

function toRecipient(id: string, doc: RecipientDoc): RecipientView {
  return {
    id,
    kind: doc.kind,
    clientId: doc.clientId,
    shareLinkRef: doc.shareLinkRef,
    status: doc.status,
    progress: doc.progress ?? 0,
    bytesDone: doc.bytesDone ?? 0,
    currentFile: doc.currentFile,
    error: doc.error,
    expiresAt: doc.expiresAt?.toMillis() ?? 0,
    updatedAt: doc.updatedAt?.toMillis() ?? 0,
  };
}

export async function getRecipients(
  deliveryId: string,
): Promise<RecipientView[]> {
  const snap = await db()
    .collection("deliveries")
    .doc(deliveryId)
    .collection("recipients")
    .get();
  return snap.docs.map((d) => toRecipient(d.id, d.data() as RecipientDoc));
}

export async function getRecipient(
  deliveryId: string,
  recipientId: string,
): Promise<RecipientView | null> {
  const snap = await db()
    .collection("deliveries")
    .doc(deliveryId)
    .collection("recipients")
    .doc(recipientId)
    .get();
  const doc = snap.data() as RecipientDoc | undefined;
  return snap.exists && doc ? toRecipient(snap.id, doc) : null;
}

export async function listDeliveries(limit = 50): Promise<DeliveryView[]> {
  const snap = await db()
    .collection("deliveries")
    .orderBy("createdAt", "desc")
    .limit(limit)
    .get();
  return snap.docs.map((d) => toView(d.id, d.data() as DeliveryDoc));
}

/** Deliveries addressed to one client, newest first. */
export async function listDeliveriesForClient(
  clientId: string,
  limit = 50,
): Promise<{ delivery: DeliveryView; recipient: RecipientView | null }[]> {
  const snap = await db()
    .collection("deliveries")
    .where("recipientClientIds", "array-contains", clientId)
    .orderBy("createdAt", "desc")
    .limit(limit)
    .get();

  return Promise.all(
    snap.docs.map(async (d) => ({
      delivery: toView(d.id, d.data() as DeliveryDoc),
      recipient: await getRecipient(d.id, clientId),
    })),
  );
}

/**
 * Bridges the stored model to the shape the portal UI already renders. Assets
 * are only loaded when a page actually lists them.
 */
export function toTransfer(
  delivery: DeliveryView,
  recipient: RecipientView | null,
  assets?: { key: string; size: number; relpath: string }[],
): Transfer {
  const byItem = new Map<string, { key: string; size: number; relpath: string }[]>();
  for (const asset of assets ?? []) {
    const item = delivery.items.find((i) => asset.key.startsWith(i.keyPrefix));
    const name = item?.name ?? delivery.items[0]?.name ?? "Files";
    byItem.set(name, [...(byItem.get(name) ?? []), asset]);
  }

  return {
    id: delivery.id,
    title: delivery.title,
    note: delivery.note,
    status: recipient?.status ?? "queued",
    items: delivery.items.map((item) => ({
      type: item.type,
      name: item.name,
      key: item.keyPrefix,
      assets: byItem.get(item.name) ?? [],
    })),
    totals: { count: delivery.totals.files, bytes: delivery.totals.bytes },
    createdAt: delivery.createdAt,
    createdBy: delivery.createdBy,
    expiresAt: recipient?.expiresAt ?? 0,
    progress: recipient?.progress,
  };
}
