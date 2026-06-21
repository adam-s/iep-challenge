import type { MeetingsApi } from "../apiRefs.js";
import type { MeetingsStore } from "../store.js";
import { deriveAnnualReviewState } from "../machines/annualReviewDerivation.js";
import type { TimelineNode } from "./MeetingStateTimeline.js";

/**
 * buildMeetingStateTree — pure derivation of the compliance state
 * timeline for ONE meeting. Extracted from MeetingStatePage so the
 * student-level Overview can reuse it (a student record shows the
 * state tree of their most-recent meeting at the top of the center
 * pane, before the activity feed — the at-a-glance "where are we"
 * surface).
 *
 * Returns a depth-first TimelineNode[] tree where each artifact
 * (safeguards delivery, PWN, consent request, signature ceremony)
 * is a top-level node and its lifecycle steps are children. Future
 * events (expected next states) are appended as gray children.
 *
 * Persona-aware in one place: `isFamily` flips actor strings from
 * "Parent" → "You" so the same component reads as "what I need to
 * do" for a family persona and "what the parent will do" for staff.
 */
const ANNUAL_REMINDER_DAYS = 365;
const PWN_ACK_WINDOW_DAYS = 5;

function daysBetween(aIso: string, bMs: number): number {
  const a = Date.parse(aIso);
  if (Number.isNaN(a)) return 0;
  return Math.floor((bMs - a) / (1000 * 60 * 60 * 24));
}

export interface BuildMeetingStateTreeDeps {
  readonly api: MeetingsApi;
  readonly store: MeetingsStore;
  /** Person-id → displayName resolver (typically backed by the
   *  directory plugin's listAvailablePersonas + a Map). */
  readonly nameOf: (id: string | null) => string;
  /**
   * The persona viewing this tree, or null when rendered server-
   * side without an active persona. Replaces the F2-era
   * `isFamily: boolean` so the builder can attach role-aware CTAs
   * (parent acknowledges, case manager sends PWN, signer signs
   * their own row) from a single structured input rather than
   * threading more boolean flags per role.
   */
  readonly viewer: { readonly kind: string; readonly id: string } | null;
}

export async function buildMeetingStateTree(
  meetingId: string,
  deps: BuildMeetingStateTreeDeps,
): Promise<readonly TimelineNode[]> {
  const { api, store, nameOf, viewer } = deps;
  const isFamily = viewer?.kind === "family";
  const isCaseManager = viewer?.kind === "case_manager";
  const meeting = api.getMeeting(meetingId);
  if (meeting === undefined) return [];
  const storedMeeting = store.getMeeting(meetingId);
  const now = Date.now();
  const nodes: TimelineNode[] = [];

  // ── Meeting lifecycle: proposed → notice_sent → convened ────────
  // The chart was previously silent about the two non-trivial
  // steps between "Meeting proposed" (the moment of creation) and
  // "Meeting convened" (the moment of `heldAt`). For meetings
  // sitting in `proposed` or `notice_pending` state, the cm
  // landing on the chart had no row telling them what to do next.
  // S1 surfaces both transitions as their own rows with cm CTAs.
  if (meeting.createdAt !== null) {
    nodes.push({
      id: `${meetingId}:proposed`,
      timestamp: meeting.createdAt,
      status: "done",
      title: "Meeting proposed",
      actor: storedMeeting?.organizerPersonId
        ? nameOf(storedMeeting.organizerPersonId)
        : "System",
      detail: `Required roles: ${(storedMeeting?.requiredRoles ?? []).join(", ") || "none recorded"}`,
    });

    const noticeSent = meeting.noticeSentAt !== null;
    const held = meeting.heldAt !== null;

    if (noticeSent) {
      nodes.push({
        id: `${meetingId}:notice-sent`,
        timestamp: meeting.noticeSentAt,
        status: "done",
        actor: "Case manager",
        title: "Notice sent (§300.322)",
        detail: "5-day clock starts; parent participation enabled",
      });

      // S2: surface the parent-acknowledgement step as its own
      // chart row. Before this insertion, the chart jumped notice-
      // sent → awaiting-convene without naming the parent's job —
      // a parent reading the chart had no row that said "you" and
      // a cm reading it had no row showing what they were waiting
      // for. The two ways the 5-day window closes today:
      //   1. parent waives notice (noticeWaiverSignedAt set), OR
      //   2. 5 calendar days elapse since notice was sent.
      // Either path lets the team convene; until one fires, this
      // row is the active step for the FAMILY persona.
      const noticeSentMs = Date.parse(meeting.noticeSentAt ?? "");
      const daysSinceNotice = Number.isNaN(noticeSentMs)
        ? 0
        : Math.floor((now - noticeSentMs) / (1000 * 60 * 60 * 24));
      const daysRemaining = Math.max(0, 5 - daysSinceNotice);
      const waived = meeting.noticeWaiverSignedAt !== null;
      const ackWindowClosed = waived || daysRemaining === 0;
      if (!held) {
        if (waived) {
          nodes.push({
            id: `${meetingId}:notice-ack`,
            timestamp: meeting.noticeWaiverSignedAt,
            status: "done",
            actor: isFamily ? "You" : "Parent",
            title: "Notice waived by parent",
            detail:
              "Parent waived the 5-day window; team may convene now.",
          });
        } else if (ackWindowClosed) {
          nodes.push({
            id: `${meetingId}:notice-ack`,
            timestamp: null,
            status: "done",
            actor: "Time",
            title: "Notice window elapsed",
            detail:
              "5-day window passed; team may convene without explicit ack.",
          });
        } else {
          const remainingPhrase =
            daysRemaining === 1
              ? "1 day remaining"
              : `${String(daysRemaining)} days remaining`;
          nodes.push({
            id: `${meetingId}:notice-ack`,
            timestamp: null,
            status: "active",
            actor: isFamily ? "You" : "Parent",
            title: isFamily
              ? "Acknowledge meeting notice"
              : "Awaiting parent acknowledgement",
            detail: isFamily
              ? `Notice arrived; you have 5 days to acknowledge (${remainingPhrase}) before the team may convene.`
              : `${remainingPhrase} on the 5-day federal window (§300.322).`,
            ...(isFamily
              ? {
                  cta: {
                    label: "Acknowledge →",
                    href: `/meetings/${meetingId}/compliance`,
                  },
                }
              : {}),
          });
        }
      }
    } else {
      nodes.push({
        id: `${meetingId}:notice-pending`,
        timestamp: null,
        status: "active",
        actor: "Case manager",
        title: "Send notice (§300.322)",
        detail: "Parent must receive the meeting notice 5 days ahead",
        ...(isCaseManager
          ? {
              cta: {
                label: "Send notice →",
                href: `/meetings/${meetingId}/compliance`,
              },
            }
          : {}),
      });
    }

    if (!held) {
      // S2: the convene row is "active" only when the
      // acknowledgement gate above has cleared (waiver signed,
      // 5-day window elapsed, or parent has explicitly ack'd —
      // proxied here by waiver/elapsed since explicit-ack is not
      // a backed action yet). Otherwise the row reads "future"
      // so the parent and the cm both see the correct sequence:
      //   notice sent → parent ack → convene.
      const noticeSentMs = Date.parse(meeting.noticeSentAt ?? "");
      const daysSinceNotice = Number.isNaN(noticeSentMs)
        ? 0
        : Math.floor((now - noticeSentMs) / (1000 * 60 * 60 * 24));
      const waived = meeting.noticeWaiverSignedAt !== null;
      const ackClosed =
        noticeSent && (waived || daysSinceNotice >= 5);
      const conveneActive = noticeSent && ackClosed;
      nodes.push({
        id: `${meetingId}:awaiting-convene`,
        timestamp: null,
        status: conveneActive ? "active" : "future",
        actor: "Case manager",
        title: noticeSent ? "Awaiting convene" : "Then convene the meeting",
        detail: conveneActive
          ? "Team can be convened once everyone arrives"
          : noticeSent
            ? "Once the parent has acknowledged the notice (or the 5-day window has elapsed), the team may convene."
            : "After the 5-day window, the team meets",
        ...(conveneActive && isCaseManager
          ? {
              cta: {
                label: "Convene →",
                href: `/meetings/${meetingId}/compliance`,
              },
            }
          : {}),
        // F4: surface the dependency on the parent-ack row when
        // the convene gate is still closed. Without this, the
        // chart shows "Awaiting convene · future" with no
        // explanation of WHY it isn't active yet.
        ...(noticeSent && !conveneActive
          ? {
              blockedBy: [
                {
                  nodeId: `${meetingId}:notice-ack`,
                  reason: "Parent acknowledgement (5-day federal window)",
                },
              ],
            }
          : {}),
      });
    }
  }

  // ── Safeguards deliveries ────────────────────────────────────────
  const safeguards = store.listSafeguards(meetingId);
  for (let i = 0; i < safeguards.length; i++) {
    const s = safeguards[i];
    if (s === undefined) continue;
    const snap = await store.safeguardsSnapshots.get(s.id);
    const ackd =
      (snap as { value?: unknown } | undefined)?.value === "acknowledged";
    const children: TimelineNode[] = [];
    if (ackd) {
      const daysSince = daysBetween(s.createdAt, now);
      const nextAnnualDays = Math.max(0, ANNUAL_REMINDER_DAYS - daysSince);
      children.push({
        id: `${meetingId}:safeguards:${s.id}:ack`,
        timestamp: s.createdAt,
        status: "done",
        actor: isFamily ? "You" : "Parent",
        title: "Parent acknowledged",
      });
      children.push({
        id: `${meetingId}:safeguards:${s.id}:next-annual`,
        timestamp: null,
        status: "future",
        title: "Next annual delivery required",
        detail: `In ${String(nextAnnualDays)} days (§300.504 — at least 1×/year)`,
      });
    } else {
      children.push({
        id: `${meetingId}:safeguards:${s.id}:awaiting`,
        timestamp: null,
        status: "active",
        actor: isFamily ? "You" : "Parent",
        title: "Awaiting acknowledgement",
        detail: "Timestamped ack counts toward this year's obligation",
        ...(isFamily
          ? {
              cta: {
                label: "Acknowledge →",
                href: `/meetings/${meetingId}/compliance`,
              },
            }
          : {}),
      });
      children.push({
        id: `${meetingId}:safeguards:${s.id}:future-ack`,
        timestamp: null,
        status: "future",
        title: "→ When acknowledged",
        detail: "Counts toward annual; resets the 365-day cycle",
      });
    }
    nodes.push({
      id: `${meetingId}:safeguards:${s.id}`,
      timestamp: s.createdAt,
      status: ackd ? "done" : "active",
      actor: "Case manager",
      title: `Procedural safeguards delivered (#${String(i + 1)})`,
      detail: "§300.504 — annual delivery of parent rights",
      children,
    });
  }

  // ── PWNs ─────────────────────────────────────────────────────────
  const pwns = store.listPwns(meetingId);
  for (let i = 0; i < pwns.length; i++) {
    const p = pwns[i];
    if (p === undefined) continue;
    const snap = await store.pwnSnapshots.get(p.id);
    const snapValue = (snap as { value?: unknown } | undefined)?.value;
    const isSent = snapValue === "sent" || snapValue === "acknowledged";
    const isAckd = snapValue === "acknowledged";
    const autoDrafted = p.createdBy === "meetings-bridge";

    const children: TimelineNode[] = [];
    children.push({
      id: `${meetingId}:pwn:${p.id}:draft`,
      timestamp: p.createdAt,
      status: "done",
      actor: autoDrafted
        ? "System (auto-drafted from team's decisions)"
        : nameOf(p.createdBy),
      title: "Drafted",
    });
    if (isSent) {
      children.push({
        id: `${meetingId}:pwn:${p.id}:sent`,
        timestamp: p.createdAt,
        status: "done",
        actor: "Case manager",
        title: "Sent to parent",
        detail: `${String(PWN_ACK_WINDOW_DAYS)}-day acknowledgement window starts`,
      });
      if (isAckd) {
        children.push({
          id: `${meetingId}:pwn:${p.id}:ack`,
          timestamp: p.createdAt,
          status: "done",
          actor: isFamily ? "You" : "Parent",
          title: "Acknowledged",
          detail: "Receipt confirmed (acknowledgement ≠ agreement)",
        });
        children.push({
          id: `${meetingId}:pwn:${p.id}:terminal`,
          timestamp: null,
          status: "terminal",
          title: "On file — school may proceed",
        });
      } else {
        const daysSince = daysBetween(p.createdAt, now);
        const remaining = Math.max(0, PWN_ACK_WINDOW_DAYS - daysSince);
        children.push({
          id: `${meetingId}:pwn:${p.id}:awaiting`,
          timestamp: null,
          status: "active",
          actor: isFamily ? "You" : "Parent",
          title: "Awaiting acknowledgement",
          detail:
            remaining > 0
              ? `${String(remaining)} of ${String(PWN_ACK_WINDOW_DAYS)} days remaining in §300.503 window`
              : "Window has lapsed — school may proceed; non-ack logged",
          ...(isFamily
            ? {
                cta: {
                  label: "Acknowledge →",
                  href: `/meetings/${meetingId}/compliance`,
                },
              }
            : {}),
        });
        children.push({
          id: `${meetingId}:pwn:${p.id}:future-ack`,
          timestamp: null,
          status: "future",
          title: "→ When parent acknowledges",
          detail: "Receipt on file; window closes",
        });
      }
    } else {
      children.push({
        id: `${meetingId}:pwn:${p.id}:awaiting-send`,
        timestamp: null,
        status: "active",
        actor: "Case manager",
        title: "Awaiting send",
        detail: "Draft is in the composer; required fields must be filled",
        ...(isCaseManager
          ? {
              cta: {
                label: "Send PWN →",
                href: `/meetings/${meetingId}/compliance`,
              },
            }
          : {}),
      });
      children.push({
        id: `${meetingId}:pwn:${p.id}:future-send`,
        timestamp: null,
        status: "future",
        title: "→ When sent",
        detail: `Starts ${String(PWN_ACK_WINDOW_DAYS)}-day acknowledgement window`,
      });
    }

    nodes.push({
      id: `${meetingId}:pwn:${p.id}`,
      timestamp: p.createdAt,
      status: isAckd ? "done" : "active",
      actor: autoDrafted ? "System (auto-draft)" : nameOf(p.createdBy),
      title: `Prior Written Notice #${String(i + 1)}`,
      detail: "§300.503 — three required fields, parent acknowledgement",
      children,
    });
  }

  // ── Consents ─────────────────────────────────────────────────────
  const consents = store.listConsents(meeting.studentId);
  for (const c of consents) {
    const snap = await store.consentSnapshots.get(c.id);
    const snapValue = (snap as { value?: unknown } | undefined)?.value;
    const status =
      snapValue === "granted" ||
      snapValue === "denied" ||
      snapValue === "revoked"
        ? snapValue
        : "pending";
    const typeLabel =
      c.type === "initial_evaluation"
        ? "Initial evaluation"
        : "Initial services";

    const children: TimelineNode[] = [];
    children.push({
      id: `${meetingId}:consent:${c.id}:requested`,
      timestamp: c.createdAt,
      status: "done",
      actor: "Case manager",
      title: "Request opened",
    });
    if (status === "pending") {
      children.push({
        id: `${meetingId}:consent:${c.id}:awaiting`,
        timestamp: null,
        status: "active",
        actor: isFamily ? "You" : "Parent",
        title: "Awaiting parent decision",
        detail: "School cannot proceed without parent's yes (§300.300)",
        ...(isFamily
          ? {
              cta: {
                label: "Decide →",
                href: `/meetings/${meetingId}/compliance`,
              },
            }
          : {}),
      });
      children.push({
        id: `${meetingId}:consent:${c.id}:future-grant`,
        timestamp: null,
        status: "future",
        title: "→ If granted",
        detail:
          c.type === "initial_evaluation"
            ? "Evaluation may proceed"
            : "Services may begin",
      });
      children.push({
        id: `${meetingId}:consent:${c.id}:future-deny`,
        timestamp: null,
        status: "future",
        title: "→ If denied",
        detail: "School cannot proceed; no override available",
      });
    } else if (status === "granted") {
      children.push({
        id: `${meetingId}:consent:${c.id}:granted`,
        timestamp: c.createdAt,
        status: "done",
        actor: isFamily ? "You" : "Parent",
        title: "Granted",
      });
      children.push({
        id: `${meetingId}:consent:${c.id}:terminal-granted`,
        timestamp: null,
        status: "terminal",
        title:
          c.type === "initial_evaluation"
            ? "Evaluation proceeded"
            : "Services initiated",
      });
      children.push({
        id: `${meetingId}:consent:${c.id}:future-revoke`,
        timestamp: null,
        status: "future",
        title: "→ If parent later revokes",
        detail: "School issues PWN; services halt on specified date",
      });
    } else if (status === "denied") {
      children.push({
        id: `${meetingId}:consent:${c.id}:denied`,
        timestamp: c.createdAt,
        status: "denied",
        actor: isFamily ? "You" : "Parent",
        title: "Denied",
        detail: "School cannot proceed; no override path",
      });
    } else {
      children.push({
        id: `${meetingId}:consent:${c.id}:revoked`,
        timestamp: c.createdAt,
        status: "denied",
        actor: isFamily ? "You" : "Parent",
        title: "Revoked",
        detail: "PWN was issued; services halted",
      });
    }

    nodes.push({
      id: `${meetingId}:consent:${c.id}`,
      timestamp: c.createdAt,
      status:
        status === "granted"
          ? "done"
          : status === "denied" || status === "revoked"
            ? "denied"
            : "active",
      actor: "Case manager",
      title: `Consent — ${typeLabel}`,
      detail: "§300.300 — parent-controlled authority",
      children,
    });
  }

  // ── Recess (S8) ──────────────────────────────────────────────────
  // The ardLifecycle state machine has a `recess_pending` state that
  // fires when the team disagrees mid-meeting and recess is invoked.
  // If recessEndsAt elapses without reconvene, the meeting forces
  // implementation (terminal — parent's only recourse becomes due
  // process). The chart was previously silent about this — the cm
  // had no signal that a deadline was running, much less how many
  // days remained. S8 surfaces the row with a "Reconvene →" CTA.
  if (meeting.state === "recess_pending" && meeting.recessEndsAt !== null) {
    const recessEndsMs = Date.parse(meeting.recessEndsAt);
    const daysRemaining = Math.floor(
      (recessEndsMs - now) / (24 * 60 * 60 * 1000),
    );
    const lapsed = daysRemaining <= 0;
    nodes.push({
      id: `${meetingId}:recess`,
      timestamp: meeting.recessStartedAt,
      status: lapsed ? "denied" : "active",
      actor: "Case manager",
      title: lapsed
        ? "Recess window has lapsed"
        : "Recess pending — reconvene before deadline",
      // Q5 citation-audit FLAG: §300.345 numbering predates the
      // 2006 IDEA rewrite; the modern equivalent is closer to
      // §300.322(d) (school may convene without parent after
      // good-faith outreach) + §300.506/.507 (mediation / due
      // process). The cite needs verification against the corpus
      // before this string ships to a real user. Logged as a
      // TODO; the chart row's information value (timer + actor)
      // is correct regardless.
      detail: lapsed
        ? `${String(Math.abs(daysRemaining))} days past deadline — forced implementation may trigger [cite TBD]`
        : `${String(daysRemaining)} day${daysRemaining === 1 ? "" : "s"} remaining on the reconvene window [cite TBD]`,
      ...(!lapsed && isCaseManager
        ? {
            cta: {
              label: "Reconvene →",
              href: `/meetings/${meetingId}/compliance`,
            },
          }
        : {}),
    });
  }
  if (meeting.state === "forced_implementation") {
    nodes.push({
      id: `${meetingId}:forced-implementation`,
      timestamp: null,
      status: "denied",
      actor: "System",
      // Q5 citation-audit FLAG: the §300.345 cite below is from
      // pre-2006 IDEA numbering and not present in current
      // regulations. Replaced with a generic forced-implementation
      // statement; the parent's recourse claim (mediation / due
      // process) IS accurate and lives at §300.506 / §300.507.
      title: "Forced implementation",
      detail:
        "Recess window lapsed; school proceeded. Parent's recourse is mediation (§300.506) or due process (§300.507). [convene-without-parent cite TBD]",
    });
  }

  // ── In-meeting events ────────────────────────────────────────────
  if (meeting.heldAt !== null) {
    const decisions = api.listDecisions(meetingId);
    const convChildren: TimelineNode[] = [];
    if (decisions.length > 0) {
      convChildren.push({
        id: `${meetingId}:decisions`,
        timestamp: decisions[decisions.length - 1]?.createdAt ?? meeting.heldAt,
        status: "done",
        title: `${String(decisions.length)} decision${decisions.length === 1 ? "" : "s"} recorded`,
        detail: "Tagged decisions feed the PWN auto-draft",
      });
    }
    nodes.push({
      id: `${meetingId}:held`,
      timestamp: meeting.heldAt,
      status: "done",
      title: "Meeting convened",
      actor: "Case manager",
      children: convChildren,
    });
  }

  // ── Reconciled — bridge to signature ceremony ────────────────────
  // The state machine has `reconciled` as the post-consensus,
  // pre-ceremony state. Before this commit the chart was silent
  // through reconciled — the cm landing on the chart had no row
  // showing the next motion (adjourning to start signatures).
  // The "Ready to adjourn" row in the signatures section only
  // fires when signatures are EXPECTED + all collected, which is
  // a different (later) state. This row covers the gap.
  if (meeting.state === "reconciled") {
    nodes.push({
      id: `${meetingId}:reconciled-bridge`,
      timestamp: null,
      status: "active",
      actor: "Case manager",
      title: "Consensus reached — start signature ceremony",
      detail:
        "Adjourn the meeting to open the signature ceremony; PWN was auto-drafted",
      ...(isCaseManager
        ? {
            cta: {
              label: "Adjourn →",
              href: `/meetings/${meetingId}/compliance`,
            },
          }
        : {}),
    });
  }

  // ── Signatures ───────────────────────────────────────────────────
  // Signatures are only EXPECTED once the meeting reaches the
  // signature-ceremony phase: `adjourned_recording` (collecting),
  // or after (finalized_locked, forced_implementation). Before
  // then — proposed / notice_pending / in_meeting / reconciled /
  // recess_pending — they're a future event, and showing them as
  // "Awaiting signature ... NOW" pre-ceremony is chart noise that
  // suggests an action is overdue when it isn't yet expected.
  const SIG_ACTIVE_STATES = new Set([
    "adjourned_recording",
    "finalized_locked",
    "forced_implementation",
  ]);
  const signaturesExpected = SIG_ACTIVE_STATES.has(meeting.state);
  const participants = store.listParticipants(meetingId);
  const requiredRoles = storedMeeting?.requiredRoles ?? [];
  if (requiredRoles.length > 0) {
    const sigChildren: TimelineNode[] = [];
    let signedCount = 0;
    for (const role of requiredRoles) {
      const participant = participants.find((p) => p.requiredRole === role);
      const signed =
        participant?.signatureAt !== undefined &&
        participant?.signatureAt !== null;
      if (signed) signedCount++;
      // CTA appears when the viewer IS the named signer for this
      // row. Works for parent (family persona id = participant.id)
      // AND for any staff signer (sped teacher viewing their own
      // awaiting-signature row, LEA-rep admin on theirs, etc.) —
      // unified through participant.personId comparison rather
      // than a per-role gate.
      const isOwnRow =
        participant !== undefined &&
        viewer !== null &&
        participant.personId === viewer.id;
      // CTA only when signatures are expected NOW + it's the
      // viewer's own row. Pre-ceremony, no CTA even if the viewer
      // is the future signer.
      const showSignCta = !signed && signaturesExpected && isOwnRow;
      // S7: agreement posture is part of the signature event — the
      // chart was previously silent about whether a signer agreed,
      // agreed-with-exceptions, or DISAGREED. Dissent gives the
      // parent due-process grounds; hiding it on the chart is
      // dishonest. Posture appears in the title; `disagree` flips
      // status from "done" (green) to "denied" (red) so the rail
      // dot reflects the legal weight.
      const posture = participant?.agreement ?? null;
      const postureLabel =
        posture === "agree"
          ? "Agree"
          : posture === "agree_with_exceptions"
            ? "Agree with exceptions"
            : posture === "disagree"
              ? "Disagree"
              : null;
      const dissent = posture === "disagree";
      sigChildren.push({
        id: `${meetingId}:sig:${role}`,
        timestamp: signed ? (participant?.signatureAt ?? null) : null,
        status: signed
          ? dissent
            ? "denied"
            : "done"
          : signaturesExpected
            ? "active"
            : "future",
        ...(participant !== undefined
          ? { actor: nameOf(participant.personId) }
          : {}),
        title: signed
          ? postureLabel !== null
            ? `Signed — ${postureLabel}`
            : "Signed"
          : signaturesExpected
            ? `Awaiting signature — ${role.replace(/_/g, " ")}`
            : `${role.replace(/_/g, " ")} will sign`,
        detail: signed
          ? dissent
            ? "Dissent recorded; due-process options available to the parent"
            : "Posture recorded (agree / with concerns / disagree)"
          : `Required role: ${role.replace(/_/g, " ")}`,
        ...(showSignCta
          ? {
              cta: {
                label: "Sign →",
                href: `/meetings/${meetingId}/compliance`,
              },
            }
          : {}),
      });
    }
    const allSigned =
      requiredRoles.length > 0 && signedCount === requiredRoles.length;
    if (!allSigned) {
      sigChildren.push({
        id: `${meetingId}:sig:future-all`,
        timestamp: null,
        status: "future",
        title: "→ When all roles signed",
        detail: "Meeting can be adjourned; IEP becomes the active document",
      });
    } else if (meeting.finalizedAt === null) {
      sigChildren.push({
        id: `${meetingId}:sig:future-adjourn`,
        timestamp: null,
        status: "active",
        actor: "Case manager",
        title: "Ready to adjourn",
        detail: "All signatures collected; click adjourn to lock the record",
        ...(isCaseManager
          ? {
              cta: {
                label: "Adjourn →",
                href: `/meetings/${meetingId}/compliance`,
              },
            }
          : {}),
      });
    }
    nodes.push({
      id: `${meetingId}:signatures`,
      timestamp:
        sigChildren.find((c) => c.timestamp !== null)?.timestamp ??
        meeting.heldAt,
      status: allSigned
        ? "done"
        : signaturesExpected
          ? "active"
          : "future",
      title: `Signatures — ${String(signedCount)} of ${String(requiredRoles.length)} collected`,
      detail: "§300.321 — role-by-role agreement with posture",
      children: sigChildren,
    });
  }

  // ── Finalization + post-finalization life of the IEP ─────────────
  // Before S10: chart capped at "Meeting finalized — IEP active"
  // and went silent for the rest of the IEP year. A student spends
  // the majority of their year in this state, so the chart owed
  // every persona (cm scanning a caseload, parent checking in,
  // sped teacher implementing services) the answer to "what's
  // due next" without their having to look at a separate page.
  //
  // S10 adds two derived future rows past finalization: the
  // annual-review countdown (finalizedAt + 365d) and the triennial
  // reevaluation countdown (fieCompletedOn + 3y). When either is
  // within 60 days, the row promotes from `future` to `active` and
  // the case manager gets a "Schedule next meeting →" CTA.
  if (meeting.finalizedAt !== null) {
    nodes.push({
      id: `${meetingId}:finalized`,
      timestamp: meeting.finalizedAt,
      status: "terminal",
      title: "Meeting finalized — IEP active",
      detail: "Record is locked; subsequent changes require a new meeting",
    });

    // S27 / G5: route the annual-review countdown through the
    // canonical derivation so the chart, the dashboard widget,
    // and the lifecycle stepper read from one source. Bucket
    // semantics:
    //   recently_done   — quiet "future" row, no CTA
    //   approaching     — "future" row, "approaching" framing
    //   due             — "active" row with cm CTA
    //   overdue         — "denied" status row with breach count
    const annual = deriveAnnualReviewState({
      finalizedMeetingTimestamps: [meeting.finalizedAt],
      now: new Date(now).toISOString(),
    });
    if (annual.bucket !== "no_finalized") {
      const isActive =
        annual.bucket === "due" || annual.bucket === "overdue";
      const isOverdue = annual.bucket === "overdue";
      const daysToAnnual = annual.daysToAnnual ?? 0;
      const title = isOverdue
        ? "Annual review overdue"
        : annual.bucket === "due"
          ? "Annual review approaching"
          : annual.bucket === "approaching"
            ? "Annual review on the horizon"
            : "Annual review window";
      const detail = isOverdue
        ? `${String(-daysToAnnual)} days past the 365-day mark — §300.324(b)(1) is breached`
        : annual.bucket === "due"
          ? `In ${String(daysToAnnual)} days (§300.324(b)(1) — schedule now)`
          : annual.bucket === "approaching"
            ? `In ${String(daysToAnnual)} days (§300.324(b)(1) — quiet runway)`
            : `In ${String(daysToAnnual)} days (§300.324(b)(1))`;
      nodes.push({
        id: `${meetingId}:annual-review`,
        timestamp: null,
        status: isOverdue ? "denied" : isActive ? "active" : "future",
        actor: "Case manager",
        title,
        detail,
        ...(isActive && isCaseManager
          ? {
              cta: {
                label: "Schedule next meeting →",
                href: `/students/${meeting.studentId}`,
              },
            }
          : {}),
      });
    }

    const student = store.getStudent(meeting.studentId);
    const fieCompletedOn = student?.fieCompletedOn ?? null;
    if (fieCompletedOn !== null) {
      const fieMs = Date.parse(fieCompletedOn);
      if (!Number.isNaN(fieMs)) {
        const triennialDueMs = fieMs + 3 * 365 * 24 * 60 * 60 * 1000;
        const daysUntilTriennial = Math.floor(
          (triennialDueMs - now) / (24 * 60 * 60 * 1000),
        );
        const triennialActive = daysUntilTriennial <= 60;
        nodes.push({
          id: `${meetingId}:triennial-reeval`,
          timestamp: null,
          status: triennialActive ? "active" : "future",
          actor: "Case manager",
          title: triennialActive
            ? "Triennial reevaluation approaching"
            : "Next reevaluation",
          detail:
            daysUntilTriennial <= 0
              ? `${String(Math.abs(daysUntilTriennial))} days overdue — §300.303(b)(2) requires triennial reeval`
              : `In ${String(daysUntilTriennial)} days (§300.303(b)(2))`,
          ...(triennialActive && isCaseManager
            ? {
                cta: {
                  label: "Schedule reevaluation →",
                  href: `/students/${meeting.studentId}`,
                },
              }
            : {}),
        });
      }
    }
  }

  return nodes;
}
