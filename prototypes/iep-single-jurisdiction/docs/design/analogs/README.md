# Analogs — the products we draw from

Three files in this directory. Together they answer: *for any new surface we're about to design, what mature product solves the same problem shape, and exactly which moves of theirs do we steal?*

This is the depth layer behind the two reference tables in [paradigm.md](../paradigm.md). Paradigm tells you the *primary anchor* for a surface in one row; these files unpack that row into workflows, named UI patterns, decisions, and explicit "what we steal / what doesn't transfer."

## The files

| File | Covers |
|---|---|
| **[healthcare-stewardship.md](healthcare-stewardship.md)** | Long-term care EHR (PointClickCare, MatrixCare), behavioral health (Valant, TherapyNotes, SimplePractice, Headway), care management (Salesforce Health Cloud, Care Logistics), pediatric primary care (OneMedical, Brave Care), ICU dashboards (Epic Critical Care, Philips IntelliVue) |
| **[healthcare-throughput.md](healthcare-throughput.md)** | ED track board (Epic ED, Cerner FirstNet, Wellsoft), outpatient panel management (Athena, OneMedical, Practice Fusion), inpatient EHR patient chart (Cerner, Epic), OneMedical patient portal |
| **[software.md](software.md)** | GitHub (Notifications, PR view, Insights), Linear, Stripe (Dashboard, Disputes), Slack, PagerDuty / Datadog, Salesforce / HubSpot rep queue, TurboTax / Plaid Link, Apple Reminders / Things 3 |

## How to use

When you're about to design a new surface:

1. **Look up the surface in paradigm.md's surface inventory.** The "Primary anchor" column names the analog. The "Borrowed patterns" column names secondary moves.
2. **Read the matching section in this directory.** Workflows + patterns + anti-patterns + where-it-lands. The analog file is the brief.
3. **Pick the named patterns by name when discussing the design.** "We need a Track-board row here," not "we need something dense." The named patterns are listed in [primitives.md](../primitives.md) with code references.
4. **If you're proposing a new analog**, add a row to paradigm.md's reference table AND a section in the corresponding analog file. The doc with one entry is more useful than the doc with zero entries.

## Normative vs descriptive

The **"what we steal" and "what doesn't transfer"** lines in each analog section are normative — they're commitments. If you find yourself ignoring a "what doesn't transfer" line, the analog file is wrong (update it) or your design is wrong (revisit it).

Everything else — workflow descriptions, component lists, layout notes — is descriptive. Products evolve; these notes describe the patterns as of writing, but the surface we ship is governed by [principles.md](../principles.md), [primitives.md](../primitives.md), and the rights/state/compliance engines, not by what GitHub or PointClickCare happens to look like today.

## What this directory is NOT

- Not a feature spec for the IEP app — that's [navigation.md](../navigation.md) + per-route page files.
- Not an exhaustive UX research dump — focus is the *transferable* moves.
- Not a brand-identity document — color, type, motion live in [principles.md](../principles.md) tokens.
- Not a research bibliography — claims about a third-party product are written at the level of UX patterns, not internal feature specs. Where I'm uncertain about a specific feature name, the entry says "approximately" or describes the pattern functionally.
