import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StateChartView } from "@/components/viz/StateChartView";
import { MACHINE_LEGAL_ANCHOR, MACHINE_SUMMARY } from "@/lib/viz/machines-registry";

export default function MachinePage() {
  return (
    <main className="flex flex-1 flex-col gap-4 p-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-tight">
          ARD lifecycle — bare machine
        </h2>
        <p className="text-sm text-muted-foreground">{MACHINE_SUMMARY["ard-lifecycle"]}</p>
        <p className="text-xs font-mono text-muted-foreground">
          {MACHINE_LEGAL_ANCHOR["ard-lifecycle"]}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">States, transitions, and guards</CardTitle>
          <CardDescription>
            Drag to pan, wheel to zoom, double-click to reset.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <StateChartView
            subject={{
              kind: "state-chart",
              id: "ard-lifecycle:bare",
              label: "ARD lifecycle",
              machineId: "ard-lifecycle",
              currentState: "proposed",
              trajectory: [],
              legalAnchor: MACHINE_LEGAL_ANCHOR["ard-lifecycle"],
            }}
          />
        </CardContent>
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Guards</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <Guard
              name="quorumPresent"
              location="convene_meeting"
              statute="§300.321 · 19 TAC §89.1050(d)"
              description="Every required role must be attended or excused-with-input."
            />
            <Guard
              name="recessAllowed"
              location="disagree_on_required_elements"
              statute="19 TAC §89.1055(p)(1)"
              description="Blocked when student presents active physical danger or expellable offense."
            />
            <Guard
              name="recordingPasses"
              location="compile_deliberations"
              statute="OBL-045 · 19 TAC §89.1050(o)"
              description="Six-key special-factors checklist complete and every required role signed or excused-with-input."
            />
            <Guard
              name="amendmentInScope"
              location="amend_without_meeting"
              statute="34 CFR §300.324(a)(4) · 19 TAC §89.1050(j)"
              description="Every field in the scope diff must be green-zone (no placement, eligibility, MDR, goal-text, or consent-requiring changes)."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Terminal & special paths</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-muted-foreground">
            <p>
              <code className="font-mono">finalized</code> is the IEP lock — but not a
              terminal state. It admits three self-loops:
              <code className="font-mono ml-1">amend_without_meeting</code> (guarded),
              <code className="font-mono ml-1">sign_amendment</code>,
              <code className="font-mono ml-1">revoke_amendment</code>.
            </p>
            <p>
              The <code className="font-mono">forced_implementation</code> branch is the
              fail-safe when recess expires without agreement: district issues a PWN +
              Notice of Procedural Safeguards and waits the 5-school-day implementation
              delay before reaching <code className="font-mono">finalized</code>.
            </p>
            <p>
              <code className="font-mono">waive_5_day_notice</code> from
              <code className="font-mono ml-1">proposed</code> is the parental-waiver
              shortcut: signed waiver bypasses the 5-school-day clock.
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

function Guard({
  name,
  location,
  statute,
  description,
}: {
  name: string;
  location: string;
  statute: string;
  description: string;
}) {
  return (
    <div className="rounded border bg-muted/30 p-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-sm">{name}</span>
        <span className="font-mono text-[10px] text-muted-foreground">{location}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      <p className="mt-1 font-mono text-[10px] text-muted-foreground">{statute}</p>
    </div>
  );
}
