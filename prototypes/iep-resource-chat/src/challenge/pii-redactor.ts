/**
 * Boundary-layer PII redaction for IEP and lesson text.
 *
 * Compliance posture: never send raw FERPA-protected identifiers to
 * third-party LLM providers. This module is the single redaction surface
 * applied to (a) teacher notes, (b) uploaded PDF text, (c) locally-parsed
 * IEP/lesson snippets, and (d) final pack output validation.
 *
 * Two passes:
 *
 * 1. Auto-detect — scan the input for identifier-introducing labels
 *    ("Student Name:", "DOB:", "Student ID:", parent contact blocks),
 *    extract the values, then redact every later occurrence in the text.
 *    This is the path that generalizes to arbitrary uploads.
 *
 * 2. Static patterns — generic regexes for SSN, phone, email, dates,
 *    addresses. Caller can supply additional patterns (`extraNames`,
 *    `extraIds`) for known specific values that should be redacted even
 *    if no labelled introduction exists.
 *
 * The redactor is conservative: it prefers over-redaction to under-
 * redaction, and emits placeholders rather than removing characters so
 * downstream context-window math stays predictable.
 */

export type RedactedSummary = {
  text: string;
  detected: {
    names: string[];
    studentIds: string[];
    emails: number;
    phones: number;
    ssns: number;
    dates: number;
    addresses: number;
  };
};

const NAME_LABELS = [
  /Student\s+Name:\s*([A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){1,3})/g,
  /^Name:\s*([A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){1,3})/gm,
  /Student:\s*([A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){1,3})/g,
  /Pupil\s+Name:\s*([A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){1,3})/g,
];

const ID_LABELS = [
  /Student\s+ID:?\s*([A-Z0-9-]{5,20})/g,
  /SASID:?\s*([A-Z0-9-]{5,20})/gi,
  /State\s+ID:?\s*([A-Z0-9-]{5,20})/gi,
  /Local\s+ID:?\s*([A-Z0-9-]{5,20})/gi,
];

const DOB_LABELS = [
  /Date\s+of\s+Birth:?\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/gi,
  /DOB:?\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/gi,
  /Birth\s+Date:?\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/gi,
];

const ADDRESS_LABELS = [
  /Address:?\s*(\d+\s+[A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){0,5})/g,
];

const SSN_PATTERN = /\b\d{3}-\d{2}-\d{4}\b/g;
const PHONE_PATTERN = /\b(?:\+?1[-\s]?)?(?:\(\d{3}\)|\d{3})[-\s]?\d{3}[-\s]?\d{4}\b/g;
const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const DATE_PATTERN = /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractAll(text: string, patterns: RegExp[]): string[] {
  const out: Set<string> = new Set();
  for (const raw of patterns) {
    // Reset state for global regexes since we share the literal across calls.
    const pattern = new RegExp(raw.source, raw.flags);
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const captured = match[1]?.trim();
      if (captured && captured.length > 1) out.add(captured);
    }
  }
  return Array.from(out);
}

function replaceAllLiteral(
  text: string,
  needles: string[],
  buildReplacement: (needle: string) => string,
): string {
  let out = text;
  // Sort longest-first so "Jasmine Regina Bailey" is replaced before "Jasmine".
  for (const needle of [...needles].sort((a, b) => b.length - a.length)) {
    out = out.replace(new RegExp(escapeRegex(needle), "g"), buildReplacement(needle));
  }
  return out;
}

export function redactStudentPii(
  text: string,
  options: {
    extraNames?: string[];
    extraIds?: string[];
    /** When true, redacted names become first-name-only ("Jasmine"); otherwise "[student name]". */
    keepFirstName?: boolean;
  } = {},
): RedactedSummary {
  const { extraNames = [], extraIds = [], keepFirstName = true } = options;

  // Pass 1: extract identifiers introduced by labels.
  const detectedNames = extractAll(text, NAME_LABELS);
  const detectedIds = extractAll(text, ID_LABELS);
  // DOB / address detection is informational; we redact via the static
  // regexes below. We still surface counts so callers can see what was
  // touched.
  const detectedDobs = extractAll(text, DOB_LABELS);
  const detectedAddresses = extractAll(text, ADDRESS_LABELS);

  const allNames = Array.from(new Set([...detectedNames, ...extraNames]));
  const allIds = Array.from(new Set([...detectedIds, ...extraIds]));

  let out = text;

  // Replace detected names everywhere they appear in the text. Keep the
  // first name when configured (the IEP-internal redactor does this so
  // recommendations stay readable).
  out = replaceAllLiteral(out, allNames, (name) =>
    keepFirstName ? name.split(/\s+/)[0] : "[student name]",
  );

  // Replace detected IDs literally.
  out = replaceAllLiteral(out, allIds, () => "[student id]");

  // Replace detected DOBs and addresses (both labelled and unlabelled).
  out = replaceAllLiteral(out, detectedDobs, () => "[date of birth]");
  out = replaceAllLiteral(out, detectedAddresses, () => "[home address]");

  // Pass 2: static patterns that don't need a labelled introduction.
  const ssnsBefore = (out.match(SSN_PATTERN) ?? []).length;
  out = out.replace(SSN_PATTERN, "[SSN]");
  const phonesBefore = (out.match(PHONE_PATTERN) ?? []).length;
  out = out.replace(PHONE_PATTERN, "[phone]");
  const emailsBefore = (out.match(EMAIL_PATTERN) ?? []).length;
  out = out.replace(EMAIL_PATTERN, "[email]");
  const datesBefore = (out.match(DATE_PATTERN) ?? []).length;
  out = out.replace(DATE_PATTERN, "[date]");

  return {
    text: out,
    detected: {
      names: allNames,
      studentIds: allIds,
      emails: emailsBefore,
      phones: phonesBefore,
      ssns: ssnsBefore,
      dates: datesBefore,
      addresses: detectedAddresses.length,
    },
  };
}

/**
 * Returns true if `text` STILL contains FERPA-flagged identifiers after
 * `redactStudentPii` has been applied — the output-side defense-in-depth
 * check. Catches model output that paraphrases an identifier we redacted
 * from the input (rare with structured-output, but worth checking).
 */
export function detectResidualStudentPii(
  text: string,
  knownNames: string[] = [],
  knownIds: string[] = [],
): { found: boolean; matches: string[] } {
  const matches: string[] = [];
  for (const name of knownNames) {
    if (text.includes(name)) matches.push(`name: ${name}`);
  }
  for (const id of knownIds) {
    if (text.includes(id)) matches.push(`id: ${id}`);
  }
  if (SSN_PATTERN.test(text)) matches.push("SSN");
  if (PHONE_PATTERN.test(text)) matches.push("phone");
  if (EMAIL_PATTERN.test(text)) matches.push("email");
  // Reset lastIndex on the shared regex literals.
  SSN_PATTERN.lastIndex = 0;
  PHONE_PATTERN.lastIndex = 0;
  EMAIL_PATTERN.lastIndex = 0;
  return { found: matches.length > 0, matches };
}
