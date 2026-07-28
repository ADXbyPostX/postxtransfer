import { ComposeWizard } from "@/components/admin/ComposeWizard";
import { requireRole } from "@/lib/auth/session";
import { listClients } from "@/lib/data/clients";

export default async function AdminSendPage({
  searchParams,
}: {
  searchParams: Promise<{ client?: string }>;
}) {
  await requireRole("admin", "/admin/send");

  const { client } = await searchParams;
  const clients = (await listClients()).filter((c) => c.status === "active");
  const initialClientId = clients.some((c) => c.id === client)
    ? client
    : undefined;

  return (
    <>
      <header className="mb-8">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-faint">
          PostX operations
        </p>
        <h1 className="mt-2 font-display text-3xl font-medium tracking-tight">
          New transfer
        </h1>
      </header>

      <ComposeWizard
        clients={clients.map((c) => ({ id: c.id, name: c.name }))}
        initialClientId={initialClientId}
      />
    </>
  );
}
