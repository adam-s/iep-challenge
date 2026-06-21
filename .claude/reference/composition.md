# Composition — the Chinese tea garden

The [visual standard](./visual-standard.md) governs how a single surface looks. This doc governs how surfaces, regions, and elements **relate to each other**. The reference is the classical Chinese tea garden.

A Chinese tea garden is not "buildings plus landscaping." It is a continuous composition:

```text
gate → path → framed view → courtyard → pavilion / tea room → water / rock / planting → next view
```

The tea room is not a destination dropped onto a site. It is a **pause point** in a sequence of framed experiences. Rooms and outdoor spaces are one composition.

## Apply to UX/UI

- **Rooms frame the garden.** A page, panel, or card is positioned so the content beyond it reads as a *framed picture*, not a leftover. Headers, side rails, and gutters behave like windows, moon gates, and lattice screens — aperture, not chrome.
- **Outdoor spaces behave like rooms.** Empty regions — canvas, gutters, the space between cards, the area around a hero — are not voids to be filled. A breath of canvas next to a dense card is doing work; don't "fix" it by adding a widget.
- **Corridors and paths create sequence.** Navigation, breadcrumbs, transitions, and progressive disclosure are zigzag corridors. They stretch the experience, hide and reveal. **Never show the user everything at once.** A page that fans out into a three-column feature grid is the opposite of this rule.
- **Thresholds matter.** A modal, a route change, a section divider, a step in a flow, a confirmation — these are gates, bridges, steps. Each threshold should mark a real psychological transition (public → private, overview → detail, browsing → committing). Don't put a gate where there is no transition; don't skip a gate where there is one.
- **Tea turns the garden into a ritual path.** For teachers, parents, administrators making decisions about a child, the product is a ritual path, not a dashboard. The corridor prepares the mind. The courtyard quiets it. The pavilion frames the question. The tea is what they came for. **The garden gives the action its weight.** A consequential action without ceremony reads casual; a casual action wrapped in ceremony reads anxious. Match the room to the moment.

## Concrete consequences

- The shell, the page, and the panel are one composition. Don't design a page as if the shell weren't there. Don't design a shell that fights the pages it frames.
- Between adjacent surfaces (list → detail, overview → step, parent shell → child plan), the transition is a *view*, not a cut. Ask what is being framed and what is being revealed.
- Generous canvas, hairline borders, subtle depth are the *material* of the garden — its stones and water. Don't break the material to wedge a feature in.
- When a surface feels crowded, the answer is rarely "add a tab." Usually "this is two rooms, not one — give them a corridor."

## Composition test (fail-on-any)

A surface fails to ship if:

- It reads as a self-contained box with no relationship to what comes before or after
- Every region competes for attention (no rooms, no corridors, no courtyards — just walls)
- A consequential action lands without a threshold, or a trivial action is wrapped in one
- Empty space has been "filled" with widgets, summaries, or marketing instead of left as breath
- The user can see the entire product at once with no sequence, no reveal, no path

---

## Editorial principles for surface content

The garden rules govern how surfaces relate. These rules govern what
goes INSIDE a surface. A surface is a chronicle a stakeholder reads
to understand something — not a table dump of every row in a
database. Apply on every page, panel, drawer, modal.

### Each fact appears once

If the same person / decision / timestamp shows up in two sections
of the same surface, one of them is noise. Keep the most
information-dense rendering; delete the echoes. The four-people
attendance list and the four-people "people" list and the
four-entry "Decision recorded" audit feed are not three sections —
they are one section with two cuts of the same data, and the cuts
that don't earn their place go.

### Sections answer stakeholder questions

Before writing a detail surface, name the four (±1) questions a
reader would ask aloud:

- *Who was in the room?*
- *What did they decide?*
- *What's documented?*
- *What happens next?*

The sections of the surface are those questions, in that order.
Each section's markup is in service of answering its question.
Anything that doesn't answer one of them is noise — cut it or
demote it to a less-prominent slot (e.g. "See full activity log →"
expander).

### Lists summarize; tables don't repeat

When you've already listed the people in one section, the next
section refers to them by **summary stat** ("4 of 4 attended",
"3 decisions recorded by Casey Liu"), not by listing them again
with different columns. The full list belongs in exactly one
section — the one where its columns answer the question being
asked. Every echo costs the reader attention they could spend on
new information.

### Sections within a surface must rhyme

Within one surface, every list of "things" shares its shape: same
outer container, same avatar size, same eyebrow style, same
trailing-info placement. If two sections look different, they had
better be answering different questions. *Different-looking-for-no-
reason* is the bug.

### Verification

A surface is not done until you can name the questions it answers
and point to the section answering each one. The `design-
consistency` skill enforces this; the snapshot is the visible
receipt.

---

## Spacing IS the hierarchy

Whitespace communicates grouping the way heading levels communicate
structure. h1/h2/h3 says "this is more important / sub-section /
sub-sub-section." Vertical gap says "these belong together / these
are related / these are independent."

Use the semantic spacing tokens (defined in
[packages/ui/src/tokens.css](../../plugin/packages/ui/src/tokens.css))
when composing surfaces. Five named levels, tightest → widest:

| Token | px | When |
| --- | --- | --- |
| `--ui-gap-tight` | 8 | Within a component (icon + label, chip + count) |
| `--ui-gap-related` | 12 | Between related elements in a group (rows in a list, fields in a form group) |
| `--ui-gap-section` | 24 | Between sections inside a surface (People ↔ Decisions) |
| `--ui-gap-block` | 40 | Between independent blocks (header ↔ body ↔ footer) |
| `--ui-gap-region` | 64 | Between major regions (page outer margins, multi-region landings) |

Pick the level that matches the **semantic** relationship between
what's above and what's below. The `SectionStack` primitive takes
a `level` prop matching these names — no arbitrary `gap-7` /
`gap-9` numbers at the call site. If you find yourself wanting one,
you're missing a semantic level — add a token, don't override.

Numeric tokens (`--ui-space-1` … `--ui-space-16`) exist for
primitives that need fine-grain control. Pages don't reach for
them; pages compose `SectionStack` with a semantic `level`.

---

## Component reuse — the second caller triggers the primitive

Restating the rule from `.claude/reference/architecture.md →
Component reuse (enforced)`, applied to UI specifically:

- The first time you render an atomic unit (a person row, an item
  row, a section header, a summary stat), inline it.
- The second time, extract a primitive in `@plugin/ui` (or
  `plugins/<plugin>/src/components/` if it's domain-specific).
- The third time without extraction is the bug. The
  `design-consistency` skill flags it.

**The rework is the cost of admission.** When you extract a
primitive, the existing inline callers get rewritten to use it in
the same commit. Leaving inline twins next to the new primitive
turns one drift into many.
