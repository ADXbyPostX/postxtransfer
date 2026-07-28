/**
 * Two layers live here.
 *
 * 1. Firestore document shapes (`*Doc`) — the stored model. One timestamp
 *    convention throughout: Firestore `Timestamp`, never epoch numbers.
 * 2. View types (`Transfer` and friends) — what the UI renders, with times
 *    already flattened to epoch ms. `src/lib/adapt.ts` is the only bridge.
 *
 * Delivery *content* is immutable once sent; all mutable state lives in the
 * `recipients` subcollection. That separation is deliberate: the previous
 * system merged progress into the delivery doc, so a resend wiped whatever the
 * client had already downloaded.
 */

/** Structural stand-in for firebase-admin's Timestamp — keeps the admin SDK
 *  out of client bundles that only need the type. */
export type Ts = { toMillis(): number };

export type Role = "admin" | "client";

export type TransferStatus =
  | "queued"
  | "downloading"
  | "verifying"
  | "completed"
  | "error"
  | "canceled";

export type ItemType = "dcp" | "pxp" | "file";

// ── Stored documents ────────────────────────────────────────────────────────

/** users/{uid} — mirrors the custom claims so they can be queried. */
export type UserDoc = {
  role: Role;
  clientId?: string;
  email: string;
  displayName?: string;
  disabled: boolean;
  createdAt: Ts;
};

/** clients/{clientId} — clientId is `cl_` + 16 base32 symbols. */
export type ClientDoc = {
  name: string;
  contactEmail: string;
  status: "active" | "disabled";
  notes?: string;
  createdAt: Ts;
  createdBy: string;
};

/** deliveries/{deliveryId} — `dl_` + random. Immutable after creation. */
export type DeliveryDoc = {
  title: string;
  note?: string;
  createdAt: Ts;
  createdBy: string;
  /** The P2P seam: a later phase adds "p2p" for KDM-scale direct sends. */
  transport: "s3";
  s3: { bucket: string; region: string };
  totals: { files: number; bytes: number };
  items: {
    type: ItemType;
    name: string;
    keyPrefix: string;
    files: number;
    bytes: number;
  }[];
  /** First few files, so /t/[token] renders without reading any asset page. */
  preview: { name: string; size: number }[];
  /** Denormalized so security rules can do an `in` check without a join. */
  recipientClientIds: string[];
  status: "ready" | "revoked";
};

/** deliveries/{id}/assetPages/{pageId} — chunked to stay clear of the 1 MiB
 *  document ceiling that the old embedded `assets[]` array kept bumping into. */
export type AssetPageDoc = {
  index: number;
  assets: { key: string; size: number; relpath: string }[];
};

export const ASSETS_PER_PAGE = 250;

/** deliveries/{id}/recipients/{recipientId} — the only mutable delivery state.
 *  recipientId is a clientId for accounts, or `lnk_…` for a share link. */
export type RecipientDoc = {
  kind: "client" | "link";
  clientId?: string;
  shareLinkRef?: string;
  status: TransferStatus;
  progress: number;
  bytesDone: number;
  currentFile?: string;
  error?: string;
  updatedAt: Ts;
  expiresAt: Ts;
};

/** activationKeys/{sha256(rawKey)} — the raw key exists only in the response
 *  that created it. */
export type ActivationKeyDoc = {
  clientId: string;
  createdBy: string;
  createdAt: Ts;
  expiresAt: Ts;
  status: "pending" | "used" | "revoked";
  usedAt?: Ts;
  usedByUid?: string;
  lockedToEmail?: string;
};

/** shareLinks/{sha256(rawToken)} — Logic 2. Expiry is hours-scale. */
export type ShareLinkDoc = {
  deliveryId: string;
  recipientId: string;
  createdBy: string;
  createdAt: Ts;
  expiresAt: Ts;
  label?: string;
  status: "active" | "revoked";
  downloadCount: number;
  lastAccessAt?: Ts;
};

export const MIN_LINK_HOURS = 1;
export const MAX_LINK_HOURS = 168;

// ── View types ──────────────────────────────────────────────────────────────

export type Asset = {
  /** True S3 key. */
  key: string;
  size: number;
  /** Path inside the destination folder — defines the on-disk tree. */
  relpath?: string;
};

export type TransferItem = {
  type: ItemType;
  name: string;
  /** S3 folder prefix. */
  key: string;
  assets: Asset[];
};

export type Transfer = {
  id: string;
  title: string;
  note?: string;
  status: TransferStatus;
  items: TransferItem[];
  totals: { count: number; bytes: number };
  createdAt: number;
  createdBy: string;
  expiresAt: number;
  /** 0–100, present while downloading/verifying. */
  progress?: number;
};

/** One row of /admin/transfers — a delivery plus its recipients' rollup. */
export type AdminTransferRow = {
  id: string;
  title: string;
  createdAt: number;
  createdBy: string;
  totals: { count: number; bytes: number };
  recipients: {
    id: string;
    kind: "client" | "link";
    label: string;
    status: TransferStatus;
    progress: number;
    expiresAt: number;
  }[];
};
