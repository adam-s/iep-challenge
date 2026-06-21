import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { identityApiRef } from "@plugin/core";
import {
  ActivityCard,
  EmptyState,
  Link,
  rewriteForViewer,
  viewerNamesFor,
  type ActivityCardTone,
  type PageRenderContext,
} from "@plugin/ui";
import { directoryApiRef } from "@plugin/plugin-directory/apiRefs";
import {
  feedApiRef,
  type FeedPost,
} from "@plugin/plugin-feed/apiRefs";
import {
  meetingsApiRef,
  MEETINGS_KIND_PRESENTATION,
} from "@plugin/plugin-meetings";

/**
 * `/` — viewer's cross-student activity stream (M4).
 *
 * Replaces the 32-line redirect with the homepage GitHub-feed:
 * every post in the viewer's scope, chronological, pinned posts
 * at the top. Three reading patterns:
 *
 *   - staff (cm, sped, gen-ed, rsp, eval, admin, auditor)
 *     → activity across their caseload / teaching load / district
 *   - family
 *     → activity on their own children, parent-shaped framing
 *   - student persona
 *     → activity on themselves
 *
 * No persona → /admin/persona (dev-mode picker).
 *
 * Reads from the feed plugin's unified `listPosts` API. Kind
 * tokens come from the meetings plugin's vocabulary; the kind
 * presentation map is owned by that plugin and re-exported.
 * Unknown kinds get a neutral "ACTIVITY" chip — defensive but
 * graceful (future plugins publish their own kinds without
 * touching this page).
 */
export async function HomePage(ctx: PageRenderContext): Promise<ReactNode> {
  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();
  if (persona === null || persona === undefined) {
    redirect("/admin/persona");
  }

  const directory = await ctx.getApi(directoryApiRef);
  const meetings = await ctx.getApi(meetingsApiRef);

  let feed;
  try {
    feed = await ctx.getApi(feedApiRef);
  } catch {
    // Feed plugin not installed — render an honest empty state.
    return (
      <HomeShell personaFirstName={firstName(persona.displayName)}>
        <EmptyState
          title="Activity feed unavailable"
          description="The feed plugin isn't installed in this build. Install @plugin/plugin-feed to enable the cross-student activity stream."
        />
      </HomeShell>
    );
  }

  const scopeStudentIds = meetings.listAccessibleStudentIds(
    persona.id,
    persona.kind,
  );

  // Author + student display indexes for sentence-shaping.
  const allPeople = directory.list();
  const peopleIndex = new Map(allPeople.map((p) => [p.id, p.displayName]));
  const peopleKindIndex = new Map(
    allPeople.map((p) => [p.id, p.kind as string]),
  );
  const studentIndex = new Map(
    meetings.listStudents().map((s) => [s.id, `${s.firstName} ${s.lastName}`]),
  );

  // No accessible students → honest empty state, no listPosts
  // call (which would return everything if studentIds is empty
  // for an admin, but for non-admins with no relationships the
  // empty array is the correct scope).
  if (
    scopeStudentIds.length === 0 &&
    persona.kind !== "administrator" &&
    persona.kind !== "auditor"
  ) {
    return (
      <HomeShell personaFirstName={firstName(persona.displayName)}>
        <EmptyState
          title="No students in your scope yet"
          description="Once a student is assigned to you — as a case manager, teacher, or family member — every event on their record will land here. Switch persona to preview the staff view, or visit /admin/people to add yourself to a student."
          action={<Link href="/admin/persona">Switch persona →</Link>}
        />
      </HomeShell>
    );
  }

  const posts = feed.listPosts({
    personaId: persona.id,
    personaKind: persona.kind,
    ...(persona.kind === "administrator" || persona.kind === "auditor"
      ? {}
      : { studentIds: scopeStudentIds }),
    limit: 50,
    rootPostsOnly: true,
  });

  if (posts.length === 0) {
    return (
      <HomeShell personaFirstName={firstName(persona.displayName)}>
        <EmptyState
          title="Nothing has happened in your scope yet"
          description="The activity stream picks up the moment a meeting is scheduled, a notice is sent, or a decision is recorded. Until then, your homepage stays quiet."
          action={<Link href="/students">Open your students →</Link>}
        />
      </HomeShell>
    );
  }

  const pinned = posts.filter((p) => p.pinnedAt !== undefined);
  const chronological = posts.filter((p) => p.pinnedAt === undefined);

  // Family-persona name-set for second-person rewriting.
  // The util lives in @plugin/ui so the per-student and
  // inbox pages can share it. Other personas pass through
  // unchanged.
  const viewerNames = viewerNamesFor(persona);

  return (
    <HomeShell personaFirstName={firstName(persona.displayName)}>
      {pinned.length > 0 && (
        <PinnedSection
          posts={pinned}
          peopleIndex={peopleIndex}
          peopleKindIndex={peopleKindIndex}
          studentIndex={studentIndex}
          viewerNames={viewerNames}
        />
      )}
      <StreamSection
        title="Recent activity"
        subtitle={
          persona.kind === "administrator" || persona.kind === "auditor"
            ? "Across every student in the district"
            : `Across ${String(scopeStudentIds.length)} student${scopeStudentIds.length === 1 ? "" : "s"} in your scope`
        }
        posts={chronological}
        peopleIndex={peopleIndex}
        peopleKindIndex={peopleKindIndex}
        studentIndex={studentIndex}
        viewerNames={viewerNames}
      />
    </HomeShell>
  );
}

function HomeShell(props: {
  personaFirstName: string;
  children: ReactNode;
}): ReactNode {
  const greeting = greetingFor(new Date());
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1
          className="font-semibold"
          style={{
            color: "var(--ui-ink)",
            fontSize: "var(--ui-text-title)",
            lineHeight: "var(--ui-text-title-leading)",
          }}
        >
          {greeting}, {props.personaFirstName} — here's what's happening
        </h1>
        <p
          style={{
            color: "var(--ui-muted)",
            fontSize: "var(--ui-text-meta)",
          }}
        >
          The activity stream across your scope. Pinned items stay at the top;
          everything else is chronological.
        </p>
      </header>
      {props.children}
    </main>
  );
}

function PinnedSection(props: {
  posts: readonly FeedPost[];
  peopleIndex: Map<string, string>;
  peopleKindIndex: Map<string, string>;
  studentIndex: Map<string, string>;
  viewerNames: ReadonlySet<string>;
}): ReactNode {
  return (
    <section data-pinned-section className="flex flex-col gap-2">
      <h2
        className="uppercase tracking-eyebrow font-semibold"
        style={{
          color: "var(--ui-muted)",
          fontSize: "var(--ui-text-label)",
        }}
      >
        Pinned · {String(props.posts.length)}
      </h2>
      <ol className="flex flex-col gap-2" data-pinned-feed>
        {props.posts.map((p) => (
          <ActivityCard
            key={p.id}
            {...adaptToCard(
              p,
              props.peopleIndex,
              props.peopleKindIndex,
              props.studentIndex,
              props.viewerNames,
            )}
            pinned
          />
        ))}
      </ol>
    </section>
  );
}

function StreamSection(props: {
  title: string;
  subtitle: string;
  posts: readonly FeedPost[];
  peopleIndex: Map<string, string>;
  peopleKindIndex: Map<string, string>;
  studentIndex: Map<string, string>;
  viewerNames: ReadonlySet<string>;
}): ReactNode {
  return (
    <section data-activity-stream className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <h2
          className="uppercase tracking-eyebrow font-semibold"
          style={{
            color: "var(--ui-muted)",
            fontSize: "var(--ui-text-label)",
          }}
        >
          {props.title}
        </h2>
        <span
          style={{
            color: "var(--ui-subtle)",
            fontSize: "var(--ui-text-label)",
          }}
        >
          {props.subtitle}
        </span>
      </div>
      <ol className="flex flex-col gap-2" data-activity-feed>
        {props.posts.map((p) => (
          <ActivityCard
            key={p.id}
            {...adaptToCard(
              p,
              props.peopleIndex,
              props.peopleKindIndex,
              props.studentIndex,
              props.viewerNames,
            )}
          />
        ))}
      </ol>
    </section>
  );
}

/**
 * Translate a stored FeedPost into ActivityCard props.
 * Resolves author display name + role + kind chip + tone +
 * drill link. Student-name is prepended to the summary so a
 * cross-student stream reads "About Mia · Notice of meeting
 * sent to family" instead of just "Notice of meeting sent
 * to family" (the per-student page doesn't need this because
 * everything there is implicitly about one student).
 */
function adaptToCard(
  p: FeedPost,
  peopleIndex: Map<string, string>,
  peopleKindIndex: Map<string, string>,
  studentIndex: Map<string, string>,
  viewerNames: ReadonlySet<string>,
): {
  readonly id: string;
  readonly authorName: string;
  readonly authorRole?: string;
  readonly at: string;
  readonly kind: string;
  readonly tone: ActivityCardTone;
  readonly summary?: string;
  readonly body: ReactNode;
  readonly citations?: readonly string[];
  readonly drillRoute?: string;
} {
  const authorName =
    p.authorPersonId !== null
      ? (peopleIndex.get(p.authorPersonId) ?? p.authorPersonId)
      : (p.authorLabel ?? "Casework system");
  const authorRoleRaw =
    p.authorPersonId !== null
      ? peopleKindIndex.get(p.authorPersonId)
      : undefined;
  const authorRole =
    authorRoleRaw !== undefined
      ? authorRoleRaw.replace(/_/g, " ")
      : p.authorPersonId === null
        ? "automation"
        : undefined;
  const presentation = MEETINGS_KIND_PRESENTATION[p.kind] ?? {
    label: "ACTIVITY",
    tone: "neutral" as const,
  };
  const studentName = studentIndex.get(p.studentId);
  const summary =
    studentName !== undefined
      ? p.summary !== undefined
        ? `About ${studentName} · ${rewriteForViewer(p.summary, viewerNames)}`
        : `About ${studentName}`
      : p.summary !== undefined
        ? rewriteForViewer(p.summary, viewerNames)
        : undefined;
  const body = rewriteForViewer(p.body, viewerNames);
  return {
    id: p.id,
    authorName,
    ...(authorRole !== undefined ? { authorRole } : {}),
    at: p.publishedAt,
    kind: presentation.label,
    tone: presentation.tone,
    ...(summary !== undefined ? { summary } : {}),
    body,
    ...(p.citations !== undefined && p.citations.length > 0
      ? { citations: p.citations }
      : {}),
    ...(p.drillRoute !== undefined ? { drillRoute: p.drillRoute } : {}),
  };
}

function firstName(displayName: string | undefined): string {
  if (displayName === undefined || displayName.length === 0) return "there";
  const cleaned = displayName.replace(/\([^)]*\)/g, "").trim();
  const first = cleaned.split(/\s+/)[0];
  return first ?? "there";
}

function greetingFor(d: Date): string {
  const h = d.getHours();
  if (h < 5) return "Working late";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}
