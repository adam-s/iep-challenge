import type { EventRow } from "@/lib/feed/types";
import { AudiencePill } from "./AudiencePill";
import { ThreadJustification } from "./ThreadJustification";

export function EventRowBody({ row }: { row: EventRow }) {
  const isPwn = row.tag === "PWN";
  const isSign = row.tag === "SIGN";
  const isBrief = row.tag === "BRIEF";
  return (
    <div className="flex items-start gap-3">
      <span
        className={[
          "inline-flex shrink-0 items-center justify-center rounded px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider",
          isPwn && "bg-blue-100 text-blue-900",
          isSign && "bg-amber-100 text-amber-900",
          isBrief && "bg-zinc-100 text-zinc-800",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {row.tag}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="font-medium text-zinc-900">{row.student.displayName}</span>
          <span className="text-zinc-500">·</span>
          <span className="text-zinc-700">{row.verbLabel}</span>
          <AudiencePill tier={row.audience} className="ml-auto" />
        </div>
        <p className="mt-0.5 text-sm text-zinc-600">{row.detail}</p>
        {(row.deadlineAbsolute || row.daysOutstanding != null) && (
          <p className="mt-0.5 font-mono text-xs text-zinc-500">
            {row.deadlineAbsolute && (
              <>
                {isSign ? "Sign-by " : "Send-by "}
                <span className="text-zinc-800">{row.deadlineAbsolute}</span>
                {row.deadlineRubric && (
                  <span className="text-zinc-400"> ({row.deadlineRubric})</span>
                )}
              </>
            )}
            {row.daysOutstanding != null && (
              <span className="text-zinc-500">
                {row.daysOutstanding} days outstanding
              </span>
            )}
          </p>
        )}
        {row.translationPending && (
          <p className="mt-0.5 text-xs text-zinc-500">
            <span className="text-zinc-700">Translation: pending</span>
          </p>
        )}
        <ThreadJustification text={row.justification} className="mt-1.5" />
      </div>
    </div>
  );
}
