import { ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { pipeline } from "@/lib/sample-data";

export default function PipelinePage() {
  const total = pipeline.reduce((s, p) => s + p.count, 0);
  return (
    <div>
      <PageHeader
        eyebrow="Dashboard · Pipeline"
        title="From referral to plan, end to end."
        description="One row per stage. Width is rhythm, not data — read the numerals, not the bars."
      />
      <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-8">
        <div
          className="rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <header className="grid grid-cols-5 gap-px" style={{ background: "var(--shell-hairline)" }}>
            {pipeline.map((stage, i) => {
              const next = pipeline[i + 1];
              return (
                <div
                  key={stage.id}
                  className="bg-white px-4 py-3"
                  style={{
                    borderTopLeftRadius: i === 0 ? 8 : 0,
                    borderTopRightRadius: i === pipeline.length - 1 ? 8 : 0,
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="text-[10px] font-medium uppercase tracking-[0.12em]"
                      style={{ color: "var(--shell-muted)" }}
                    >
                      Stage {i + 1}
                    </span>
                    {next ? (
                      <ArrowRight
                        size={11}
                        strokeWidth={1.75}
                        style={{ color: "var(--shell-muted)" }}
                      />
                    ) : null}
                  </div>
                  <div
                    className="mt-1 text-sm font-medium"
                    style={{ color: "var(--shell-ink)" }}
                  >
                    {stage.label}
                  </div>
                </div>
              );
            })}
          </header>
          <div className="grid grid-cols-5 gap-px" style={{ background: "var(--shell-hairline)" }}>
            {pipeline.map((stage) => (
              <div key={stage.id} className="min-h-[260px] bg-white px-4 py-5">
                <div className="flex items-baseline gap-2">
                  <span
                    className="font-mono font-semibold tracking-tight"
                    style={{ fontSize: 28, color: "var(--shell-ink)" }}
                  >
                    {stage.count}
                  </span>
                  <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
                    students
                  </span>
                </div>
                <p
                  className="mt-2 text-xs leading-relaxed"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {stage.description}
                </p>
                <div
                  className="mt-3 h-1 w-full rounded-full"
                  style={{ background: "#f4f4f7" }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${(stage.count / total) * 100}%`,
                      background: "var(--shell-accent)",
                    }}
                  />
                </div>
                <div
                  className="mt-2 text-right font-mono text-[10px]"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {((stage.count / total) * 100).toFixed(0)}% of all
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
