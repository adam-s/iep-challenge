import { redirect } from "next/navigation";
import { getActingPersona } from "@/lib/rights/persona";
import { AdminOverview } from "./AdminOverview";

export default async function AdminPage() {
  const persona = await getActingPersona();
  if (persona.kind !== "administrator") redirect("/");

  return <AdminOverview actorName={persona.displayName} />;
}
