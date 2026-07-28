import { db } from "@/lib/firebase/admin";
import { handler, requireApiRole, HttpError } from "@/lib/auth/session";
import { CreateShareLinkBody, badRequest } from "@/lib/schemas";
import { createShareLink } from "@/lib/data/links";

export const POST = handler(async (request) => {
  const session = await requireApiRole("admin");

  const parsed = CreateShareLinkBody.safeParse(await request.json());
  if (!parsed.success) return badRequest(parsed.error);
  const { deliveryId, hours, label } = parsed.data;

  const delivery = await db().collection("deliveries").doc(deliveryId).get();
  if (!delivery.exists) throw new HttpError(404, "No such delivery.");
  if (delivery.data()?.status !== "ready") {
    throw new HttpError(409, "That delivery has been revoked.");
  }

  const link = await createShareLink({
    deliveryId,
    hours,
    label,
    createdBy: session.uid,
  });

  // The URL contains the only copy of the raw token.
  return Response.json({ url: link.url, expiresInHours: hours });
});
