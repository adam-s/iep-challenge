"use client";

import { Inbox, TriangleAlert } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Specimen, Variant, Variants } from "../gallery-kit";

// Feedback catalog — the surfaces that speak to the user when something is
// wrong, missing, loading, or needs explanation. "use client" because Tooltip
// is interactive. TooltipProvider already wraps the app shell — do NOT add one.

export default function FeedbackGalleryPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Components"
        title="Feedback & status"
        description="How the system talks back — alerts for things that need attention, honest empty states instead of a blank panel, loading skeletons that mirror the real layout, and tooltips for the explanation that doesn't fit inline."
      />
      <PageBody>
        <Specimen
          title="Alert"
          note="An inline callout for something the person should notice on this surface — a heads-up (default) or a problem that blocks the action (destructive). Compose Alert › AlertTitle/AlertDescription, with an optional leading icon. Use the destructive variant only for a real failure, never for emphasis."
          api='variant="default | destructive"'
        >
          <div className="flex max-w-xl flex-col gap-4">
            <Alert>
              <Inbox />
              <AlertTitle>Draft saved</AlertTitle>
              <AlertDescription>
                Pat Rivera will see the shared draft the next time they open the family portal.
              </AlertDescription>
            </Alert>
            <Alert variant="destructive">
              <TriangleAlert />
              <AlertTitle>Consent timeline has lapsed</AlertTitle>
              <AlertDescription>
                The evaluation cannot proceed until a new consent is recorded for this student.
              </AlertDescription>
            </Alert>
          </div>
        </Specimen>

        <Specimen
          title="EmptyState"
          note="An honest empty cell — a calm dashed frame, an optional icon, a warm human line, and at most one action. Use it for 'no messages yet', 'nothing scheduled', '{name} hasn't shared anything'. Never a heavy fill or a shrug."
          api="icon? · title · description? · action?"
        >
          <div className="max-w-xl">
            <EmptyState
              icon={Inbox}
              title="No messages yet"
              description="When a family member or a colleague writes about this student, the conversation will show up here."
              action={<Button size="sm">Start a message</Button>}
            />
          </div>
        </Specimen>

        <Specimen
          title="Skeleton"
          note="A loading placeholder that mirrors the shape of the content it stands in for — a header line, a paragraph, a row with an avatar. It keeps the layout from jumping when real data arrives. Match the skeleton's proportions to the final content; don't show a generic gray block."
          api="className (sized via Tailwind scale)"
        >
          <div className="flex max-w-xl flex-col gap-6">
            <div className="space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
            </div>
            <div className="flex items-center gap-3">
              <Skeleton className="size-9 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-3 w-48" />
              </div>
            </div>
          </div>
        </Specimen>

        <Specimen
          title="Tooltip"
          note="A short explanation on hover or focus for something the label can't fully say — what an icon button does, what a status means. Compose Tooltip › TooltipTrigger (asChild on the real control) › TooltipContent. The provider lives in the app shell already, so a bare Tooltip just works. Keep it to a phrase; anything longer belongs inline."
          api="Tooltip · TooltipTrigger · TooltipContent"
        >
          <Variants>
            <Variant label="on a Button">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" size="sm">
                    What does &ldquo;On track&rdquo; mean?
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  Every service minute is logged and the next review is more than 30 days out.
                </TooltipContent>
              </Tooltip>
            </Variant>
          </Variants>
        </Specimen>
      </PageBody>
    </Page>
  );
}
