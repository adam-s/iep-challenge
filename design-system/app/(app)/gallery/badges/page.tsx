import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Specimen, Variants, Variant } from "../gallery-kit";

export default function BadgesGalleryPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Components"
        title="Badge"
        description="A small inline chip — a count, a label, or a status. Variant sets the visual weight; tone is the closed status set. To show a state, reach for tone — never hand-roll the surface/foreground/border triad at a call site."
      />
      <PageBody>
        <Specimen
          title="Variants"
          note="Plain chips with no status meaning — a count, a category, a tag. Default is the filled accent; secondary and outline recede; destructive flags an error count."
          api='variant="default | secondary | outline | destructive"'
        >
          <Variants>
            <Variant label='variant="default"'>
              <Badge>12 active</Badge>
            </Variant>
            <Variant label='variant="secondary"'>
              <Badge variant="secondary">Draft</Badge>
            </Variant>
            <Variant label='variant="outline"'>
              <Badge variant="outline">Reading</Badge>
            </Variant>
            <Variant label='variant="destructive"'>
              <Badge variant="destructive">3 errors</Badge>
            </Variant>
          </Variants>
        </Specimen>

        <Specimen
          title="Tones"
          note="The one way to render a status chip. Pair tone with variant='outline' to get the canonical surface + foreground + border triad. ok / warning / overdue / info are reserved for state; accent is the single indigo highlight. Never re-roll the triad by hand."
          api='tone="ok | warning | overdue | info | accent" variant="outline"'
        >
          <Variants>
            <Variant label='tone="ok"'>
              <Badge variant="outline" tone="ok">
                Consent on file
              </Badge>
            </Variant>
            <Variant label='tone="warning"'>
              <Badge variant="outline" tone="warning">
                Review due soon
              </Badge>
            </Variant>
            <Variant label='tone="overdue"'>
              <Badge variant="outline" tone="overdue">
                Evaluation overdue
              </Badge>
            </Variant>
            <Variant label='tone="info"'>
              <Badge variant="outline" tone="info">
                In progress
              </Badge>
            </Variant>
            <Variant label='tone="accent"'>
              <Badge variant="outline" tone="accent">
                New
              </Badge>
            </Variant>
          </Variants>
        </Specimen>
      </PageBody>
    </Page>
  );
}
