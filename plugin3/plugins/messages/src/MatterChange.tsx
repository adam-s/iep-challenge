/**
 * MatterChange — the IEP-as-pull-request conversation for a MATTER, for mounting
 * on matter-scoped surfaces (the student detail "Change" tab). Resolves the
 * matter's newest IEP document (the "pull request") and renders the shared
 * ThreadView on it. The student page passes only a matterId; this owns the
 * matter → IEP resolution so the host stays a thin mounter.
 */
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Grid, GridColumn, Heading } from "@keystone/ui";
import { useApi, useIdentity } from "@keystone/frontend-plugin-api";
import { messagesApiRef } from "./api.js";
import { ThreadView } from "./ThreadView.js";
import { useMatterEvents } from "./useMatterEvents.js";
import { Timeline } from "./timeline/Timeline.js";
import { eventItem } from "./timeline/items.js";

/** The "change" on a student's matter is their IEP. */
const IEP_DOC_TYPE = "iep";

/**
 * MatterChange owns the Change tab's two-column layout: the conversation/timeline on
 * the left, a side rail on the right. The rail carries the matter's STAGE ACTIONS
 * (request consent, propose evaluation, … — `actions`) above the IEP participants
 * (`sidePanel`). Actions show in BOTH states: once the IEP exists they ride into the
 * thread's rail; before it (consent/eval run-up) they ride beside the milestone list,
 * so a stage can always be advanced from here. (The status/data is on the timeline,
 * so the action regions are buttons only — never reprint the values here.)
 */
export function MatterChange(props: {
  readonly matterId: string;
  readonly mergeBox?: ReactNode;
  readonly sidePanel?: ReactNode;
  readonly actions?: ReactNode;
}) {
  const client = useApi(messagesApiRef);
  const principal = useIdentity();
  // The matter's workflow milestones (evaluation, consent, …) — they interleave
  // into the IEP thread once it exists, and stand alone as the timeline before it.
  const matterEvents = useMatterEvents(props.matterId);
  const q = useQuery({
    queryKey: ["messages", "matter-doc", props.matterId, IEP_DOC_TYPE, principal.id],
    queryFn: () => client.findMatterDocument.query({ matterId: props.matterId, docType: IEP_DOC_TYPE }),
  });

  if (q.isPending) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (q.isError) return <p className="text-sm text-destructive">Couldn’t load the change.</p>;
  if (q.data) {
    // The IEP exists — the merge box + side rail ride into the shared ThreadView slots;
    // the stage actions sit above the IEP participants. Milestones interleave as events.
    const side = props.actions != null ? <div className="grid gap-6">{props.actions}{props.sidePanel}</div> : props.sidePanel;
    return <ThreadView documentId={q.data.documentId} mergeBox={props.mergeBox} sidePanel={side} extraEvents={matterEvents.data ?? []} />;
  }

  // No IEP yet — the change is still the run-up to it (consent, evaluation). The
  // milestones (or an empty hint) sit left; the stage actions ride the same rail so
  // staff can start the first stage with no IEP on file.
  const milestones = matterEvents.data ?? [];
  const main =
    milestones.length === 0 ? (
      <p className="text-sm text-muted-foreground">No change on file for this student yet.</p>
    ) : (
      <div className="grid max-w-3xl gap-4 min-w-0">
        <Heading level={2}>Change</Heading>
        <Timeline items={milestones.map(eventItem)} />
      </div>
    );
  if (props.actions == null) return main;
  return (
    <Grid gap="lg">
      <GridColumn span={{ base: 12, md: 8 }}>{main}</GridColumn>
      <GridColumn span={{ base: 12, md: 4 }}>
        <aside className="min-w-0">{props.actions}</aside>
      </GridColumn>
    </Grid>
  );
}
