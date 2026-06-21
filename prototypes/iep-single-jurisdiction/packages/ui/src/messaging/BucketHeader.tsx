import * as React from "react";
import { cn } from "../lib/cn";
import { bucketLabel, type FeedBucket } from "./buckets";

// BucketHeader — the section heading that introduces a group of feed
// rows.
//
// Lifted from prototypes/iep-messaging/src/components/feed/BucketHeader.tsx.
// The prototype's `⚑` glyph is replaced by a hairline rail on the left
// so the chrome matches the rest of the @iep/ui section vocabulary
// (SectionLabel + the row-rail pattern in RowFrame).

export interface BucketHeaderProps {
  bucket: FeedBucket | string;
  className?: string;
}

export function BucketHeader({ bucket, className }: BucketHeaderProps) {
  const cfg = bucketLabel(bucket);
  if (!cfg) return null;
  return (
    <div
      data-bucket-header={bucket}
      className={cn(
        "flex items-baseline gap-2 border-l-2 border-border-default pl-3",
        "text-micro font-semibold uppercase tracking-wider text-fg-default",
        className,
      )}
    >
      <span>{cfg.heading}</span>
      <span className="font-normal normal-case tracking-normal text-fg-muted">
        — {cfg.subhead}
      </span>
    </div>
  );
}
