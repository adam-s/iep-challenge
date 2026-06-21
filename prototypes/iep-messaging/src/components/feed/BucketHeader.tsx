import type { EventBucket, MessagingBucket } from "@/lib/feed/types";
import { BUCKET_LABELS } from "@/lib/feed/buckets";

export function BucketHeader({
  bucket,
}: {
  bucket: EventBucket | MessagingBucket | string;
}) {
  const cfg = BUCKET_LABELS[bucket as EventBucket | MessagingBucket];
  if (!cfg) return null;
  return (
    <div className="flex items-baseline gap-2 border-l-2 border-zinc-400 pl-3 text-xs font-semibold uppercase tracking-wider text-zinc-700">
      <span>⚑</span>
      <span>{cfg.heading}</span>
      <span className="font-normal normal-case tracking-normal text-zinc-500">
        — {cfg.subhead}
      </span>
    </div>
  );
}
