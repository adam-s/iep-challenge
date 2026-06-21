import { redirect } from "next/navigation";
import { getActingPersona } from "@/lib/rights/persona";
import { AdminShell } from "@/components/admin/AdminShell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const persona = await getActingPersona();
  if (persona.kind !== "administrator") {
    redirect("/");
  }
  return <AdminShell actorName={persona.displayName}>{children}</AdminShell>;
}
