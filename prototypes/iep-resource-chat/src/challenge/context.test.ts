import { describe, expect, it } from "vitest";
import {
  buildChallengeContextFromPages,
  redactStudentIdentifiers,
} from "./context";
import type { ChallengePage } from "./schemas";

const pages: ChallengePage[] = [
  {
    document: "iep",
    pageNumber: 9,
    text: "Student Name: Jasmine Regina Bailey Grade: Seventh grade • Health Impairment",
  },
  {
    document: "iep",
    pageNumber: 10,
    text: "ELA: Currently, Jasmine is at a third-grade reading level and needs comprehension support.",
  },
  {
    document: "iep",
    pageNumber: 18,
    text: "Classroom Accommodations Repeat directions Reference sheets, graphic organizers and checklists Extra time Frequent breaks",
  },
  {
    document: "iep",
    pageNumber: 24,
    text: "Goal Area: 3 - ELA literal and inferential comprehension questions or writing prompts.",
  },
  {
    document: "lesson",
    pageNumber: 1,
    text: "Students practice determining and summarizing the central idea of a text and identifying the details that develop it. [RI.7.2]",
  },
  {
    document: "lesson",
    pageNumber: 2,
    text: "Suggested Pacing Intro Slide Deck 5 min During Reading Questions 15 min Independent Practice 20 min Student-Led Discussion 5 min",
  },
  {
    document: "lesson",
    pageNumber: 6,
    text: "Independent Practice multiple choice central idea and evidence.",
  },
  {
    document: "lesson",
    pageNumber: 8,
    text: "Student-Led Discussion courteous behavior in a community.",
  },
];

describe("challenge context", () => {
  it("builds student and lesson maps from page-aware context", () => {
    const context = buildChallengeContextFromPages({
      challengeRoot: "/tmp/challenge",
      pages,
    });

    expect(context.documentsAvailable).toEqual({ iep: true, lesson: true });
    expect(context.student.displayName).toBe("Jasmine");
    expect(context.student.needs.map((need) => need.id)).toContain(
      "need:comprehension",
    );
    expect(context.lesson.standard).toBe("RI.7.2");
    expect(context.lesson.demands.map((demand) => demand.id)).toContain(
      "demand:short-response",
    );
  });
});

describe("redactStudentIdentifiers", () => {
  // Direct positive-input tests for each canonical PII pattern. These
  // catch regressions that delete a `.replace(...)` call: the patterns
  // are present in the input, so a missing redaction leaves them in
  // the output verbatim and the test fails. Earlier negative-only
  // tests at the MCP boundary were unreliable because the IEP fixture
  // doesn't always contain every pattern type (e.g. no email).
  it("collapses the full legal name to first-name only", () => {
    const out = redactStudentIdentifiers(
      "Student: Jasmine Regina Bailey, see attached.",
    );
    expect(out).not.toMatch(/Jasmine\s+Regina\s+Bailey/);
    expect(out).toContain("Jasmine"); // first-name kept
  });

  it("redacts the canonical student id", () => {
    const out = redactStudentIdentifiers("Student ID: 35110GST on file.");
    expect(out).not.toContain("35110GST");
    expect(out).toContain("[student id]");
  });

  it("redacts the canonical date of birth", () => {
    const out = redactStudentIdentifiers("DOB: 09/22/2013 (age 11).");
    expect(out).not.toContain("09/22/2013");
    expect(out).toContain("[date of birth]");
  });

  it("redacts the canonical home address", () => {
    const out = redactStudentIdentifiers(
      "Address: 47 Plumtree Court, Anytown.",
    );
    expect(out).not.toMatch(/47\s+Plumtree\s+Court/);
    expect(out).toContain("[home address]");
  });

  it("redacts a Massachusetts-area phone number", () => {
    const out = redactStudentIdentifiers("Parent contact 508-555-1234.");
    expect(out).not.toContain("508-555-1234");
    expect(out).toContain("[phone]");
  });

  it("redacts an email address", () => {
    const out = redactStudentIdentifiers(
      "Reach the parent at parent@example.com for updates.",
    );
    expect(out).not.toContain("parent@example.com");
    expect(out).toContain("[email]");
  });

  it("preserves benign text around redacted spans", () => {
    const out = redactStudentIdentifiers(
      "Notes: contact parent@school.org or call 508-555-9876 about Jasmine Regina Bailey.",
    );
    // All three patterns redacted, surrounding context intact.
    expect(out).toContain("Notes:");
    expect(out).toContain("contact");
    expect(out).toContain("about");
    expect(out).toContain("[email]");
    expect(out).toContain("[phone]");
    expect(out).toContain("Jasmine"); // first-name kept
    expect(out).not.toContain("parent@school.org");
    expect(out).not.toContain("508-555-9876");
    expect(out).not.toMatch(/Regina\s+Bailey/);
  });
});
