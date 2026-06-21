import { GalleryFrame, Specimen } from "@/components/gallery/gallery-frame";

export default function BadgesGallery() {
  return (
    <GalleryFrame
      eyebrow="Gallery · Badges"
      title="Small signals, sparingly."
      description="Color is a hint, not a meaning. Every badge has text or icon company; nothing leans on color alone."
    >
      <Specimen label="Status">
        <Row>
          <Badge tone="good">Active</Badge>
          <Badge tone="accent">Draft</Badge>
          <Badge tone="warn">Annual review due</Badge>
          <Badge tone="danger">Overdue</Badge>
          <Badge tone="muted">Archived</Badge>
        </Row>
      </Specimen>
      <Specimen label="Urgency">
        <Row>
          <Badge tone="danger">High</Badge>
          <Badge tone="warn">Medium</Badge>
          <Badge tone="muted">Low</Badge>
        </Row>
      </Specimen>
      <Specimen label="Role">
        <Row>
          <Badge tone="muted">Case manager</Badge>
          <Badge tone="muted">Special-ed teacher</Badge>
          <Badge tone="muted">School psychologist</Badge>
          <Badge tone="muted">Family</Badge>
        </Row>
      </Specimen>
      <Specimen label="Count">
        <Row>
          <Badge tone="accent" pill>
            12 new
          </Badge>
          <Badge tone="warn" pill>3 due</Badge>
          <Badge tone="danger" pill>2 overdue</Badge>
        </Row>
      </Specimen>
      <Specimen label="Deadline · countdown">
        <Row>
          <Badge tone="danger">4 days late</Badge>
          <Badge tone="warn">Due in 2d</Badge>
          <Badge tone="muted">Due in 3w</Badge>
        </Row>
      </Specimen>
    </GalleryFrame>
  );
}

type Tone = "accent" | "good" | "warn" | "danger" | "muted";
function Badge({ tone, pill, children }: { tone: Tone; pill?: boolean; children: React.ReactNode }) {
  const palette = {
    accent: { bg: "rgba(94,106,210,0.10)", fg: "var(--shell-accent)" },
    good: { bg: "rgba(58,142,96,0.12)", fg: "#1f6f44" },
    warn: { bg: "rgba(182,118,35,0.12)", fg: "#8a5618" },
    danger: { bg: "rgba(196,86,74,0.12)", fg: "#a4423a" },
    muted: { bg: "#f4f4f7", fg: "var(--shell-muted)" },
  }[tone];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium ${pill ? "rounded-full" : "rounded"}`}
      style={{ background: palette.bg, color: palette.fg }}
    >
      {children}
    </span>
  );
}
function Row({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}
