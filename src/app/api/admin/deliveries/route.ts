import { db } from "@/lib/firebase/admin";
import { handler, requireApiRole, HttpError } from "@/lib/auth/session";
import { CreateDeliveryBody, badRequest } from "@/lib/schemas";
import { createDelivery } from "@/lib/data/deliveries";
import type { ClientDoc } from "@/lib/types";

export const POST = handler(async (request) => {
  const session = await requireApiRole("admin");

  const parsed = CreateDeliveryBody.safeParse(await request.json());
  if (!parsed.success) return badRequest(parsed.error);
  const body = parsed.data;

  // A delivery addressed to a disabled or missing client would sit unreadable
  // forever, so refuse it at the door.
  if (body.clientIds.length > 0) {
    const snaps = await db().getAll(
      ...body.clientIds.map((id) => db().collection("clients").doc(id)),
    );
    for (const snap of snaps) {
      const client = snap.data() as ClientDoc | undefined;
      if (!snap.exists || client?.status !== "active") {
        throw new HttpError(400, `Client ${snap.id} is not active.`);
      }
    }
  }

  const result = await createDelivery({ ...body, createdBy: session.uid });
  return Response.json(result);
});
