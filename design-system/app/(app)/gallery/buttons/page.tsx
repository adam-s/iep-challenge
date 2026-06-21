import { ArrowRight, Plus, Trash2, MoreHorizontal } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Specimen, Variants, Variant } from "../gallery-kit";

export default function ButtonsGalleryPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Components"
        title="Button"
        description="The one action affordance. Variant carries intent (default for the primary action, destructive for removals); size matches the density of its row. Reach for a tone prop on Badge for status — Button is for verbs."
      />
      <PageBody>
        <Specimen
          title="Variants"
          note="One default per surface — the primary action. Secondary and outline carry lower-emphasis actions; ghost recedes into a toolbar; link reads inline. Destructive is reserved for removal."
          api='variant="default | secondary | outline | ghost | destructive | link"'
        >
          <Variants>
            <Variant label='variant="default"'>
              <Button variant="default">Save plan</Button>
            </Variant>
            <Variant label='variant="secondary"'>
              <Button variant="secondary">Review later</Button>
            </Variant>
            <Variant label='variant="outline"'>
              <Button variant="outline">Add note</Button>
            </Variant>
            <Variant label='variant="ghost"'>
              <Button variant="ghost">Dismiss</Button>
            </Variant>
            <Variant label='variant="destructive"'>
              <Button variant="destructive">Remove draft</Button>
            </Variant>
            <Variant label='variant="link"'>
              <Button variant="link">Open the meeting</Button>
            </Variant>
          </Variants>
        </Specimen>

        <Specimen
          title="Sizes"
          note="Match the button to its row's density. lg leads a page header; default is the body workhorse; sm and xs sit inside dense tables and toolbars."
          api='size="default | sm | lg | xs"'
        >
          <div className="flex flex-wrap items-center gap-x-8 gap-y-6">
            <Variant label='size="lg"'>
              <Button size="lg">Schedule meeting</Button>
            </Variant>
            <Variant label='size="default"'>
              <Button size="default">Schedule meeting</Button>
            </Variant>
            <Variant label='size="sm"'>
              <Button size="sm">Schedule meeting</Button>
            </Variant>
            <Variant label='size="xs"'>
              <Button size="xs">Schedule meeting</Button>
            </Variant>
          </div>
        </Specimen>

        <Specimen
          title="With an icon"
          note="A lucide glyph as the first child leads the label; as the last child it trails it (use for forward navigation). Set data-icon so the button reclaims the edge padding."
          api="<Button><Icon /> Label</Button>"
        >
          <Variants>
            <Variant label="leading icon">
              <Button>
                <Plus data-icon="inline-start" /> Add goal
              </Button>
            </Variant>
            <Variant label="trailing icon">
              <Button variant="outline">
                Continue to consent <ArrowRight data-icon="inline-end" />
              </Button>
            </Variant>
          </Variants>
        </Specimen>

        <Specimen
          title="Icon-only"
          note="A square button carrying a single glyph and no label — always pass aria-label so it stays reachable to a screen reader. Use the icon-* sizes."
          api='size="icon-sm" aria-label="…"'
        >
          <Variants>
            <Variant label='size="icon"'>
              <Button size="icon" variant="ghost" aria-label="More actions">
                <MoreHorizontal />
              </Button>
            </Variant>
            <Variant label='size="icon-sm"'>
              <Button size="icon-sm" variant="ghost" aria-label="More actions">
                <MoreHorizontal />
              </Button>
            </Variant>
            <Variant label='size="icon-xs"'>
              <Button size="icon-xs" variant="ghost" aria-label="More actions">
                <MoreHorizontal />
              </Button>
            </Variant>
            <Variant label='size="icon-lg"'>
              <Button size="icon-lg" variant="outline" aria-label="Remove draft">
                <Trash2 />
              </Button>
            </Variant>
          </Variants>
        </Specimen>

        <Specimen
          title="Disabled"
          note="A blocked action stays visible but dims and stops receiving pointer events. Pair it with a hint that says what would unblock it — never a dead button with no explanation."
          api="disabled"
        >
          <Variants>
            <Variant label="default · disabled">
              <Button disabled>Send notice</Button>
            </Variant>
            <Variant label="outline · disabled">
              <Button variant="outline" disabled>
                Add note
              </Button>
            </Variant>
          </Variants>
        </Specimen>
      </PageBody>
    </Page>
  );
}
