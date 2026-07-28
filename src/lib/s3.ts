import "server-only";
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  S3Client,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3Env } from "@/lib/env";

let client: S3Client | null = null;

function s3(): S3Client {
  if (client) return client;
  const env = s3Env();
  client = new S3Client({
    region: env.AWS_REGION,
    credentials: {
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
    },
  });
  return client;
}

export function bucket(): string {
  return s3Env().PXT_S3_BUCKET;
}

/**
 * Download URL lifetime. Callers get the absolute expiry back so the download
 * engine can re-presign before it lapses instead of dying on a 403 — the exact
 * gap that made the legacy client fail on long DCP pulls.
 */
export const GET_EXPIRES_IN = 3600;
/** Guest links are re-presigned more often so revocation bites sooner. */
export const GUEST_GET_EXPIRES_IN = 900;

export async function presignGet(
  key: string,
  expiresIn: number = GET_EXPIRES_IN,
): Promise<string> {
  return getSignedUrl(
    s3(),
    new GetObjectCommand({ Bucket: bucket(), Key: key }),
    { expiresIn },
  );
}

export type S3Listing = {
  folders: string[];
  files: { key: string; size: number }[];
  nextToken?: string;
};

/** One level only — `Delimiter` keeps DCP folders collapsed for the browser UI. */
export async function listPrefix(
  prefix: string,
  continuationToken?: string,
): Promise<S3Listing> {
  const res = await s3().send(
    new ListObjectsV2Command({
      Bucket: bucket(),
      Prefix: prefix,
      Delimiter: "/",
      MaxKeys: 1000,
      ContinuationToken: continuationToken,
    }),
  );

  return {
    folders: (res.CommonPrefixes ?? [])
      .map((p) => p.Prefix)
      .filter((p): p is string => Boolean(p)),
    files: (res.Contents ?? [])
      .filter((o) => o.Key && o.Key !== prefix && !o.Key.endsWith("/"))
      .map((o) => ({ key: o.Key as string, size: o.Size ?? 0 })),
    nextToken: res.NextContinuationToken,
  };
}

/** Every object under a prefix, paged out. DCPs are flat, so this is the tree. */
export async function listPrefixDeep(
  prefix: string,
  limit = 20_000,
): Promise<{ key: string; size: number }[]> {
  const out: { key: string; size: number }[] = [];
  let token: string | undefined;

  do {
    const res = await s3().send(
      new ListObjectsV2Command({
        Bucket: bucket(),
        Prefix: prefix,
        MaxKeys: 1000,
        ContinuationToken: token,
      }),
    );
    for (const o of res.Contents ?? []) {
      if (!o.Key || o.Key.endsWith("/")) continue;
      out.push({ key: o.Key, size: o.Size ?? 0 });
      if (out.length >= limit) return out;
    }
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);

  return out;
}

/** S3 allows 10k parts; 16 MiB keeps a 160 GB upload inside that ceiling. */
export const MIN_PART_SIZE = 16 * 1024 * 1024;

export function partSizeFor(totalBytes: number): number {
  return Math.max(MIN_PART_SIZE, Math.ceil(totalBytes / 9_000));
}

export async function createMultipart(
  key: string,
  contentType?: string,
): Promise<string> {
  const res = await s3().send(
    new CreateMultipartUploadCommand({
      Bucket: bucket(),
      Key: key,
      ContentType: contentType,
    }),
  );
  if (!res.UploadId) throw new Error("S3 did not return an UploadId.");
  return res.UploadId;
}

export async function presignParts(
  key: string,
  uploadId: string,
  partNumbers: number[],
): Promise<{ partNumber: number; url: string }[]> {
  return Promise.all(
    partNumbers.map(async (partNumber) => ({
      partNumber,
      url: await getSignedUrl(
        s3(),
        new UploadPartCommand({
          Bucket: bucket(),
          Key: key,
          UploadId: uploadId,
          PartNumber: partNumber,
        }),
        { expiresIn: GET_EXPIRES_IN },
      ),
    })),
  );
}

export async function completeMultipart(
  key: string,
  uploadId: string,
  parts: { PartNumber: number; ETag: string }[],
): Promise<void> {
  await s3().send(
    new CompleteMultipartUploadCommand({
      Bucket: bucket(),
      Key: key,
      UploadId: uploadId,
      MultipartUpload: {
        Parts: [...parts].sort((a, b) => a.PartNumber - b.PartNumber),
      },
    }),
  );
}

export async function abortMultipart(
  key: string,
  uploadId: string,
): Promise<void> {
  await s3().send(
    new AbortMultipartUploadCommand({
      Bucket: bucket(),
      Key: key,
      UploadId: uploadId,
    }),
  );
}
