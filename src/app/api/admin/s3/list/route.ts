import { handler, requireApiRole, HttpError } from "@/lib/auth/session";
import { listPrefix, listPrefixDeep } from "@/lib/s3";

/**
 * Bucket browser backend.
 *  ?prefix=DCP/            → one level (folders + loose files)
 *  ?prefix=DCP/FILM/&deep=1 → every object beneath, for selecting a whole DCP
 */
export const GET = handler(async (request) => {
  await requireApiRole("admin");

  const url = new URL(request.url);
  const prefix = url.searchParams.get("prefix") ?? "";
  const deep = url.searchParams.get("deep") === "1";

  // Keys are opaque to us but a traversal-looking prefix is never legitimate.
  if (prefix.includes("..") || prefix.startsWith("/")) {
    throw new HttpError(400, "Invalid prefix.");
  }

  if (deep) {
    if (!prefix) throw new HttpError(400, "A prefix is required.");
    const objects = await listPrefixDeep(prefix);
    return Response.json({
      prefix,
      files: objects,
      bytes: objects.reduce((sum, o) => sum + o.size, 0),
    });
  }

  const listing = await listPrefix(
    prefix,
    url.searchParams.get("cursor") ?? undefined,
  );
  return Response.json({ prefix, ...listing });
});
