/**
 * Breadcrumbs — the data-driven trail for a PageHeader's breadcrumb slot. Maps a
 * short `items` array onto the @keystone/ui Breadcrumb parts: ancestors with a
 * `to` become client-navigating links (react-router `Link` via `asChild`, so no
 * full reload), and the LAST crumb is always the current page (plain text), per
 * the design-system rule. Keep trails short — two or three levels. Lives here (the
 * first consumer); promote to a shared frontend package when a 2nd plugin needs it.
 */
import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Home } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@keystone/ui";

/**
 * One crumb. `to` makes it a link; the last crumb is the current page (never a
 * link). `icon` replaces the label visually (the label stays as the accessible
 * name) — used for the Home crumb.
 */
export interface Crumb {
  readonly label: string;
  readonly to?: string;
  readonly icon?: ReactNode;
}

/**
 * The Home crumb every trail starts with — a stable root anchor (so the breadcrumb
 * row is present on EVERY page and the title never shifts), linking to the landing.
 */
export const HOME_CRUMB: Crumb = { label: "Home", to: "/", icon: <Home className="size-3.5" aria-hidden /> };

export function Breadcrumbs({ items }: { readonly items: readonly Crumb[] }) {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        {items.map((item, i) => {
          const isLast = i === items.length - 1;
          const content = item.icon ?? item.label;
          const ariaLabel = item.icon !== undefined ? item.label : undefined;
          return (
            <Fragment key={`${item.label}-${String(i)}`}>
              <BreadcrumbItem>
                {item.to !== undefined && !isLast ? (
                  <BreadcrumbLink asChild>
                    <Link to={item.to} aria-label={ariaLabel}>
                      {content}
                    </Link>
                  </BreadcrumbLink>
                ) : (
                  <BreadcrumbPage aria-label={ariaLabel}>{content}</BreadcrumbPage>
                )}
              </BreadcrumbItem>
              {!isLast ? <BreadcrumbSeparator /> : null}
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
