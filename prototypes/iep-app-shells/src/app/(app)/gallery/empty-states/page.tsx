import { CheckCircle2, Filter, Lock, ServerCrash, Sprout } from "lucide-react";
import { GalleryFrame, Specimen } from "@/components/gallery/gallery-frame";

export default function EmptyStatesGallery() {
  return (
    <GalleryFrame
      eyebrow="Gallery · Empty states"
      title="The first impression of an empty room."
      description="Empty is breath, not absence. Every empty state has a calm illustration cue, copy with personality, and a path forward."
    >
      <Specimen label="Cold start" hint="No data yet — first run.">
        <EmptyCard
          tone="accent"
          Icon={Sprout}
          title="Plant your first plan."
          body="Plans take a few minutes to draft. Start with a template and the team can iterate together."
          cta="New plan"
        />
      </Specimen>
      <Specimen label="Filtered to zero">
        <EmptyCard
          tone="muted"
          Icon={Filter}
          title="No matches for these filters."
          body="Loosen a constraint, or clear filters to see the full caseload."
          cta="Clear filters"
        />
      </Specimen>
      <Specimen label="Denied">
        <EmptyCard
          tone="warn"
          Icon={Lock}
          title="Not your room."
          body="Only people on the team see this work. Your district coordinator can grant access if it should be yours."
          cta="Request access"
        />
      </Specimen>
      <Specimen label="Server error">
        <EmptyCard
          tone="warn"
          Icon={ServerCrash}
          title="Something went sideways."
          body="The team will see this in the logs. Refresh, or come back in a moment."
          cta="Try again"
        />
      </Specimen>
      <Specimen label="Success">
        <EmptyCard
          tone="good"
          Icon={CheckCircle2}
          title="Clean slate."
          body="Nothing's past due. The corridor's quiet — a good moment to plan ahead."
        />
      </Specimen>
    </GalleryFrame>
  );
}

function EmptyCard({
  Icon,
  title,
  body,
  cta,
  tone,
}: {
  Icon: typeof Sprout;
  title: string;
  body: string;
  cta?: string;
  tone: "accent" | "muted" | "warn" | "good";
}) {
  const palette = {
    accent: { bg: "rgba(94,106,210,0.10)", fg: "var(--shell-accent)" },
    muted: { bg: "#f4f4f7", fg: "var(--shell-muted)" },
    warn: { bg: "rgba(196,86,74,0.10)", fg: "#a4423a" },
    good: { bg: "rgba(58,142,96,0.12)", fg: "#1f6f44" },
  }[tone];
  return (
    <div
      className="flex flex-col items-center gap-3 rounded-lg border bg-white px-6 py-10 text-center"
      style={{ borderColor: "var(--shell-hairline)", maxWidth: 460 }}
    >
      <div className="inline-flex h-10 w-10 items-center justify-center rounded-full" style={{ background: palette.bg, color: palette.fg }}>
        <Icon size={18} strokeWidth={1.5} />
      </div>
      <div>
        <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>{title}</div>
        <p className="mt-1 max-w-sm text-xs leading-relaxed" style={{ color: "var(--shell-muted)" }}>
          {body}
        </p>
      </div>
      {cta ? (
        <button
          className="rounded-md px-3 py-1.5 text-sm font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          {cta}
        </button>
      ) : null}
    </div>
  );
}
