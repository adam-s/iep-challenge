import {
  MACHINE_LABEL,
  MACHINE_LEGAL_ANCHOR,
  MACHINE_SUMMARY,
  type MachineId,
} from "@iep/domain/machines";
import { StateChartView } from "@iep/ui/viz";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { adminNav } from "../../../lib/admin-nav";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

// Bare state-chart viewer. Admin/auditor lens onto the typed machines
// in `@iep/domain/machines`. Lifts `StateChartView` from `@iep/ui/viz`
// to render the chart, sits it next to a Guards side panel naming each
// named guard, its source file, legal anchor, and plain-language
// description. Read-only debug surface.
//
// TODO: extend `@iep/domain/machines` registry to expose
// evaluation-pipeline, pwn-lifecycle, and discipline machines so the
// selector can switch between all four. v1 ships ARD only — that's
// the only machine in `MACHINE_BY_ID` today.

interface RouteSearch {
  searchParams?: Promise<{ machine?: string }>;
}

// Currently the only MachineId is "ard-lifecycle" — see
// packages/domain/src/machines/registry.ts. When the registry grows,
// this list grows with it (and we replace this with `Object.keys`).
const AVAILABLE_MACHINES: MachineId[] = ["ard-lifecycle"];

const ARD_GUARDS: GuardEntry[] = [
  {
    name: "quorumPresent",
    location: "convene_meeting",
    source: "packages/domain/src/machines/ard/machine.ts",
    statute: "§300.321 · 19 TAC §89.1050(d)",
    description:
      "Every required role must be attended or excused-with-input before the meeting can convene.",
  },
  {
    name: "recessAllowed",
    location: "disagree_on_required_elements",
    source: "packages/domain/src/machines/ard/machine.ts",
    statute: "19 TAC §89.1055(p)(1)",
    description:
      "Blocked when the student presents active physical danger or an expellable offense — district can't recess past those conditions.",
  },
  {
    name: "recordingPasses",
    location: "compile_deliberations",
    source: "packages/domain/src/machines/ard/finalization-gate.ts",
    statute: "OBL-045 · 19 TAC §89.1050(o)",
    description:
      "Six-key special-factors checklist complete and every required role signed or excused-with-input before finalization.",
  },
  {
    name: "amendmentInScope",
    location: "amend_without_meeting",
    source: "packages/domain/src/machines/ard/amendment-scope.ts",
    statute: "34 CFR §300.324(a)(4) · 19 TAC §89.1050(j)",
    description:
      "Every field in the scope diff must be green-zone — no placement, eligibility, MDR, goal-text, or consent-requiring changes.",
  },
];

export default async function AdminMachinePage({ searchParams }: RouteSearch) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator", "auditor"]);

  const requested = (await searchParams)?.machine?.trim() ?? "";
  const machineId: MachineId =
    AVAILABLE_MACHINES.includes(requested as MachineId)
      ? (requested as MachineId)
      : "ard-lifecycle";

  // Initial state for the chosen machine. Today there's exactly one
  // machine, so this is a static lookup. When the registry grows, swap
  // this for a `MACHINE_INITIAL_STATE[machineId]` mapping (or read
  // `machine.config.initial` if the registry doesn't surface it).
  const initialState = machineId === "ard-lifecycle" ? "proposed" : "proposed";

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow={`${persona.kind === "auditor" ? "Auditor" : "Administrator"} · State machines`}
        title={`${MACHINE_LABEL[machineId]} — bare machine`}
        description={MACHINE_SUMMARY[machineId]}
      />
      <div
        className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <MachinePicker current={machineId} />
        <ChartCard machineId={machineId} initialState={initialState} />
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <GuardsPanel guards={ARD_GUARDS} />
          <SpecialPaths />
        </div>
      </div>
    </AppShell>
  );
}

function MachinePicker({ current }: { current: MachineId }) {
  // TODO: expand to evaluation, pwn, discipline once exposed via the
  // @iep/domain/machines registry. The dropdown is a no-op today but
  // sets the shape for the multi-machine future.
  return (
    <form
      action="/admin/machine"
      method="get"
      className="mb-5 flex flex-wrap items-center gap-2"
    >
      <label
        htmlFor="machine"
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{ color: "var(--shell-muted)" }}
      >
        Machine
      </label>
      <select
        id="machine"
        name="machine"
        defaultValue={current}
        className="min-w-[240px] rounded-md border bg-white px-3 py-2 text-sm"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-ink)",
        }}
      >
        {AVAILABLE_MACHINES.map((id) => (
          <option key={id} value={id}>
            {MACHINE_LABEL[id]}
          </option>
        ))}
      </select>
      <button
        type="submit"
        className="rounded-md px-4 py-2 text-sm font-medium text-white"
        style={{ background: "var(--shell-ink)" }}
      >
        View
      </button>
      <span
        className="ml-auto font-mono text-[11px]"
        style={{ color: "var(--shell-muted)" }}
      >
        {MACHINE_LEGAL_ANCHOR[current] ?? ""}
      </span>
    </form>
  );
}

function ChartCard({
  machineId,
  initialState,
}: {
  machineId: MachineId;
  initialState: string;
}) {
  return (
    <section
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header className="mb-4">
        <h2
          className="text-base font-semibold tracking-tight"
          style={{ color: "var(--shell-ink)" }}
        >
          States, transitions, and guards
        </h2>
        <p
          className="mt-1 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          Drag to pan, wheel to zoom, double-click to reset.
        </p>
      </header>
      <StateChartView
        subject={{
          kind: "state-chart",
          id: `${machineId}:bare`,
          label: MACHINE_LABEL[machineId],
          machineId,
          currentState: initialState,
          trajectory: [],
          legalAnchor: MACHINE_LEGAL_ANCHOR[machineId],
        }}
      />
    </section>
  );
}

interface GuardEntry {
  name: string;
  location: string;
  source: string;
  statute: string;
  description: string;
}

function GuardsPanel({ guards }: { guards: GuardEntry[] }) {
  return (
    <section
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header className="mb-3">
        <h2
          className="text-base font-semibold tracking-tight"
          style={{ color: "var(--shell-ink)" }}
        >
          Guards
        </h2>
        <p
          className="mt-1 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          Named guards on this machine, with their source and legal
          anchor.
        </p>
      </header>
      <ul className="space-y-3">
        {guards.map((guard) => (
          <li
            key={guard.name}
            className="rounded-md border p-3"
            style={{
              borderColor: "var(--shell-hairline)",
              background: "#fafaff",
            }}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span
                className="font-mono text-sm font-medium"
                style={{ color: "var(--shell-ink)" }}
              >
                {guard.name}
              </span>
              <span
                className="font-mono text-[10px]"
                style={{ color: "var(--shell-muted)" }}
              >
                {guard.location}
              </span>
            </div>
            <p
              className="mt-1.5 text-xs leading-relaxed"
              style={{ color: "var(--shell-muted)" }}
            >
              {guard.description}
            </p>
            <p
              className="mt-2 font-mono text-[10px]"
              style={{ color: "var(--shell-muted)" }}
            >
              {guard.statute}
            </p>
            <p
              className="mt-1 font-mono text-[10px]"
              style={{ color: "var(--shell-muted)", opacity: 0.7 }}
            >
              {guard.source}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SpecialPaths() {
  return (
    <section
      className="rounded-lg border bg-white p-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header className="mb-3">
        <h2
          className="text-base font-semibold tracking-tight"
          style={{ color: "var(--shell-ink)" }}
        >
          Terminal &amp; special paths
        </h2>
      </header>
      <div
        className="space-y-3 text-xs leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        <p>
          <code className="font-mono">finalized</code> is the IEP lock &mdash; but
          not a terminal state. It admits three self-loops:
          <code className="font-mono ml-1">amend_without_meeting</code> (guarded),
          <code className="font-mono ml-1">sign_amendment</code>,
          <code className="font-mono ml-1">revoke_amendment</code>.
        </p>
        <p>
          The <code className="font-mono">forced_implementation</code> branch is
          the fail-safe when recess expires without agreement: district issues a
          PWN + Notice of Procedural Safeguards and waits the 5-school-day
          implementation delay before reaching{" "}
          <code className="font-mono">finalized</code>.
        </p>
        <p>
          <code className="font-mono">waive_5_day_notice</code> from{" "}
          <code className="font-mono">proposed</code> is the parental-waiver
          shortcut: signed waiver bypasses the 5-school-day clock.
        </p>
      </div>
    </section>
  );
}
