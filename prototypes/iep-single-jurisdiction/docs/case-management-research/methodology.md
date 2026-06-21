# Research Methodology

## Goal

Inform architecture decisions for the Texas SPED case-management system specified at [temp/texas-funcational-product/case-management.md](../../temp/texas-funcational-product/case-management.md). The system must enforce regulatory obligations, support actual teacher and case-manager workflows, and survive due-process scrutiny. The research output must let us defend any architecture choice against "why did you do it that way?"

This is multi-week work. The methodology below exists to make that work cumulative and reviewable, so we don't end up with a folder of notes and no defensible synthesis at the end.

## Scope

**In scope:**

- Federal special-education law (IDEA Part B), Section 504 of the Rehabilitation Act, ADA Title II, FERPA, and ESSA accountability provisions for the SWD subgroup
- Federal regulations interpreting those statutes (34 CFR Parts 300, 99, 104; 28 CFR Part 35)
- OSEP sub-regulatory guidance: Dear Colleague letters, policy letters, Q&A documents
- Texas statute: Tex. Ed. Code Chapters 29 and 30; relevant sections of Chapter 38
- Texas administrative code: 19 TAC Chapter 89 (Subchapter AA "Commissioner's Rules" primarily, plus Subchapter BB on Discipline), and Chapters 101 and 102 where they affect SWD assessment and program
- TEA-published technical assistance, including the 2020 IEP Development Guide that anchors this research
- Texas SPED Support resources (the TEA-funded statewide TA network)
- Region ESC published materials, especially the ESC18 Special Education Framework
- Texas-relevant court precedent: U.S. Supreme Court IDEA cases (Rowley, Honig, Cedar Rapids, Forest Grove, Schaffer, Endrew F.) plus 5th Circuit applications
- Texas SOAH due-process hearing decisions (sampling for pattern, not exhaustive)
- Parent-facing guidance from Texas Project First, Partners Resource Network, Disability Rights Texas, The Arc of Texas
- Competitive product analysis: Frontline IEP, SuccessEd, GoalView, Edupoint Synergy SE, PowerSchool Special Programs, Embrace IEP, and any Texas-specific incumbents
- Practitioner voice from TCASE, TASEA, regional ESC newsletters, and established SPED practitioner blogs

**Out of scope:**

- States other than Texas — the architecture targets Texas first; cross-state generalization is a later phase
- IDEA Part C (early intervention, ages 0–3) — separate statute, separate service-coordination system, separate product
- Higher-education accommodations under ADA/504 — different population, different surface
- Pedagogy research beyond what intersects with IEPs (this is not a research effort about how to teach reading)
- General-education curriculum design

When something out-of-scope is unavoidably entangled with in-scope work (e.g. dyslexia rules sit at the intersection of SPED and general education), we make a narrow exception, note it, and move on.

## Source authority hierarchy

When sources conflict, higher-authority sources win:

1. **Federal statute** — IDEA, Section 504, ADA, FERPA. Binding nationally.
2. **Federal regulations** — interpretations of statute through notice-and-comment rulemaking. Binding nationally.
3. **State statute** — Tex. Ed. Code. Binding in Texas. Cannot reduce protections below federal floor; may exceed.
4. **State administrative code** — 19 TAC. Binding in Texas. Same floor/ceiling constraint.
5. **OSEP sub-regulatory guidance** — persuasive interpretation of federal law; not binding but courts give it weight.
6. **TEA technical assistance and educator guidance** — TEA's interpretation of federal + state requirements. May be more conservative than the law strictly requires; describes what TEA monitors against.
7. **Court precedent** — binding within jurisdiction. U.S. Supreme Court binds everywhere; 5th Circuit binds in Texas.
8. **Region ESC and practitioner materials** — informational only. No legal weight, but useful for understanding what districts actually do.
9. **Competitive product analysis** — informational only.

A practitioner blog cannot override a regulation. A TEA "best practice tip" cannot create a legal obligation that doesn't exist in statute or rule — but it does describe what auditors and TEA monitoring expect. Both matter for product design; they get tagged differently.

## Citation discipline

- Every extracted obligation, definition, workflow step, or claim cites a source with a locator (section number, page, paragraph).
- Verbatim quotes go in blockquotes when the wording is load-bearing.
- Paraphrases are clearly marked as paraphrases.
- When summarizing across sources, attribute each part to its source.
- Bare URLs without context are not citations. Every URL has a description and an access date.

## Obligation tuple schema

Every extracted obligation goes in [obligations.md](obligations.md) with this shape:

```
ID: OBL-NNN
Title: short human-readable title
Trigger: the event or state that activates the obligation
Actor: who must perform the action (LEA, ARD committee, evaluator,
       case manager, parent, etc.)
Action: what they must do
Window: deadline or temporal constraint (e.g., "45 school days",
        "at the meeting", "before reevaluation")
Artifact: what document or record results (FIE report, PWN, signed
          IEP, progress report, etc.)
Citation: source locator(s); verbatim quote where load-bearing
Failure mode: legal/procedural consequence of non-compliance
Status: extracted | verified-against-primary | challenged | superseded
Notes: ambiguities, edge cases, district-calendar effects, etc.
```

The `Status` field is load-bearing. Obligations extracted from synthesis documents (TEA guidance, the user's existing spec) start as `extracted`. They become `verified-against-primary` only after we've located the statute or regulation that creates them and quoted the operative language.

## Per-source analytical note template

Each source in [sources/](sources/) gets a markdown file with this structure:

```
# {{Source title}}

## Metadata
- Publisher
- Date / version
- URL (and local-copy path if applicable)
- Type (statute, regulation, guidance, training, advocacy, product, etc.)
- Authority level (1–9 from hierarchy above)
- Access date

## Summary
2–5 paragraphs of what this source is and what it covers.

## Section-by-section analysis
Ordered walk through the source, with verbatim quotes where load-bearing.

## Obligations extracted
List of OBL-IDs contributed by this source, with brief title.

## Definitions surfaced
Regulatory or guidance definitions that affect product behavior.

## Workflows touched
Which procedural flows this source informs.

## Artifacts referenced
Forms, documents, records this source describes or requires.

## External resources mentioned
Every URL or document referenced, with context — feeds corpus-inventory.md.

## Ambiguities and open questions
Things that are unclear, contradictory, or require further research.

## Cross-references
Relationships to other sources.

## Product implications (tentative)
What this source means for case-management architecture. Refined later in synthesis.
```

## Synthesis cadence

- After each primary source is analyzed: update [obligations.md](obligations.md).
- After each cluster of related sources (e.g., all IDEA evaluation regs + Texas FIE rules): write a synthesis note.
- When a contradiction surfaces: log it — do not silently resolve.
- When an ambiguity surfaces: log it — do not silently resolve.

## Quality bar

A piece of analysis is done when:

1. Every claim cites a source or is explicitly tagged as judgment.
2. Every obligation has a tuple with a citation locator.
3. Every external resource mentioned in the source is captured in [corpus-inventory.md](corpus-inventory.md).
4. Ambiguities and open questions are logged, not hidden.
5. The analytical note follows the template above.

## Working with subagents

Subagents do the bulk of source reading and extraction. The main thread is responsible for:

- Defining the scope of each agent task
- Providing the template and quality bar
- Reviewing agent output against the template
- Synthesizing across multiple agent outputs
- Making architecture decisions

Agent tasks must be self-contained: brief the agent like a smart colleague who hasn't seen this conversation, provide all the context, specify the output schema and file path, and constrain length where appropriate.

## What this folder is not

- Not a place for design ideas decoupled from sources. Design ideas live in architecture-decision records (forthcoming `decisions/`), each of which references the obligations and constraints that motivate it.
- Not a substitute for legal review. We extract, we cite, we synthesize. Where the architecture has legal exposure (consent flows, PWN timing, due-process records), a Texas SPED attorney reviews before that surface ships.
- Not a competitor to [temp/texas-funcational-product/case-management.md](../../temp/texas-funcational-product/case-management.md). That document is a starting synthesis. Research validates it, extends it, and where necessary corrects it.
