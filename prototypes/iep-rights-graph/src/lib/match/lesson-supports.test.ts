import { describe, expect, it } from "vitest";
import {
  groupBySupport,
  matchSupportsForLesson,
  type MatcherSupport,
} from "./lesson-supports";

const SUPPORTS: Record<string, MatcherSupport> = {
  extendedTime: {
    id: "sup-extTime",
    description: "Extended time (1.5x) on classwork and assessments.",
    supportType: "accommodation",
  },
  chunked: {
    id: "sup-chunked",
    description: "Chunked multi-step instructions, presented in writing.",
    supportType: "accommodation",
  },
  tts: {
    id: "sup-tts",
    description: "Text-to-speech (TTS) for grade-level passages.",
    supportType: "assistive_technology",
  },
  scribe: {
    id: "sup-scribe",
    description: "Scribe or speech-to-text for written response.",
    supportType: "accommodation",
  },
  breaks: {
    id: "sup-breaks",
    description: "Movement break every 20 minutes; sensory fidget tools allowed.",
    supportType: "accommodation",
  },
  preview: {
    id: "sup-preview",
    description:
      "Pre-teach and front-load vocabulary before novel content units.",
    supportType: "accommodation",
  },
  visualSched: {
    id: "sup-visual",
    description:
      "Visual schedule and graphic organizer for multi-step assignments.",
    supportType: "accommodation",
  },
  smallGroup: {
    id: "sup-small",
    description: "Small-group setting with assigned peer partner.",
    supportType: "accommodation",
  },
};

const STUDENT_ALL = {
  id: "s-1",
  supports: Object.values(SUPPORTS),
};

describe("matchSupportsForLesson — per demand kind", () => {
  it("text_heavy surfaces extended time, TTS, chunked", () => {
    const m = matchSupportsForLesson({
      demands: ["text_heavy"],
      student: STUDENT_ALL,
    });
    const ids = m.map((x) => x.support.id);
    expect(ids).toContain(SUPPORTS.extendedTime.id);
    expect(ids).toContain(SUPPORTS.tts.id);
    expect(ids).toContain(SUPPORTS.chunked.id);
    // pre-teach maps to novel_content, not text_heavy.
    expect(ids).not.toContain(SUPPORTS.preview.id);
    // Should NOT match scribe (irrelevant to reading dense text).
    expect(ids).not.toContain(SUPPORTS.scribe.id);
  });

  it("multi_step surfaces chunked + visual schedule", () => {
    const m = matchSupportsForLesson({
      demands: ["multi_step"],
      student: STUDENT_ALL,
    });
    const ids = m.map((x) => x.support.id);
    expect(ids).toContain(SUPPORTS.chunked.id);
    expect(ids).toContain(SUPPORTS.visualSched.id);
  });

  it("novel_content surfaces preview + scaffold-y supports", () => {
    const m = matchSupportsForLesson({
      demands: ["novel_content"],
      student: STUDENT_ALL,
    });
    const ids = m.map((x) => x.support.id);
    expect(ids).toContain(SUPPORTS.preview.id);
  });

  it("written_response surfaces scribe + extended time", () => {
    const m = matchSupportsForLesson({
      demands: ["written_response"],
      student: STUDENT_ALL,
    });
    const ids = m.map((x) => x.support.id);
    expect(ids).toContain(SUPPORTS.scribe.id);
    expect(ids).toContain(SUPPORTS.extendedTime.id);
  });

  it("sustained_attention surfaces breaks + chunked", () => {
    const m = matchSupportsForLesson({
      demands: ["sustained_attention"],
      student: STUDENT_ALL,
    });
    const ids = m.map((x) => x.support.id);
    expect(ids).toContain(SUPPORTS.breaks.id);
    expect(ids).toContain(SUPPORTS.chunked.id);
  });

  it("group_work surfaces small-group setting", () => {
    const m = matchSupportsForLesson({
      demands: ["group_work"],
      student: STUDENT_ALL,
    });
    const ids = m.map((x) => x.support.id);
    expect(ids).toContain(SUPPORTS.smallGroup.id);
  });

  it("oral_response surfaces extended time", () => {
    const m = matchSupportsForLesson({
      demands: ["oral_response"],
      student: STUDENT_ALL,
    });
    const ids = m.map((x) => x.support.id);
    expect(ids).toContain(SUPPORTS.extendedTime.id);
  });
});

describe("matchSupportsForLesson — invariants", () => {
  it("returns no rows when student has no supports", () => {
    const m = matchSupportsForLesson({
      demands: ["text_heavy", "multi_step"],
      student: { id: "s-empty", supports: [] },
    });
    expect(m).toEqual([]);
  });

  it("returns no rows when lesson has no demands", () => {
    const m = matchSupportsForLesson({
      demands: [],
      student: STUDENT_ALL,
    });
    expect(m).toEqual([]);
  });

  it("does not duplicate (support, demand) pairs even with overlapping patterns", () => {
    const m = matchSupportsForLesson({
      demands: ["text_heavy"],
      student: { id: "s-1", supports: [SUPPORTS.extendedTime] },
    });
    expect(m.filter((x) => x.support.id === SUPPORTS.extendedTime.id)).toHaveLength(1);
  });

  it("same support can surface for multiple demands", () => {
    const m = matchSupportsForLesson({
      demands: ["text_heavy", "fast_paced", "written_response"],
      student: { id: "s-1", supports: [SUPPORTS.extendedTime] },
    });
    const demands = m.map((x) => x.demand).sort();
    expect(demands).toEqual(["fast_paced", "text_heavy", "written_response"]);
  });

  it("every match carries a non-empty reason string", () => {
    const m = matchSupportsForLesson({
      demands: ["text_heavy", "multi_step"],
      student: STUDENT_ALL,
    });
    for (const row of m) {
      expect(row.reason).toBeTruthy();
      expect(row.reason.length).toBeGreaterThan(10);
    }
  });
});

describe("groupBySupport", () => {
  it("collapses multi-demand matches under each support", () => {
    const matches = matchSupportsForLesson({
      demands: ["text_heavy", "fast_paced", "written_response"],
      student: { id: "s-1", supports: [SUPPORTS.extendedTime, SUPPORTS.scribe] },
    });
    const grouped = groupBySupport(matches);
    const extByGroup = grouped.find((g) => g.support.id === SUPPORTS.extendedTime.id);
    expect(extByGroup?.triggers.length).toBe(3); // matched all three demands
    const scribeGroup = grouped.find((g) => g.support.id === SUPPORTS.scribe.id);
    expect(scribeGroup?.triggers.length).toBe(1); // matches written_response only
  });
});
