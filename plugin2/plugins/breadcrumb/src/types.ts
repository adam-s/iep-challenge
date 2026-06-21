import type { ReactNode } from "react";

export interface BreadcrumbSegment {
  readonly label: string;
  readonly href?: string;
}

export interface BreadcrumbApi {
  render(segments: readonly BreadcrumbSegment[]): ReactNode;
}
