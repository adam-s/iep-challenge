import { describe, expect, it } from "vitest";
import { createActor } from "xstate";
import {
  type DisciplineIncident,
  disciplineMachine,
  replayDiscipline,
} from "./discipline";

function incident(date: string, days: number, reason = "code_of_conduct"): DisciplineIncident {
  return { incidentId: `i-${date}`, date, durationDays: days, reason };
}

describe("disciplineMachine — short-term removals under threshold", () => {
  it("first short removal moves to tracking_with_services", () => {
    const actor = createActor(disciplineMachine, {
      input: { studentId: "s-1", schoolYear: "2025-2026" },
    });
    actor.start();
    actor.send({
      type: "record_short_removal",
      actorPersonId: "p-admin",
      incident: incident("2025-09-15", 3),
    });
    expect(actor.getSnapshot().value).toBe("tracking_with_services");
    expect(actor.getSnapshot().context.cumulativeRemovalDays).toBe(3);
  });

  it("stays in tracking_with_services as more removals accumulate under 10", () => {
    const actor = createActor(disciplineMachine, {
      input: { studentId: "s-1", schoolYear: "2025-2026" },
    });
    actor.start();
    actor.send({
      type: "record_short_removal",
      actorPersonId: "p-admin",
      incident: incident("2025-09-15", 3),
    });
    actor.send({
      type: "record_short_removal",
      actorPersonId: "p-admin",
      incident: incident("2025-10-01", 4),
    });
    expect(actor.getSnapshot().value).toBe("tracking_with_services");
    expect(actor.getSnapshot().context.cumulativeRemovalDays).toBe(7);
  });
});

describe("disciplineMachine — cumulative-threshold trigger", () => {
  it("triggers manifestation_determination when cumulative > 10", () => {
    const actor = createActor(disciplineMachine, {
      input: { studentId: "s-1", schoolYear: "2025-2026" },
    });
    actor.start();
    actor.send({
      type: "record_short_removal",
      actorPersonId: "p-admin",
      incident: incident("2025-09-15", 7),
    });
    actor.send({
      type: "record_short_removal",
      actorPersonId: "p-admin",
      incident: incident("2025-10-15", 5), // total 12 > 10
    });
    expect(actor.getSnapshot().value).toBe("manifestation_determination");
    expect(actor.getSnapshot().context.cumulativeRemovalDays).toBe(12);
  });

  it("yes_manifestation → return_to_placement", () => {
    const actor = createActor(disciplineMachine, {
      input: {
        studentId: "s-1",
        schoolYear: "2025-2026",
        cumulativeRemovalDays: 12,
      },
    });
    actor.start();
    // Force into manifestation state.
    actor.send({
      type: "trigger_manifestation_review",
      actorPersonId: "p-cm",
      reason: "exceeded 10 days",
    });
    // The above is invalid from the initial state (regular_placement). Reset:
    const a2 = createActor(disciplineMachine, {
      input: { studentId: "s-1", schoolYear: "2025-2026" },
    });
    a2.start();
    a2.send({
      type: "record_short_removal",
      actorPersonId: "p-admin",
      incident: incident("2025-09-15", 11),
    });
    expect(a2.getSnapshot().value).toBe("manifestation_determination");
    a2.send({
      type: "record_manifestation_decision",
      actorPersonId: "p-cm",
      decision: "yes_manifestation",
      decidedAt: "2025-09-25",
    });
    expect(a2.getSnapshot().value).toBe("return_to_placement");
  });

  it("no_manifestation → continued_removal_with_services", () => {
    const actor = createActor(disciplineMachine, {
      input: { studentId: "s-1", schoolYear: "2025-2026" },
    });
    actor.start();
    actor.send({
      type: "record_short_removal",
      actorPersonId: "p-admin",
      incident: incident("2025-09-15", 11),
    });
    actor.send({
      type: "record_manifestation_decision",
      actorPersonId: "p-cm",
      decision: "no_manifestation",
      decidedAt: "2025-09-25",
    });
    expect(actor.getSnapshot().value).toBe("continued_removal_with_services");
  });
});

describe("disciplineMachine — special-circumstance / IAES branch", () => {
  it("special_circumstance_removal jumps to iaes_placement", () => {
    const actor = createActor(disciplineMachine, {
      input: { studentId: "s-1", schoolYear: "2025-2026" },
    });
    actor.start();
    actor.send({
      type: "record_special_circumstance_removal",
      actorPersonId: "p-admin",
      incident: incident("2025-09-15", 1, "weapon"),
      specialCircumstance: "weapon",
      startedAt: "2025-09-15",
      endsAt: "2025-11-29", // 45-school-day window
    });
    expect(actor.getSnapshot().value).toBe("iaes_placement");
    expect(actor.getSnapshot().context.iaesSpecialCircumstance).toBe("weapon");
  });

  it("appeal during IAES moves to stay_put_in_iaes", () => {
    const actor = createActor(disciplineMachine, {
      input: { studentId: "s-1", schoolYear: "2025-2026" },
    });
    actor.start();
    actor.send({
      type: "record_special_circumstance_removal",
      actorPersonId: "p-admin",
      incident: incident("2025-09-15", 1, "drugs"),
      specialCircumstance: "drugs",
      startedAt: "2025-09-15",
      endsAt: "2025-11-29",
    });
    actor.send({
      type: "appeal_filed",
      actorPersonId: "p-parent",
      at: "2025-09-20",
    });
    expect(actor.getSnapshot().value).toBe("stay_put_in_iaes");
  });

  it("iaes_concluded returns to regular_placement", () => {
    const actor = createActor(disciplineMachine, {
      input: { studentId: "s-1", schoolYear: "2025-2026" },
    });
    actor.start();
    actor.send({
      type: "record_special_circumstance_removal",
      actorPersonId: "p-admin",
      incident: incident("2025-09-15", 1, "weapon"),
      specialCircumstance: "weapon",
      startedAt: "2025-09-15",
      endsAt: "2025-11-29",
    });
    actor.send({ type: "iaes_concluded", actorPersonId: "p-admin", at: "2025-11-29" });
    expect(actor.getSnapshot().value).toBe("regular_placement");
  });
});

describe("disciplineMachine — restraint recorded as parallel event", () => {
  it("appends restraintEvents without changing placement state", () => {
    const actor = createActor(disciplineMachine, {
      input: { studentId: "s-1", schoolYear: "2025-2026" },
    });
    actor.start();
    actor.send({
      type: "record_restraint",
      actorPersonId: "p-teacher",
      at: "2025-09-15T10:00:00Z",
      details: "physical hold to prevent injury",
      // 19 TAC §89.1053(e)(2)–(3): two distinct notifications
      parentNotifiedVerballyAt: "2025-09-15T10:30:00Z",
      parentNotifiedInWritingAt: "2025-09-16T08:00:00Z",
    });
    expect(actor.getSnapshot().value).toBe("regular_placement");
    expect(actor.getSnapshot().context.restraintEvents.length).toBe(1);
    expect(
      actor.getSnapshot().context.restraintEvents[0].parentNotifiedVerballyAt,
    ).toBeDefined();
    expect(
      actor.getSnapshot().context.restraintEvents[0].parentNotifiedInWritingAt,
    ).toBeDefined();
  });
});

describe("replayDiscipline", () => {
  it("walks a typical event stream and arrives at the right state", () => {
    const events = [
      {
        action: "discipline.short_removal_recorded",
        actorPersonId: "p-admin",
        at: "2025-09-15",
        metadata: { incident: incident("2025-09-15", 11) },
      },
      {
        action: "discipline.manifestation_decision_recorded",
        actorPersonId: "p-cm",
        at: "2025-09-25",
        metadata: { decision: "no_manifestation" },
      },
    ];
    const r = replayDiscipline({
      studentId: "s-1",
      schoolYear: "2025-2026",
      events,
    });
    expect(r.state).toBe("continued_removal_with_services");
    expect(r.context.cumulativeRemovalDays).toBe(11);
    expect(r.ignored.length).toBe(0);
  });

  it("flags out-of-sequence event as ignored", () => {
    const events = [
      {
        action: "discipline.manifestation_decision_recorded",
        actorPersonId: "p-cm",
        at: "2025-09-25",
        metadata: { decision: "no_manifestation" },
      },
    ];
    const r = replayDiscipline({
      studentId: "s-1",
      schoolYear: "2025-2026",
      events,
    });
    expect(r.state).toBe("regular_placement");
    expect(r.ignored.length).toBe(1);
  });
});
