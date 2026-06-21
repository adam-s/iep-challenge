import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface ParentViewProps {
  student: {
    id: string;
    legalName: string;
    preferredName: string | null;
    gradeLevel: string | null;
    schoolName: string | null;
  };
  activeIep: {
    id: string;
    versionNumber: number;
    effectiveAt: string;
    summary: string | null;
  } | null;
  goals: { id: string; domain: string; statement: string }[];
  supports: { id: string; supportType: string; description: string }[];
}

/**
 * Stripped, plain-language student view rendered when the acting persona
 * is a guardian. Same data layer; different lens.
 */
export function ParentView(props: ParentViewProps) {
  const name = props.student.preferredName ?? props.student.legalName;
  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          Family view
        </p>
        <h2 className="text-2xl font-semibold tracking-tight">{name}</h2>
        <p className="text-sm text-muted-foreground">
          {props.student.gradeLevel ? `Grade ${props.student.gradeLevel}` : ""}
          {props.student.schoolName ? ` · ${props.student.schoolName}` : ""}
        </p>
      </div>

      {!props.activeIep ? (
        <p className="text-sm text-muted-foreground">
          {name} does not have an active IEP at this time.
        </p>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>What {name}&apos;s plan covers</CardTitle>
              <CardDescription>
                Effective {new Date(props.activeIep.effectiveAt).toLocaleDateString()}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm">{props.activeIep.summary ?? "—"}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Goals we&apos;re working on</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {props.goals.length === 0 && (
                <p className="text-muted-foreground">No goals recorded yet.</p>
              )}
              {props.goals.map((g) => (
                <div
                  key={g.id}
                  className="rounded border bg-card px-3 py-2"
                >
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    {g.domain.replace(/_/g, " ")}
                  </p>
                  <p>{g.statement}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Supports in the classroom</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {props.supports.length === 0 && (
                <p className="text-muted-foreground">None recorded.</p>
              )}
              {props.supports.map((s) => (
                <div
                  key={s.id}
                  className="rounded border bg-card px-3 py-2"
                >
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    {s.supportType.replace(/_/g, " ")}
                  </p>
                  <p>{s.description}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}

      <p className="text-xs text-muted-foreground">
        Family view filters out internal case-management notes, other students,
        and staff-only obligations using the rights graph.
      </p>
    </main>
  );
}
