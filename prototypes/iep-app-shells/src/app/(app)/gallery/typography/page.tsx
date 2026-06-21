import { GalleryFrame, Specimen } from "@/components/gallery/gallery-frame";

export default function TypographyGallery() {
  return (
    <GalleryFrame
      eyebrow="Gallery · Typography"
      title="Geist, scale, weight."
      description="Headings are tighter and larger than the AI default; body is generous. Mono is for tabular numbers and short codes only."
    >
      <Specimen label="Hero (40 / 1.05 / -0.5)" hint="Front-door h1 only.">
        <p
          className="font-semibold tracking-tight"
          style={{ fontSize: 40, lineHeight: 1.05, letterSpacing: -0.5, color: "var(--shell-ink)" }}
        >
          A garden of motifs, in our own dialect.
        </p>
      </Specimen>
      <Specimen label="Page title (28 / 1.15)" hint="Inside the shell.">
        <p
          className="font-semibold tracking-tight"
          style={{ fontSize: 28, lineHeight: 1.15, color: "var(--shell-ink)" }}
        >
          Annual plan review for Alex R.
        </p>
      </Specimen>
      <Specimen label="Section (18 / 1.25)" hint="Within a page.">
        <p
          className="font-medium tracking-tight"
          style={{ fontSize: 18, lineHeight: 1.25, color: "var(--shell-ink)" }}
        >
          Coming up this week
        </p>
      </Specimen>
      <Specimen label="Body (15 / 1.55)" hint="Default copy.">
        <p style={{ fontSize: 15, lineHeight: 1.55, color: "var(--shell-ink)" }}>
          The team's running record is in. Alex moved from level N to level P
          this quarter — the biggest jump of the year.
        </p>
      </Specimen>
      <Specimen label="Small (13 / 1.5)" hint="Supporting copy.">
        <p style={{ fontSize: 13, lineHeight: 1.5, color: "var(--shell-muted)" }}>
          Lincoln Elementary · grade 3 · plan active
        </p>
      </Specimen>
      <Specimen label="Eyebrow (10 / 0.16em / uppercase)" hint="Category over the title.">
        <p
          className="font-medium uppercase"
          style={{ fontSize: 10, letterSpacing: "0.16em", color: "var(--shell-accent)" }}
        >
          Workspace · today
        </p>
      </Specimen>
      <Specimen label="Mono numerals (mono / 14 / -0.02em)" hint="Tabular figures, KPI numerals.">
        <p
          className="font-mono"
          style={{ fontSize: 14, letterSpacing: -0.02, color: "var(--shell-ink)" }}
        >
          38 active · 6 drafts · 3 overdue · 97% compliant
        </p>
      </Specimen>
      <Specimen label="Caption (12 / 1.45)" hint="Footnote-style, never load-bearing.">
        <p style={{ fontSize: 12, lineHeight: 1.45, color: "var(--shell-muted)" }}>
          Quoted, with permission, from a teacher's end-of-year note. Names changed.
        </p>
      </Specimen>
    </GalleryFrame>
  );
}
