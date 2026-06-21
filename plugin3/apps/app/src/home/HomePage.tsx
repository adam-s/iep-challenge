/**
 * Home — the app's landing surface. Intentionally empty for now: a *framed*
 * empty state (not a blank page), so it proves the shell renders a routed page
 * and seats the PageLayout vocabulary the real surfaces will adopt. Content
 * lands here as plugin surfaces are wired in.
 */
import { PageLayout, PageHeader, Card, CardContent, Text } from "@keystone/ui";

export function HomePage() {
  return (
    <PageLayout
      variant="detail"
      header={<PageHeader eyebrow="Workspace" title="Home" description="Your landing surface." />}
    >
      <Card>
        <CardContent className="pt-6">
          <Text tone="muted">Nothing here yet — this space fills in as surfaces are wired.</Text>
        </CardContent>
      </Card>
    </PageLayout>
  );
}
