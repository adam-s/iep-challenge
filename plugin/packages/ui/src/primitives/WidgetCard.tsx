/**
 * WidgetCard — right-rail widget container (iter 78b).
 *
 * Modeled on Salesforce Health Cloud's Case-Detail right rail:
 * stacked widgets (Milestones, Knowledge) with a header strip
 * (icon + title + collapse chevron + overflow menu) and a body
 * with widget-specific content.
 *
 * Same shape as CollapsibleCard but with a different visual
 * treatment for the rail context (slightly more elevation,
 * widget-icon callout).
 *
 * Pure visual primitive; caller renders the widget body.
 */
import type { ReactNode } from "react";

export interface WidgetCardProps {
  readonly title: string;
  readonly icon?: ReactNode;
  /** Optional small note rendered below the title (e.g.
   *  "200+ Items · Sorted by Relevancy"). */
  readonly subtitle?: string;
  /** Optional right-aligned slot in the header (overflow menu, etc.). */
  readonly headerRight?: ReactNode;
  readonly children: ReactNode;
}

export function WidgetCard(props: WidgetCardProps): ReactNode {
  return (
    <section
      className="overflow-hidden border"
      style={{
        background: "var(--ui-surface)",
        borderRadius: "var(--ui-radius-md)",
        borderColor: "var(--ui-hairline)",
      }}
      data-widget-card
    >
      <header
        className="flex items-center gap-2 border-b px-3 py-2 border-hairline-soft"
        
      >
        {props.icon !== undefined && (
          <span
            aria-hidden
            className="inline-flex shrink-0 text-accent"
            
          >
            {props.icon}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div
            className="truncate font-semibold"
            style={{
              color: "var(--ui-ink)",
              fontSize: "var(--ui-text-body)",
              lineHeight: "var(--ui-text-body-leading)",
            }}
          >
            {props.title}
          </div>
          {props.subtitle !== undefined && (
            <div
              className="truncate"
              style={{
                color: "var(--ui-muted)",
                fontSize: "var(--ui-text-label)",
                lineHeight: "var(--ui-text-label-leading)",
              }}
            >
              {props.subtitle}
            </div>
          )}
        </div>
        {props.headerRight !== undefined && (
          <div className="shrink-0">{props.headerRight}</div>
        )}
      </header>
      <div className="px-3 py-2">{props.children}</div>
    </section>
  );
}
