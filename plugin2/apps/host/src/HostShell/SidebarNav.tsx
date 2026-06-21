"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import type { NavItemData } from "@plugin/ui";
import styles from "./SidebarNav.module.css";

interface SidebarNavProps {
  readonly items: readonly NavItemData[];
  readonly currentPath: string;
}

function isItemActive(href: string, currentPath: string): boolean {
  if (href === currentPath) return true;
  if (href === "/" && currentPath.startsWith("/matters/")) return true;
  if (href !== "/" && currentPath.startsWith(href + "/")) return true;
  return false;
}

export function SidebarNav(props: SidebarNavProps): ReactNode {
  const sorted = [...props.items].sort(
    (a, b) => (a.order ?? 100) - (b.order ?? 100),
  );
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      { }
      <button
        type="button"
        aria-label="Open navigation"
        aria-expanded={drawerOpen}
        onClick={() => setDrawerOpen(true)}
        data-component="sidebar-nav-trigger"
        data-mobile-nav-trigger
        className={styles.trigger}
      >
        <span aria-hidden className={styles.triggerStack}>
          <span className={styles.triggerBar} />
          <span className={styles.triggerBar} />
          <span className={styles.triggerBar} />
        </span>
      </button>

      { }
      {drawerOpen && (
        <div
          aria-hidden
          onClick={() => setDrawerOpen(false)}
          data-mobile-nav-backdrop
          className={styles.backdrop}
        />
      )}

      <nav
        aria-label="Global navigation"
        data-component="sidebar-nav"
        data-sidebar-nav
        data-drawer-open={drawerOpen ? "true" : "false"}
        className={styles.nav}
      >
        <BrandBlock />

        <ul className={styles.list}>
          {sorted.map((item) => {
            if (item.href === undefined) return null;
            const isActive = isItemActive(item.href, props.currentPath);
            return (
              <li
                key={`${item.label}-${item.href}`}
                className={styles.listItem}
              >
                <NavItemLink
                  href={item.href}
                  label={item.label}
                  isActive={isActive}
                  Icon={item.icon}
                  onNavigate={() => setDrawerOpen(false)}
                />
              </li>
            );
          })}
        </ul>

        <div className={styles.footer}>
          <span className={styles.versionLabel}>v0.0.0</span>
        </div>
      </nav>
    </>
  );
}

function BrandBlock(): ReactNode {
  return (
    <div data-component="brand-block" className={styles.brandBlock}>
      <span aria-hidden className={styles.brandMark}>
        P
      </span>
      <span className={styles.brandText}>plugin2</span>
    </div>
  );
}

interface NavItemLinkProps {
  readonly href: string;
  readonly label: string;
  readonly isActive: boolean;
  readonly Icon?: NavItemData["icon"];
  readonly onNavigate: () => void;
}

function NavItemLink(props: NavItemLinkProps): ReactNode {
  const { href, label, isActive, Icon, onNavigate } = props;
  return (
    <a
      href={href}
      aria-current={isActive ? "page" : undefined}
      onClick={onNavigate}
      data-component="nav-link"
      data-component-active={isActive ? "true" : "false"}
      className={`${styles.navLink} ${isActive ? styles["navLink--active"] : ""}`}
    >
      {Icon !== undefined ? (
        <span aria-hidden className={styles.navLinkIcon}>
          <Icon size={16} strokeWidth={2} />
        </span>
      ) : (
        <span aria-hidden className={styles.navLinkIcon} />
      )}
      <span className={styles.navLinkLabel}>{label}</span>
    </a>
  );
}
