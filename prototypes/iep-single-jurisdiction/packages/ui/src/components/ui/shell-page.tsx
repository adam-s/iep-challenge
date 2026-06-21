import { Container, Flex } from "@radix-ui/themes";
import * as React from "react";
import { cn } from "../../lib/cn";
import { Body, Eyebrow, Heading } from "./typography";

// ShellPage is the canonical page chassis. Every top-level app surface
// (admin home, case home, the four stakeholder shells) composes here.
// Owning the chassis in one place means one h1 size, one max-width, one
// padding/gap cadence across the product.
//
// The header composition (eyebrow → title → lede) mirrors the
// `PageHeader` primitive in `prototypes/iep-app-shells/` — the eyebrow
// is the contextual breadcrumb / classification line; the title is the
// plain-language headline; the lede explains the room in one sentence.

export interface ShellPageProps
  extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  title: React.ReactNode;
  /**
   * A small, all-caps classification or breadcrumb line rendered above
   * the title. Use for contextual labels ("Re-evaluation · Scoping",
   * "Initial FIE · REED §300.305"). The plain-language title carries
   * the headline; the eyebrow carries the legal / classification anchor.
   */
  eyebrow?: React.ReactNode;
  lede?: React.ReactNode;
  // Chassis width. `narrative` (~768px) is the reading-optimum for
  // prose-heavy surfaces. `wide` (~1152px) lets dense surfaces (tables,
  // dashboards) breathe on desktop without abandoning the chassis.
  width?: "narrative" | "wide";
  /**
   * Hint to the control-room harness about the surface intent. Default
   * "queue" (caseload / list / dashboard — queue items should render).
   * "focus" marks intentional sub-routes (forms, single-entity editors)
   * where derived queue items are deliberately absent; the agreement
   * checker downgrades absences to info-level rather than red.
   */
  pageMode?: "queue" | "focus";
}

const WIDTH_TO_CONTAINER = {
  narrative: "3" as const,
  wide: "4" as const,
};

export const ShellPage = React.forwardRef<HTMLElement, ShellPageProps>(
  (
    {
      title,
      eyebrow,
      lede,
      width = "narrative",
      pageMode = "queue",
      className,
      children,
      ...props
    },
    ref,
  ) => (
    <main
      ref={ref}
      data-page-mode={pageMode}
      className={cn("min-h-screen pt-16 pb-24", className)}
      {...props}
    >
      <Container size={WIDTH_TO_CONTAINER[width]} px="6">
        <Flex direction="column" gap="8">
          <Flex direction="column" gap="3" className="max-w-3xl">
            {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
            <Heading level={1}>{title}</Heading>
            {lede ? (
              <Body muted className="text-balance text-[1.0625rem] leading-7">
                {lede}
              </Body>
            ) : null}
          </Flex>
          {children}
        </Flex>
      </Container>
    </main>
  ),
);
ShellPage.displayName = "ShellPage";
