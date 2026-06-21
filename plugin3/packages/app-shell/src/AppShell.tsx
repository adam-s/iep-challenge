/**
 * The dashboard shell components — pure structure. The skeleton mirrors
 * plugin2's HostShell (rail · bar · page), restyled with the neutral
 * provisional palette in shell.css. No design-system import; these are
 * scaffolding the real UI work will replace region by region.
 */
import { createElement, type ReactElement, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  identityApiRef,
  useApiHolder,
  useRouteRef,
  type NavItemData,
} from "@keystone/frontend-plugin-api";
import { PersonaPicker } from "./PersonaPicker.js";
import "./shell.css";

/** Dev persona switcher — renders only if an IdentityApi is installed. */
function PersonaSwitcher(): ReactElement | null {
  const identity = useApiHolder().get(identityApiRef);
  return identity ? createElement(PersonaPicker, { identity }) : null;
}

/** A single rail link; resolves its routeRef and marks itself active by path. */
function RailLink(props: { readonly item: NavItemData }): ReactElement {
  const resolve = useRouteRef(props.item.routeRef);
  const href = resolve(undefined as never);
  const { pathname } = useLocation();
  const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  const Icon = props.item.icon;
  return (
    <Link to={href} className="ks-rail__link" {...(active ? { "aria-current": "page" } : {})}>
      {Icon !== undefined ? <Icon size={16} /> : null}
      <span>{props.item.label}</span>
    </Link>
  );
}

const sortItems = (a: NavItemData, b: NavItemData): number =>
  (a.order ?? 100) - (b.order ?? 100) || a.label.localeCompare(b.label);

function RailList(props: { readonly items: ReadonlyArray<NavItemData> }): ReactElement {
  return (
    <ul className="ks-rail__list">
      {[...props.items].sort(sortItems).map((item, i) => (
        <li key={i}>
          <RailLink item={item} />
        </li>
      ))}
    </ul>
  );
}

export function Sidebar(props: { readonly items: ReadonlyArray<NavItemData> }): ReactElement {
  const ungrouped = props.items.filter((i) => i.section === undefined);
  // Group sectioned items, preserving first-seen section order.
  const sections = new Map<string, NavItemData[]>();
  for (const item of props.items) {
    if (item.section !== undefined) {
      const group = sections.get(item.section) ?? [];
      group.push(item);
      sections.set(item.section, group);
    }
  }
  return (
    <nav className="ks-rail" aria-label="Primary">
      <div className="ks-rail__brand">
        <span className="ks-rail__mark" aria-hidden>
          W
        </span>
        <span className="ks-rail__brandtext">Keystone</span>
      </div>
      <RailList items={ungrouped} />
      {[...sections.entries()].map(([section, group]) => (
        <div key={section} className="ks-rail__section">
          <div className="ks-rail__sectionlabel">{section}</div>
          <RailList items={group} />
        </div>
      ))}
      <div className="ks-rail__footer">
        <span className="ks-rail__version">v0.0.0</span>
      </div>
    </nav>
  );
}

/** The top bar: search slot + a right slot (persona/account land here later). */
export function TopBar(): ReactElement {
  return (
    <header className="ks-bar">
      <div className="ks-bar__search">Search…</div>
      <div className="ks-bar__right">{createElement(PersonaSwitcher)}</div>
    </header>
  );
}

/** The full chrome: rail · (bar · page). `nav` is the rendered Sidebar; `content` the routed page. */
export function ShellLayout(props: {
  readonly nav: ReactNode;
  readonly content: ReactNode;
}): ReactElement {
  return createElement(
    "div",
    { className: "ks-shell" },
    props.nav,
    createElement(
      "div",
      { className: "ks-shell__right" },
      createElement(TopBar),
      createElement("main", { className: "ks-shell__page" }, props.content),
    ),
  );
}
