import { DisclosureCard } from "@iep/ui";
import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { AppShell } from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { adminNav } from "../../../../lib/admin-nav";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";
import { AnnouncementForm } from "./announcement-form";

// Administrator district-announcement composer. Authoring a NEW
// district_announcement was deferred out of the cycle-65 thread-detail
// surface because it needs an audience-selector picker (which sub-set
// of the district: guardians, teachers, specialists, case managers).
// The picker lives on this dedicated /admin/messages/new route so the
// thread-detail composer stays a clean REPLY surface.
//
// The disclosure card cites 34 CFR §300.500 — the procedural-safeguards
// floor that grounds every district-wide message about IDEA rights.
// District announcements that don't carry procedural content (a
// schedule reminder, an event notice) still ride under §300.500's
// notice obligations to the audience — the citation documents the
// floor, not the per-announcement basis.
//
// The form is a client component (multi-checkbox audience picker
// needs React state) handing a JSON-serialized audience list to the
// server action. The action materializes the thread + posts the body,
// then redirects into /admin/messages/{threadId}.

const nav = adminNav;

export default async function NewAdminAnnouncementPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Administrator · Messages"
        title="New district announcement"
        description="Compose a message to every active person in one or more persona cohorts. A new thread is created on send — recipients see it in their inbox and can reply if their audience permits."
      />
      <div
        className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8"
        data-page-mode="focus"
      >
        <Link
          href="/admin/messages"
          className="inline-flex items-center gap-1 text-sm"
          style={{ color: "var(--shell-accent)" }}
        >
          <ArrowLeftIcon className="size-3" aria-hidden />
          Back to inbox
        </Link>
        <div className="mt-5">
          <DisclosureCard
            audience="admin"
            headline="Why the procedural-safeguards floor applies"
            summary={
              <p>
                Districts owe families a written notice of procedural
                safeguards at fixed milestones and on request. A
                district-wide announcement is one of the channels that
                supports those notice obligations — the audit substrate
                records who the announcement reached and when, so the
                district can show the floor was met if a family later
                asks.
              </p>
            }
            citation={{
              ref: "34 CFR §300.500",
              text: "Each State educational agency, State agency, and LEA shall ensure that the requirements of §§300.500 through 300.536 are met. Each LEA shall establish, maintain, and implement procedural safeguards that meet the requirements of §§300.500 through 300.536.",
            }}
          />
        </div>
        <div className="mt-6">
          <AnnouncementForm />
        </div>
      </div>
    </AppShell>
  );
}
