import type { MessagingRow } from "@/lib/feed/types";
import { AudiencePill } from "./AudiencePill";
import { CountdownChip } from "./CountdownChip";
import { ThreadJustification } from "./ThreadJustification";

export function MessagingRowBody({ row }: { row: MessagingRow }) {
  const icon = row.bucket === "ard_prep" ? "📅" : "💬";
  return (
    <div className="flex items-start gap-3">
      <span className="shrink-0 text-base leading-6">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="font-medium text-zinc-900">{row.student.displayName}</span>
          <span className="text-zinc-500">·</span>
          <span className="text-zinc-700">{row.subject}</span>
          {row.meetingCountdownSchoolDays != null && (
            <CountdownChip schoolDaysOut={row.meetingCountdownSchoolDays} className="ml-1" />
          )}
          <AudiencePill tier={row.audience} className="ml-auto" />
        </div>
        <p className="mt-0.5 text-sm text-zinc-600">{row.preview}</p>
        <p className="mt-0.5 font-mono text-xs text-zinc-500">
          {row.lastActivityAbsolute}
          {row.unreadCount > 0 && (
            <>
              <span className="mx-1.5">·</span>
              <span className="text-zinc-900">{row.unreadCount} new</span>
            </>
          )}
          {row.translationPending && (
            <>
              <span className="mx-1.5">·</span>
              <span className="text-zinc-700">Spanish translation: pending</span>
            </>
          )}
        </p>
        <ThreadJustification text={row.justification} className="mt-1.5" />
      </div>
    </div>
  );
}
