# Extraction Checklist

A quality gate to run mentally at the end of each per-source analytical note. If any line fails, the note is not done — fix or explicitly tag as a known gap.

## Template conformance

- [ ] All 11 sections from the per-source template ([methodology.md](methodology.md#per-source-analytical-note-template)) are present, even if a section contains only "no applicable content from this source."
- [ ] Metadata block is complete: publisher, date, URL, local-copy path, type, authority level (1–9), access date.
- [ ] Section-by-section analysis walks the source in source order (not topic order). Verbatim quotes in blockquotes where wording is load-bearing.
- [ ] Best-practice/recommendation text is clearly distinguished from operative-law text.

## Citation discipline

- [ ] Every claim cites a source or is explicitly tagged as judgment ("*Architectural note:*", "*Inference:*").
- [ ] Every verbatim quote has a locator (page, paragraph, section, line number).
- [ ] No URL appears without a brief description of what it points to.
- [ ] When a claim references another source by name, that source is also captured in `corpus-inventory.md`.

## Obligation extraction

- [ ] Every "must," "shall," "is required to," "no later than," "before," "annually," or other deadline/duty word in the source has been considered for tuple extraction.
- [ ] New obligations use the next available OBL-### ID and full tuple schema (Trigger / Actor / Action / Window / Artifact / Citation / Failure mode / Status / Notes).
- [ ] If this source touches an existing OBL-###, that tuple has been updated in `obligations.md` (status promoted, or a contradiction logged).
- [ ] No tuple has been promoted to `verified-against-primary` without an operative quote from primary law.

## Definition extraction

- [ ] Every defined term in the source has been captured in the note's "Definitions surfaced" section, with the source's definition and (if cited) the statutory/regulatory source.
- [ ] Cross-reference to `synthesis/definitions-glossary.md` is updated.

## Resource discovery

- [ ] Every external resource referenced in the source is captured in `corpus-inventory.md` (either in the appropriate layer if it's a known canonical type, or in the discovery log if it requires layer-classification triage).
- [ ] URLs are not invented. If a resource is mentioned by name but no URL is given in the source, the entry is tagged "URL TBD."

## Ambiguities and contradictions

- [ ] Places where the source is internally inconsistent are logged in `synthesis/ambiguity-resolution-log.md`.
- [ ] Places where the source contradicts a higher-authority source are logged in `synthesis/contradictions-catalog.md`.
- [ ] Places where the source asserts a recommendation with no underlying legal requirement are tagged in the analytical note and not converted to obligations.

## Product implications

- [ ] Product-implication bullets are explicitly tagged as tentative.
- [ ] Each implication references the obligation(s) that motivate it.
- [ ] No implication makes an architectural commitment — those happen in ADRs.

## Final sanity check

- [ ] Spot-check: pick one verbatim quote, open the source, find it. Zero drift.
- [ ] Spot-check: pick one promoted obligation, open the primary source, find the operative language. Zero drift.
- [ ] Reading another analyst's analytical note for a different source, you would be able to use this note alongside it without confusion.
