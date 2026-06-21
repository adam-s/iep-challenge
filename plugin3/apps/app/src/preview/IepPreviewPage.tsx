/**
 * TEMP PREVIEW — the composed IEP change page, assembled from the approved
 * @keystone/ui elements with STATIC sample data shaped exactly like the real
 * DTOs (IepView / ArdView). NOT wired to the backend. At /preview/iep, no nav
 * link. Throwaway — delete once the real wired page lands.
 *
 * Honors the guardrails (doc §6): the gate denominator is `requiredRoles`
 * (not allSigned); the action is "put into effect" (not "merge"); posture is
 * first-class; sections show no diff badges.
 */
import {
  PageLayout,
  PageHeader,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Badge,
  StatusPill,
  Button,
  Text,
  type StatusTone,
} from "@keystone/ui";

// ── sample data, shaped like the real DTOs ──────────────────────────────────
type Sig = { readonly role: string; readonly signedAt: string | null; readonly posture: string | null };
type Part = {
  readonly requiredRole: string;
  readonly attendedAt?: string;
  readonly excused?: { readonly agreementOnFile: boolean };
};

const iep: {
  readonly matterId: string;
  readonly state: string;
  readonly title: string;
  readonly sections: Record<string, string>;
  readonly signatures: readonly Sig[];
} = {
  matterId: "matter_demo",
  state: "draft",
  title: "Annual IEP — 2026 review",
  sections: {
    "Present levels (PLAAFP)": "Reading fluency at a 2nd-grade level; strong verbal comprehension and number sense.",
    "Annual goals": "Increase oral reading fluency to 80 wpm at 90% accuracy by May 2027 (baseline 42 wpm).",
    "Special education & related services": "Resource reading 5×/wk · 45 min; speech-language 2×/wk · 30 min.",
    "Placement / LRE": "General education with pull-out resource support — 78% of the day in the gen-ed setting.",
  },
  signatures: [
    { role: "parent", signedAt: "2026-05-20", posture: "agree" },
    { role: "lea_representative", signedAt: "2026-05-20", posture: "agree_with_exceptions" },
  ],
};

const ard: {
  readonly state: string;
  readonly requiredRoles: readonly string[];
  readonly participants: readonly Part[];
  readonly quorumMet: boolean;
} = {
  state: "adjourned_recording",
  requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
  participants: [
    { requiredRole: "parent", attendedAt: "2026-05-20" },
    { requiredRole: "lea_representative", attendedAt: "2026-05-20" },
    { requiredRole: "special_ed_teacher", attendedAt: "2026-05-20" },
  ],
  quorumMet: true,
};

// ── presenters ──────────────────────────────────────────────────────────────
const ROLE_LABEL: Record<string, string> = {
  parent: "Parent",
  lea_representative: "LEA representative",
  special_ed_teacher: "Special-ed teacher",
  gen_ed_teacher: "Gen-ed teacher",
  evaluator: "Evaluator",
  case_manager: "Case manager",
  student: "Student",
};
const POSTURE_LABEL: Record<string, string> = {
  agree: "Agree",
  agree_with_exceptions: "Agree w/ exceptions",
  disagree: "Disagree",
};

function ardStatus(state: string): { label: string; tone: StatusTone } {
  switch (state) {
    case "active":
      return { label: "In force", tone: "success" };
    case "adjourned_recording":
      return { label: "Awaiting signatures", tone: "info" };
    case "in_meeting":
      return { label: "In meeting", tone: "info" };
    case "recess_pending":
      return { label: "Recess — parent disagreed", tone: "warning" };
    case "forced_implementation":
      return { label: "Forced implementation", tone: "warning" };
    default:
      return { label: state.replace(/_/g, " "), tone: "neutral" };
  }
}

type RoleRow = { tone: StatusTone; status: string; posture?: string | null; signedAt: string | null };
function roleRow(role: string): RoleRow {
  const sig = iep.signatures.find((s) => s.role === role);
  const part = ard.participants.find((p) => p.requiredRole === role);
  if (sig?.signedAt) return { tone: "success", status: "Signed", posture: sig.posture, signedAt: sig.signedAt };
  if (part?.excused?.agreementOnFile) return { tone: "warning", status: "Excused", signedAt: null };
  return { tone: "danger", status: "Missing", signedAt: null };
}

// ── page ──────────────────────────────────────────────────────────────────
export function IepPreviewPage() {
  const status = ardStatus(ard.state);
  const headLabel = iep.state === "active" ? "In force (HEAD)" : "Open change";
  const completed = ard.requiredRoles.filter((r) => roleRow(r).tone !== "danger").length;
  const locked = ["adjourned_recording", "active", "forced_implementation", "superseded"].includes(ard.state);

  return (
    <PageLayout
      variant="detail"
      header={
        <div className="grid gap-2">
          <PageHeader eyebrow={`Student · ${iep.matterId}`} title={iep.title} />
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill tone={status.tone}>{status.label}</StatusPill>
            <Badge variant="outline">{headLabel}</Badge>
          </div>
        </div>
      }
    >
      {/* Finalization gate */}
      <Card>
        <CardHeader>
          <CardTitle>Put into effect</CardTitle>
          <CardDescription>
            {completed} of {ard.requiredRoles.length} required roles complete (§300.321)
            {ard.quorumMet ? " · quorum met" : ""}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid">
          {ard.requiredRoles.map((role) => {
            const r = roleRow(role);
            return (
              <div key={role} className="flex items-center gap-3 border-b py-2.5 last:border-b-0">
                <span className="w-48 text-sm text-foreground">{ROLE_LABEL[role] ?? role}</span>
                <StatusPill tone={r.tone}>{r.status}</StatusPill>
                {r.posture ? (
                  <span className="text-xs text-muted-foreground">{POSTURE_LABEL[r.posture] ?? r.posture}</span>
                ) : null}
                <span className="ml-auto text-xs text-muted-foreground">{r.signedAt ?? "—"}</span>
              </div>
            );
          })}
        </CardContent>
        <CardFooter className="flex-col items-start gap-2">
          <Button disabled>Finalize — put into effect</Button>
          <p className="text-xs text-muted-foreground">
            Preconditions: notice sent · meeting convened. A parent signature is a recorded posture, not
            consent — disagreement opens a recess + prior written notice.
          </p>
        </CardFooter>
      </Card>

      {/* Meeting / review */}
      <Card>
        <CardHeader>
          <CardTitle>Meeting / review</CardTitle>
        </CardHeader>
        <CardContent className="grid">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <StatusPill tone={status.tone}>{status.label}</StatusPill>
            {ard.quorumMet ? (
              <StatusPill tone="success">Quorum met</StatusPill>
            ) : (
              <StatusPill tone="danger">No quorum</StatusPill>
            )}
          </div>
          {ard.participants.map((p) => (
            <div key={p.requiredRole} className="flex items-center gap-3 border-b py-2 last:border-b-0">
              <span className="w-48 text-sm text-foreground">{ROLE_LABEL[p.requiredRole] ?? p.requiredRole}</span>
              {p.attendedAt ? (
                <StatusPill tone="success">Attended</StatusPill>
              ) : p.excused?.agreementOnFile ? (
                <StatusPill tone="warning">Excused</StatusPill>
              ) : (
                <StatusPill tone="danger">Absent</StatusPill>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* The plan (read-only) */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>The plan</CardTitle>
          {locked ? <StatusPill tone="neutral">Locked</StatusPill> : <Badge variant="outline">Editable</Badge>}
        </CardHeader>
        <CardContent className="grid gap-4">
          {Object.entries(iep.sections).map(([key, val]) => (
            <div key={key} className="grid gap-1">
              <h3 className="text-sm font-semibold text-foreground">{key}</h3>
              <Text tone="muted">{val}</Text>
            </div>
          ))}
        </CardContent>
      </Card>
    </PageLayout>
  );
}
