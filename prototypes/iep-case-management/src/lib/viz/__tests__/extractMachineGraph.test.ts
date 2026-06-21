import { describe, expect, it } from "vitest";
import { ardLifecycleMachine } from "@/lib/machines/ard-lifecycle";
import { disciplineMachine } from "@/lib/machines/discipline";
import { progressReportMachine } from "@/lib/machines/progress-report";
import { extractMachineGraph } from "../extractMachineGraph";

describe("extractMachineGraph", () => {
  it("introspects the progress-report lifecycle", () => {
    const g = extractMachineGraph(progressReportMachine);
    expect(g.machineId).toBe("progressReport");
    expect(g.initialState).toBe("absent");

    const stateIds = g.nodes.map((n) => n.id).sort();
    expect(stateIds).toEqual(["absent", "approved", "draft", "in_review"]);

    const finalStates = g.nodes.filter((n) => n.isFinal).map((n) => n.id);
    expect(finalStates).toEqual(["approved"]);

    const eventTuples = g.edges
      .map((e) => `${e.from}->${e.to}:${e.event}`)
      .sort();
    expect(eventTuples).toEqual(
      [
        "absent->draft:create_draft",
        "draft->in_review:submit_for_review",
        "in_review->approved:approve",
        "in_review->draft:request_changes",
      ].sort(),
    );

    // None of these are global / top-level transitions.
    expect(g.edges.every((e) => !e.global)).toBe(true);
  });

  it("introspects the ARD lifecycle including the terminal state", () => {
    const g = extractMachineGraph(ardLifecycleMachine);
    expect(g.machineId).toBe("ardLifecycle");
    expect(g.initialState).toBe("proposed");

    const finalStates = g.nodes.filter((n) => n.isFinal).map((n) => n.id);
    expect(finalStates).toEqual(["finalized"]);

    // Recess loop both directions.
    const hasRecess = g.edges.some(
      (e) => e.from === "in_meeting" && e.to === "recessed" && e.event === "invoke_recess",
    );
    const hasReconvene = g.edges.some(
      (e) => e.from === "recessed" && e.to === "in_meeting" && e.event === "reconvene",
    );
    expect(hasRecess).toBe(true);
    expect(hasReconvene).toBe(true);

    // Guards are carried through.
    const recessEdge = g.edges.find(
      (e) => e.event === "invoke_recess" && e.from === "in_meeting",
    );
    expect(recessEdge?.guard).toBe("recessAllowed");
  });

  it("expands top-level `on` into a transition from every non-overriding state", () => {
    const g = extractMachineGraph(disciplineMachine);
    expect(g.machineId).toBe("discipline");
    expect(g.initialState).toBe("regular_placement");

    // `record_special_circumstance_removal` is declared at the machine root
    // with target ".iaes_placement" — it should fan out from every other state
    // (minus `iaes_placement` itself which would be a no-op self loop).
    const globalEdges = g.edges.filter((e) => e.global);
    const specialCircEdges = globalEdges.filter(
      (e) => e.event === "record_special_circumstance_removal",
    );
    expect(specialCircEdges.length).toBeGreaterThan(0);
    expect(specialCircEdges.every((e) => e.to === "iaes_placement")).toBe(true);
    expect(specialCircEdges.every((e) => e.from !== "iaes_placement")).toBe(true);

    // `record_restraint` is a top-level handler with no target (actions-only) —
    // it must NOT produce any edges.
    expect(globalEdges.some((e) => e.event === "record_restraint")).toBe(false);

    // Terminal state.
    const finalStates = g.nodes.filter((n) => n.isFinal).map((n) => n.id);
    expect(finalStates).toEqual(["resolved"]);
  });
});
