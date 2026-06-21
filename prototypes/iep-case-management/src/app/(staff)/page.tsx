import { redirect } from "next/navigation";
import {
  PageHeader,
  PageShell,
  TrustSignal,
} from "@/components/primitives";
import { getActingPersona } from "@/lib/rights/persona";
import { getNow } from "@/lib/clock/now";
import { AdminOverview } from "./admin/AdminOverview";
import { CaseManagerOverview } from "./CaseManagerOverview";
import { SpedTeacherOverview } from "./SpedTeacherOverview";

export default async function StaffHomePage() {
  const persona = await getActingPersona();
  if (persona.kind === "family") redirect("/family");
  // Gen-ed teachers and related-service providers belong on the between-bells
  // /today surface — their mental model is per-period, not per-student.
  if (
    persona.kind === "gen_ed_teacher" ||
    persona.kind === "related_service_provider"
  ) {
    redirect("/today");
  }
  if (persona.kind === "special_ed_teacher") {
    return <SpedTeacherOverview persona={persona} />;
  }
  if (persona.kind === "administrator") {
    return <AdminOverview actorName={persona.displayName} />;
  }
  if (persona.kind === "case_manager") {
    return <CaseManagerOverview persona={persona} />;
  }
  return <FallbackHome name={persona.displayName} />;
}

async function FallbackHome({ name }: { name: string }) {
  const today = await getNow();
  return (
    <PageShell>
      <PageHeader
        eyebrow={`${greeting(today)} · ${name}`}
        title="No persona-specific surface configured."
      />
      <TrustSignal
        headline="Nothing to show yet."
        detail="Switch personas with the actor switcher to see a tailored overview."
        asOf={today.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
        })}
      />
    </PageShell>
  );
}

function greeting(d: Date): string {
  const h = d.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}
