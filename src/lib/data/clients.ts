import "server-only";
import { cache } from "react";
import { db } from "@/lib/firebase/admin";
import type { ClientDoc } from "@/lib/types";

export type Client = {
  id: string;
  name: string;
  contactEmail: string;
  status: "active" | "disabled";
  notes?: string;
  createdAt: number;
};

function toClient(id: string, data: ClientDoc): Client {
  return {
    id,
    name: data.name,
    contactEmail: data.contactEmail,
    status: data.status,
    notes: data.notes,
    createdAt: data.createdAt?.toMillis() ?? 0,
  };
}

export const getClient = cache(async (id: string): Promise<Client | null> => {
  const snap = await db().collection("clients").doc(id).get();
  const data = snap.data() as ClientDoc | undefined;
  return snap.exists && data ? toClient(snap.id, data) : null;
});

export async function listClients(): Promise<Client[]> {
  const snap = await db().collection("clients").orderBy("name").get();
  return snap.docs.map((d) => toClient(d.id, d.data() as ClientDoc));
}

/** Header fallback: a client whose profile vanished still gets a usable label. */
export async function clientLabel(clientId?: string): Promise<string> {
  if (!clientId) return "PostX client";
  const client = await getClient(clientId).catch(() => null);
  return client?.name ?? "PostX client";
}
