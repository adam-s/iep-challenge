# Design principles — Texas SPED case-management prototype

This document is the load-bearing reference for every UI surface in `prototypes/iep-case-management/`. No new surface ships without referencing these principles. The standard is the product-design discipline of Adobe / Apple / Blender — elegant, beautiful, intuitive, low cognitive load.

The brief that prompted this rewrite: a notice row showed schema predicates (`MUST_BE_INFORMED_OF`, `RESPONSIBLE_FOR`), buried the actionable status ("Delivered, not acknowledged"), repeated the same relationships three ways, surfaced no verb the user could take, used decorative color, hid the date, and sprawled horizontally. The new bar: a user opens any surface, immediately sees what is owed, when, and what to do.

## The seven failures we are eliminating

These are taken from the Ms. Rivera notice row that triggered the rebuild. They recur everywhere:

1. **Schema leakage.** Edge predicates, node kinds, enum values appear in JSX. Users think in tasks and people, not graph predicates.
2. **Buried status.** The most actionable element on a row is the smallest, lowest-contrast text.
3. **Repeated information, no hierarchy.** Bulleted list + chip row + arrow path encode the same fact three ways. The eye has nowhere to land.
4. **No action.** The card dead-ends in information; no verb is surfaced.
5. **Decorative color.** Hue is used for visual interest instead of semantic meaning.
6. **Hidden time.** Compliance work is deadline-driven; time should be the visual anchor, not afterthought.
7. **Width-as-default.** Cards sprawl horizontally with empty right halves; mobile is unconsidered.

## The fifteen principles we are designing to

### 1. Vocabulary translation
Every backend term has a user-facing phrasing.

| Backend | User-facing |
|---|---|
| `MUST_BE_INFORMED_OF` | needs to acknowledge |
| `RESPONSIBLE_FOR` | owns delivery of |
| `CONTAINS` | includes |
| `iep_version` | IEP — version N |
| `service_plan` | service plan |
| `pwn.status = drafted` | awaiting your signature |
| `consent.status = requested` | waiting on parent |
| `discipline_incident.outcome = manifestation_yes` | behavior was a manifestation of disability |

Schema vocabulary only appears behind an explicit "View raw" affordance reserved for admins and auditors.

### 2. Semantic visual language
- **Color encodes status.** `status-ok` (green), `status-warning` (amber), `status-overdue` (red), `status-info` (blue), `neutral` (gray). Decorative hue is forbidden.
- **Type encodes hierarchy.** `hero` (32px) / `title` (20px) / `body` (14px) / `label` (12px) / `micro` (10px). No mid-tier noise.
- **Spacing encodes grouping.** 4 / 8 / 12 / 16 / 24 / 32 / 48 token scale. No ad-hoc margins.
- **Motion encodes change.** State transitions animate at 200–250ms ease-out. Layout shifts are forbidden.

### 3. Information hierarchy
The canonical ordering for any card or row:

**status → who/what → action → context (time) → references (legal, linkage, raw)**

The status is the visual anchor. The who/what is the headline. The action is the verb the user can take right now. The context is the deadline or last-touched time. References (citation popover, linked records, raw schema) are progressive disclosure.

### 4. Action surfacing
Every information unit knows what the user can *do* about it. There are no inert cards. A pending PWN is not "drafted: 1" — it is "1 notice waiting for your review [Open]". An unacknowledged delivery is not a `RESPONSIBLE_FOR` chip — it is "Ms. Rivera hasn't acknowledged Ana's IEP [Send reminder]".

### 5. Per-persona information architecture
A case manager and a family member do not share a sidebar. Each persona gets:
- A home surface that opens to their top three actions
- A nav menu containing only what they can act on
- Vocabulary tuned to their literacy (clinical for evaluators; plain English for families; classroom-tactical for gen-ed teachers)

### 6. Time as primary
FIIE 45 school days. ARD 30 calendar days. Recess 10 school days. Manifestation 10 school days. IAES 45 school days. Compliance is deadline-driven, so time is the visual anchor: large, color-coded by urgency, with a countdown.

### 7. Empty / loading / error states
All three are first-class:
- **Empty:** "No students linked. [Add a guardian link]."
- **Loading:** skeleton matching the final layout — no spinners.
- **Error:** "Couldn't load. [Retry]." plus audit-trail link.

### 8. Legal complexity as progressive disclosure
Citations are never the lead. Three layers:
- **Layer 1 (default):** one-sentence plain-language description of what is owed and when.
- **Layer 2 (click to expand):** paragraph context — what triggers this, who is involved.
- **Layer 3 (click §-badge):** verbatim operative text from 19 TAC §89, 34 CFR Part 300, *Endrew F.*

### 9. Family decision aids
Families make consent decisions under stress. Every consent surface provides:
- Plain-language framing
- Inline "what does this mean?" explanations
- Side-by-side "if I agree" vs "if I refuse" outcomes
- "Who can I talk to?" pointer to case manager + advocate
- Translation surfaced first when a parent's preferred language is non-English

### 10. Workflow wizards, not forms
PWN drafting, ARD scheduling, manifestation determination, consent recording, records request response — all step-by-step wizards with one decision per screen, smart defaults, and an always-visible "Save & exit" so the user can resume.

### 11. Trust signals as reassurance
Audit trail and forensic replay are surfaced as:
- "Your records are intact" — family persona
- "No tamper signal in the last 24 hours" — admin persona

Calm green checks, not red alarms. Reassurance, not compliance theatre.

### 12. Motion and feedback discipline
Actions feel instant via optimistic update + reconciliation. State transitions animate. Confirmations appear as a brief check-mark, not a toast wall. Long workflows show genuine progress, not spinners.

### 13. Mobile, print, tablet awareness
- **Mobile-first** for `/today` (gen-ed + RSP), `/family`, and the case-manager action queue.
- **Desktop-primary** for `/admin`, `/evaluations`, deep `/` case-manager work.
- **Print stylesheets** for ARD packet, IEP, PWN, §504 plan, evaluation report — Texas's day-of-meeting workflow needs paper.

### 14. Cognitive scaffolding
After completing one task, the next task surfaces. The user is never stuck at a blank screen. The system answers "what should I think about next?".

### 15. Honest calm when things are fine
Green check. "No actions pending." Not silence; not bare blank space. Reassurance is information.

## Visual-language tokens (canonical names)

Implementation lives in `src/lib/design/tokens.ts`. The names below are normative.

### Color tokens

| Token | Role | Hue family |
|---|---|---|
| `status-ok` | on track, complete, intact | green 600 / 50 surface |
| `status-warning` | due soon, requires attention | amber 600 / 50 surface |
| `status-overdue` | past due, blocking, escalated | red 600 / 50 surface |
| `status-info` | informational, neutral state | blue 600 / 50 surface |
| `neutral-50..900` | text + surface ramp | gray scale |

### Type scale

| Token | Size / line | Use |
|---|---|---|
| `hero` | 32 / 40 | the one big number on a surface |
| `title` | 20 / 28 | card titles, page headers |
| `body` | 14 / 20 | default reading text |
| `label` | 12 / 16 | column labels, micro-headers |
| `micro` | 10 / 14 | timestamps, source pinpoints |

### Spacing scale

`space-1` 4px · `space-2` 8px · `space-3` 12px · `space-4` 16px · `space-6` 24px · `space-8` 32px · `space-12` 48px. Margins and paddings use only these.

### Motion vocabulary

| Token | Curve | Duration | Use |
|---|---|---|---|
| `motion-quick` | ease-out | 150ms | hover, focus |
| `motion-base` | ease-out | 220ms | state changes, expansions |
| `motion-deliberate` | ease-in-out | 320ms | layout entrances, modal lifts |

## Sequencing decisions (settled)

- **Persona priority:** case manager + family first. Cognitive spectrum.
- **Routes:** preserved as-is. Contents rewritten end-to-end.
- **Design rigor:** principles doc + per-persona briefs only. We iterate in code under snapshot regression.
