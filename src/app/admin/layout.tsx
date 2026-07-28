import { AdminShell } from "@/components/admin/AdminShell";
import { requireRole } from "@/lib/auth/session";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireRole("admin", "/admin");
  return <AdminShell email={session.email}>{children}</AdminShell>;
}
