import { AppHeader } from "@/components/AppHeader";
import { requireRole } from "@/lib/auth/session";
import { clientLabel } from "@/lib/data/clients";

/**
 * The header needs the session, so it is fetched here. The access check is
 * repeated in every page below — layouts don't re-run on client-side
 * navigation, so this one is defence in depth, not the gate.
 */
export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireRole("client", "/portal");
  const name = await clientLabel(session.clientId);

  return (
    <>
      <AppHeader clientName={name} email={session.email} />
      {children}
    </>
  );
}
