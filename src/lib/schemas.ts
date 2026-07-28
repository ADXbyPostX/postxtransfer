import { z } from "zod";
import { MAX_LINK_HOURS, MIN_LINK_HOURS } from "@/lib/types";

/** Request bodies for every route handler. Shared with the client components
 *  that post them, so the two can't drift. */

export const SessionBody = z.object({
  idToken: z.string().min(1),
});

export const ActivateBody = z.object({
  key: z.string().min(1).max(64),
  email: z.email(),
  password: z.string().min(8).max(128),
});

export const CheckKeyBody = z.object({
  key: z.string().min(1).max(64),
});

export const CreateClientBody = z.object({
  name: z.string().trim().min(2).max(120),
  contactEmail: z.email(),
  notes: z.string().trim().max(500).optional(),
  /** Mint an activation key in the same call — the usual path. */
  withKey: z.boolean().default(true),
});

export const CreateKeyBody = z.object({
  clientId: z.string().min(1).max(64),
  expiresInDays: z.number().int().min(1).max(90).default(7),
  lockedToEmail: z.email().optional(),
});

export const CreateShareLinkBody = z.object({
  deliveryId: z.string().min(1).max(64),
  hours: z.number().int().min(MIN_LINK_HOURS).max(MAX_LINK_HOURS),
  label: z.string().trim().max(80).optional(),
});

const ComposeItem = z.object({
  type: z.enum(["dcp", "pxp", "file"]),
  name: z.string().min(1).max(300),
  keyPrefix: z.string().min(1).max(1024),
  assets: z
    .array(
      z.object({
        key: z.string().min(1).max(1024),
        size: z.number().int().nonnegative(),
        relpath: z.string().min(1).max(1024),
      }),
    )
    .min(1)
    .max(20_000),
});

export const CreateDeliveryBody = z
  .object({
    title: z.string().trim().min(1).max(200),
    note: z.string().trim().max(2000).optional(),
    items: z.array(ComposeItem).min(1).max(50),
    clientIds: z.array(z.string().min(1).max(64)).max(50).default([]),
    /** Days for account recipients. */
    expiresInDays: z.number().int().min(1).max(365).default(14),
    /** Also mint a temporary link (Logic 2) in the same send. */
    tempLink: z
      .object({
        hours: z.number().int().min(MIN_LINK_HOURS).max(MAX_LINK_HOURS),
        label: z.string().trim().max(80).optional(),
      })
      .optional(),
    transport: z.literal("s3").default("s3"),
  })
  .refine((v) => v.clientIds.length > 0 || v.tempLink, {
    error: "Pick at least one client, or create a temporary link.",
  });

export const PresignBody = z.object({
  deliveryId: z.string().min(1).max(64),
  keys: z.array(z.string().min(1).max(1024)).min(1).max(50),
  /** Present for guests on /t/[token]; absent when a session cookie is used. */
  token: z.string().min(1).max(200).optional(),
});

export const ProgressBody = z.object({
  deliveryId: z.string().min(1).max(64),
  status: z.enum([
    "queued",
    "downloading",
    "verifying",
    "completed",
    "error",
    "canceled",
  ]),
  progress: z.number().min(0).max(100),
  bytesDone: z.number().int().nonnegative(),
  currentFile: z.string().max(1024).optional(),
  error: z.string().max(500).optional(),
});

export const CreateUploadBody = z.object({
  batchId: z.string().min(1).max(64),
  relpath: z.string().min(1).max(1024),
  size: z.number().int().nonnegative(),
  contentType: z.string().max(200).optional(),
});

export const PresignPartsBody = z.object({
  key: z.string().min(1).max(1024),
  uploadId: z.string().min(1).max(400),
  partNumbers: z.array(z.number().int().min(1).max(10_000)).min(1).max(100),
});

export const CompleteUploadBody = z.object({
  key: z.string().min(1).max(1024),
  uploadId: z.string().min(1).max(400),
  parts: z
    .array(
      z.object({
        PartNumber: z.number().int().min(1).max(10_000),
        ETag: z.string().min(1).max(200),
      }),
    )
    .min(1)
    .max(10_000),
});

export const AbortUploadBody = z.object({
  key: z.string().min(1).max(1024),
  uploadId: z.string().min(1).max(400),
});

/** Uniform failure shape so client components can surface one message. */
export function badRequest(error: z.ZodError): Response {
  const first = error.issues[0];
  return Response.json(
    { error: first?.message ?? "Invalid request.", field: first?.path?.[0] },
    { status: 400 },
  );
}
