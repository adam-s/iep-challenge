// Deadline triage strip — shared cockpit primitive.
//
// One grid of statutory clocks. Each cell is one obligation the persona
// owns; the numeric is the overdue count; the soon count + sub clause
// ride the subline; the click-through goes to the filtered queue.
//
// Originally cloned per persona (admin / case-manager / specialist /
// teacher) on the bet that each persona's strip would diverge. That bet
// was disproved by cycles 5+ — the four copies stayed byte-identical
// across palette, classifier, cell renderer, and digest. Collapsed to
// this one primitive; per-persona variance lives at the call site via
// `cols`, `ariaLabel`, and the cell data the page derives.
//
// Intent palette (warn / accent / muted / neutral) holds the Editorial
// Minimalism (Linear) standard. Cells whose underlying service
// derivation isn't wired yet read "Coming soon" rather than a fabricated
// number — per CLAUDE.md "never fabricate domain content."

export {
  DeadlineTriageStrip,
  type CellIntent,
  type DeadlineCellInput,
  type DeadlineTriageStripProps,
} from "./deadline-triage-strip";
export { VolumeDigest, type VolumeDigestProps } from "./volume-digest";
