import Link from "next/link";
import { Box, Flex, Grid } from "@radix-ui/themes";

type Surface = {
  href: string;
  title: string;
  blurb: string;
};

type Category = {
  title: string;
  eyebrow: string;
  description: string;
  surfaces: Surface[];
};

const categories: Category[] = [
  {
    title: "App shells",
    eyebrow: "Anchor surfaces",
    description:
      "The four motifs every dashboard template ships, plus calendar and files. IEP-flavored sample data throughout.",
    surfaces: [
      { href: "/mail", title: "Mail", blurb: "Three-pane inbox · teacher · family · district" },
      { href: "/chat", title: "Chat", blurb: "Team thread + DM + admin broadcast" },
      { href: "/kanban", title: "Tasks board", blurb: "Backlog · in progress · in review · done" },
      { href: "/forms", title: "Forms", blurb: "Consent · acknowledgment · re-evaluation wizard" },
      { href: "/calendar", title: "Calendar", blurb: "Month · week · agenda" },
      { href: "/files", title: "Files", blurb: "Folder · grid · list" },
    ],
  },
  {
    title: "Dashboards",
    eyebrow: "Four takes, same data",
    description:
      "Same caseload viewed four ways — executive overview, analytics, operations, pipeline.",
    surfaces: [
      { href: "/dashboards/overview", title: "Overview", blurb: "Hero card + scattered satellites" },
      { href: "/dashboards/analytics", title: "Analytics", blurb: "Editorial charts with mono numerals" },
      { href: "/dashboards/ops", title: "Operations", blurb: "Overdue table + needs-attention rail" },
      { href: "/dashboards/pipeline", title: "Pipeline", blurb: "Referral → eval → eligibility → meeting" },
    ],
  },
  {
    title: "Monitoring",
    eyebrow: "Translated from the ICU dashboard",
    description:
      "Progress monitoring, in our domain. Caseload at a glance · wired probes per student · the moment-of-measurement workspace · the room where the team commits to a tier change.",
    surfaces: [
      { href: "/monitoring", title: "Caseload", blurb: "Goal-vital grid · off-aim flagged" },
      { href: "/monitoring/alex-r", title: "Wired probes", blurb: "Per-student data sources · CBM · DBR · service log" },
      { href: "/monitoring/probe", title: "Probe workspace", blurb: "Live timer · counter · aim line" },
      { href: "/monitoring/tier-review", title: "Tier review", blurb: "Decisions · escalate · continue · step down · re-evaluate" },
    ],
  },
  {
    title: "Records",
    eyebrow: "Detail views",
    description:
      "Hero header, sidebar metadata, tabbed body — the shape every record-level surface should take.",
    surfaces: [
      { href: "/students/alex-r", title: "Student", blurb: "Plan · evaluations · services · history" },
      { href: "/families/rivera", title: "Family", blurb: "Contacts · log · consent · linked students" },
      { href: "/settings", title: "Settings", blurb: "Tabbed: profile · notifications · integrations" },
      { href: "/profile", title: "Profile", blurb: "Banner · activity timeline · preferences" },
    ],
  },
  {
    title: "Thresholds",
    eyebrow: "Auth · onboarding",
    description:
      "Gates and bridges — surfaces that mark a real transition rather than padding the path.",
    surfaces: [
      { href: "/sign-in", title: "Sign in", blurb: "Split layout · magic link primary" },
      { href: "/sign-up", title: "Sign up", blurb: "Single column · plain canvas" },
      { href: "/welcome", title: "Welcome", blurb: "Empty workspace · three-step path" },
      { href: "/access-denied", title: "Access denied", blurb: "Reasoned · with request CTA" },
    ],
  },
  {
    title: "Gallery",
    eyebrow: "Primitives, systematically",
    description:
      "Every primitive in every variant we plan to ship — spot pattern drift before it lands in apps.",
    surfaces: [
      { href: "/gallery", title: "Index", blurb: "Typography · buttons · inputs · cards · charts · …" },
    ],
  },
  {
    title: "Compositions",
    eyebrow: "Rooms in relation",
    description:
      "Layouts that show how surfaces relate — split-view, hub-and-spoke, wizard, focus-mode, threshold-confirm.",
    surfaces: [
      { href: "/compositions", title: "Index", blurb: "Six compositions, one per page" },
    ],
  },
];

export default function HomePage() {
  return (
    <Box className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-12">
      <Hero />
      <Flex direction="column" gap="9" className="mt-14">
        {categories.map((category) => (
          <CategorySection key={category.title} category={category} />
        ))}
      </Flex>
    </Box>
  );
}

function Hero() {
  return (
    <header className="max-w-2xl">
      <div
        className="text-[10px] font-medium uppercase tracking-[0.16em]"
        style={{ color: "var(--shell-muted)" }}
      >
        iep · motif catalog
      </div>
      <h1
        className="mt-3 font-semibold tracking-tight"
        style={{ fontSize: 40, lineHeight: 1.05, color: "var(--shell-ink)" }}
      >
        A garden of dashboard motifs, in our own dialect.
      </h1>
      <p
        className="mt-4 text-base leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        Premium templates converge on the same handful of rooms. This prototype
        rebuilds them in Editorial Minimalism — Radix Themes, Geist, Linear
        indigo — with sample data flavored for an elementary-school case
        manager. Walk through. Pull motifs into <code>apps/</code> as they earn
        their keep.
      </p>
    </header>
  );
}

function CategorySection({ category }: { category: Category }) {
  return (
    <section>
      <div className="mb-5 flex items-baseline justify-between gap-6">
        <div>
          <div
            className="text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-accent)" }}
          >
            {category.eyebrow}
          </div>
          <h2
            className="mt-1 font-semibold tracking-tight"
            style={{ fontSize: 22, color: "var(--shell-ink)" }}
          >
            {category.title}
          </h2>
        </div>
        <p
          className="max-w-md text-right text-sm leading-relaxed"
          style={{ color: "var(--shell-muted)" }}
        >
          {category.description}
        </p>
      </div>
      <Grid columns={{ initial: "1", sm: "2", md: "3" }} gap="3">
        {category.surfaces.map((surface, i) => (
          <SurfaceCard key={surface.href} surface={surface} index={i} />
        ))}
      </Grid>
    </section>
  );
}

function SurfaceCard({ surface, index }: { surface: Surface; index: number }) {
  // Tile sizing varies subtly with index — every other tile slightly taller,
  // so the grid never reads as identical chrome.
  const tall = index % 3 === 0;
  return (
    <Link
      href={surface.href}
      className="group block rounded-lg border bg-white p-4 transition-colors hover:bg-[#fafaff]"
      style={{
        borderColor: "var(--shell-hairline)",
        minHeight: tall ? 124 : 92,
      }}
    >
      <div className="flex items-start justify-between">
        <span
          className="font-medium"
          style={{ color: "var(--shell-ink)", fontSize: 15 }}
        >
          {surface.title}
        </span>
        <span
          className="text-xs transition-transform group-hover:translate-x-0.5"
          style={{ color: "var(--shell-accent)" }}
        >
          →
        </span>
      </div>
      <p
        className="mt-2 text-sm leading-relaxed"
        style={{ color: "var(--shell-muted)" }}
      >
        {surface.blurb}
      </p>
    </Link>
  );
}
