"use client";

import type { ReactNode } from "react";

export function FolderIcon(props: {
  size?: number;
  strokeWidth?: number;
}): ReactNode {
  const size = props.size ?? 16;
  const strokeWidth = props.strokeWidth ?? 2;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 19a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 4H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2Z" />
    </svg>
  );
}
