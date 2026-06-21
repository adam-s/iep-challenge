"use client";

import { ChevronDown, MoreHorizontal } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FormDialog } from "@/components/ui/form-dialog";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Specimen, Variant, Variants } from "../gallery-kit";

// Overlays & disclosure catalog — everything that opens over or expands within
// the current surface. "use client" because every one of these is interactive
// and authored with a trigger here (so client-authored triggers are safe — no
// RSC serialization of the trigger across the boundary).

export default function OverlaysGalleryPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Components"
        title="Overlays & disclosure"
        description="Surfaces that open over the page or expand within it — modals, popovers, side sheets, menus, the command palette, and the accordion / tabs / collapsible disclosure set. Each opens from its own trigger so the catalog shows the real interaction."
      />
      <PageBody>
        <Specimen
          title="Dialog"
          note="A modal for a focused decision that needs the page's context held still — a confirmation, a short read-and-acknowledge. Compose Dialog › DialogTrigger › DialogContent › DialogHeader/DialogFooter. For a whole form, reach for FormDialog instead; for a side panel, a Sheet."
          api="Dialog · DialogTrigger · DialogContent · DialogHeader · DialogFooter"
        >
          <Variants>
            <Variant label="Dialog">
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm">Open dialog</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Share this draft with the family?</DialogTitle>
                    <DialogDescription>
                      Pat Rivera will be able to read the draft IEP and leave comments. They will not be able to edit it.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter showCloseButton>
                    <Button>Share draft</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </Variant>
          </Variants>
        </Specimen>

        <Specimen
          title="FormDialog"
          note="Opens a dense relational form in place — an event with attendees, a service-minutes log — instead of navigating away. Pinned header and footer, scrollable body. Pass `trigger`, `title`, optional `description`, the form fields as children, and an optional `saveLabel`."
          api="trigger · title · description? · children · saveLabel?"
        >
          <Variants>
            <Variant label="FormDialog">
              <FormDialog
                trigger={<Button variant="outline" size="sm">Log service minutes</Button>}
                title="Log service minutes"
                description="Record a session for Maria Alvarez against this week's allotment."
                saveLabel="Save session"
              >
                <div className="space-y-4">
                  <Field label="Date">
                    <Input type="date" name="date" />
                  </Field>
                  <Field label="Minutes">
                    <Input type="number" name="minutes" placeholder="30" />
                  </Field>
                  <Field label="Note">
                    <Input name="note" placeholder="Worked on reading fluency goal" />
                  </Field>
                </div>
              </FormDialog>
            </Variant>
          </Variants>
        </Specimen>

        <Specimen
          title="Popover"
          note="A small contextual panel anchored to its trigger — a quick detail, a tiny form, a filter. Lighter than a Dialog; it doesn't trap focus over the whole page. Compose Popover › PopoverTrigger › PopoverContent (with optional PopoverHeader/Title/Description)."
          api="Popover · PopoverTrigger · PopoverContent"
        >
          <Variants>
            <Variant label="Popover">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm">Review details</Button>
                </PopoverTrigger>
                <PopoverContent>
                  <PopoverHeader>
                    <PopoverTitle>Next annual review</PopoverTitle>
                    <PopoverDescription>Due June 12, 2026</PopoverDescription>
                  </PopoverHeader>
                  <p className="text-label text-muted-foreground">
                    Casey Liu is the case manager. The draft has been shared with the family.
                  </p>
                </PopoverContent>
              </Popover>
            </Variant>
          </Variants>
        </Specimen>

        <Specimen
          title="Sheet"
          note="A panel that slides in from an edge for a secondary task that wants room but shouldn't replace the page — a detail drawer, a filters panel, a quick-edit. Compose Sheet › SheetTrigger › SheetContent (`side` defaults to right) › SheetHeader/SheetFooter."
          api='Sheet · SheetTrigger · SheetContent (side?)'
        >
          <Variants>
            <Variant label="Sheet">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" size="sm">Open sheet</Button>
                </SheetTrigger>
                <SheetContent>
                  <SheetHeader>
                    <SheetTitle>Maria Alvarez</SheetTitle>
                    <SheetDescription>Grade 4 · Case manager Casey Liu</SheetDescription>
                  </SheetHeader>
                  <div className="px-4 text-label text-muted-foreground">
                    A side panel keeps the roster visible while you read one student&rsquo;s detail.
                  </div>
                  <SheetFooter>
                    <SheetClose asChild>
                      <Button variant="outline" className="w-full">Close</Button>
                    </SheetClose>
                  </SheetFooter>
                </SheetContent>
              </Sheet>
            </Variant>
          </Variants>
        </Specimen>

        <Specimen
          title="DropdownMenu"
          note="A list of actions or destinations off a single trigger — a row's overflow menu, an account menu. Compose DropdownMenu › DropdownMenuTrigger › DropdownMenuContent with Items, an optional Label, and Separators. Use the destructive item variant for a removing action."
          api="DropdownMenu · DropdownMenuTrigger · DropdownMenuContent · DropdownMenuItem"
        >
          <Variants>
            <Variant label="DropdownMenu">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon-sm" aria-label="Open menu">
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuLabel>Maria Alvarez</DropdownMenuLabel>
                  <DropdownMenuItem>Open student record</DropdownMenuItem>
                  <DropdownMenuItem>Share draft with family</DropdownMenuItem>
                  <DropdownMenuItem>Reassign case manager</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive">Remove from caseload</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </Variant>
          </Variants>
        </Specimen>

        <Specimen
          title="Command"
          note="A searchable, keyboard-first list — a command palette, a fast student picker. Compose Command › CommandInput › CommandList › CommandGroup › CommandItem, with CommandEmpty for no matches. Shown here in a bordered box; wrap it in CommandDialog to open it as a palette."
          api="Command · CommandInput · CommandList · CommandGroup · CommandItem · CommandEmpty"
        >
          <div className="max-w-md overflow-hidden rounded-lg border border-border">
            <Command>
              <CommandInput placeholder="Find a student or action…" />
              <CommandList>
                <CommandEmpty>No matches found.</CommandEmpty>
                <CommandGroup heading="Students">
                  <CommandItem>Maria Alvarez</CommandItem>
                  <CommandItem>Devon Carter</CommandItem>
                  <CommandItem>Aisha Rahman</CommandItem>
                </CommandGroup>
                <CommandGroup heading="Actions">
                  <CommandItem>Log service minutes</CommandItem>
                  <CommandItem>Schedule a meeting</CommandItem>
                </CommandGroup>
              </CommandList>
            </Command>
          </div>
        </Specimen>

        <Specimen
          title="Accordion"
          note="Stacked sections where more than one can stay open — an FAQ, grouped settings, the parts of a long plan. Compose Accordion (type single/multiple) › AccordionItem › AccordionTrigger/AccordionContent. Reach for Tabs instead when the sections are peers the user switches between."
          api="Accordion · AccordionItem · AccordionTrigger · AccordionContent"
        >
          <div className="max-w-xl">
            <Accordion type="single" collapsible defaultValue="present-levels">
              <AccordionItem value="present-levels">
                <AccordionTrigger>Present levels of performance</AccordionTrigger>
                <AccordionContent>
                  A plain-language summary of where the student is now, drawn from the most recent evaluation and progress data.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="goals">
                <AccordionTrigger>Annual goals</AccordionTrigger>
                <AccordionContent>
                  Each goal pairs a measurable target with how progress will be monitored and reported to the family.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="services">
                <AccordionTrigger>Services & accommodations</AccordionTrigger>
                <AccordionContent>
                  The specially designed instruction, related services, and supports, each with frequency and setting.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </Specimen>

        <Specimen
          title="Collapsible"
          note="The simplest disclosure — one trigger, one region that shows or hides. Use it to tuck away secondary detail (an advanced filter, an audit trail) without the section chrome of an Accordion. You bring your own trigger and styling."
          api="Collapsible · CollapsibleTrigger · CollapsibleContent"
        >
          <div className="max-w-xl">
            <Collapsible>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm">
                  Show audit trail
                  <ChevronDown />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-2 rounded-md border border-border bg-surface-sunk px-3 py-2 text-label text-muted-foreground">
                Draft created by Casey Liu · shared with Pat Rivera · acknowledged by the family.
              </CollapsibleContent>
            </Collapsible>
          </div>
        </Specimen>
      </PageBody>
    </Page>
  );
}
