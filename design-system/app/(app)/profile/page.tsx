import { Mail, SquarePen } from "lucide-react";
import { Page, PageBody } from "@/components/page";
import { Columns, Rail } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { StatCard } from "@/components/ui/stat-card";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { ActivityFeed } from "@/components/ui/activity-feed";
import { cn } from "@/lib/utils";
import { profile } from "@/lib/sample/records";
import { VIEWER_ACTIVITY } from "@/lib/sample/activity";
import { SectionLabel } from "@/components/ui/section";

export default function ProfilePage() {
  return (
    <Page>
      <PageBody className="pt-8">
        {/* Banner card with overlapping avatar */}
        <Card className="gap-0 overflow-hidden p-0">
          <div aria-hidden className="h-28 bg-gradient-to-br from-primary/15 to-status-ok-surface" />
          <div className="px-6 pb-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex items-end gap-4">
                <InitialsAvatar
                  name={profile.name}
                  size="lg"
                  className="-mt-8 size-16 text-title ring-4 ring-card"
                />
                <div className="pb-1">
                  <Heading variant="section" as="h1">
                    {profile.name}
                  </Heading>
                  <p className="text-body text-muted-foreground">
                    {profile.role} · {profile.school} · {profile.email}
                  </p>
                </div>
              </div>
              <div className="flex gap-2 pb-1">
                <Button size="sm" variant="outline">
                  <Mail /> Email
                </Button>
                <Button size="sm" variant="outline">
                  <SquarePen /> Edit profile
                </Button>
              </div>
            </div>
          </div>
        </Card>

        {/* Stat tiles */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {profile.stats.map((s) => (
            <StatCard key={s.label} label={s.label} value={s.value} unit={s.unit} />
          ))}
        </div>

        <Columns preset="main-rail" className="mt-8 [--rail-w:22rem]">
          <div className="min-w-0">
            <SectionLabel className="mb-3">
              Your week
            </SectionLabel>
            <ActivityFeed entries={VIEWER_ACTIVITY} />
          </div>

          <Rail>
            <SectionLabel>
              Preferences
            </SectionLabel>
            <Card size="sm" className="gap-0 overflow-hidden p-0">
              {profile.preferences.map((p, i) => (
                <div
                  key={p.label}
                  className={cn(
                    "px-4 py-3",
                    i < profile.preferences.length - 1 && "border-b border-border",
                  )}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-body font-medium text-foreground">{p.label}</span>
                    <span className="text-label text-muted-foreground">{p.value}</span>
                  </div>
                  <p className="mt-0.5 text-label leading-relaxed text-muted-foreground">
                    {p.description}
                  </p>
                </div>
              ))}
            </Card>
          </Rail>
        </Columns>
      </PageBody>
    </Page>
  );
}
