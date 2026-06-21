import { GalleryFrame, Specimen } from "@/components/gallery/gallery-frame";
import { MiniSparkline } from "@/components/charts/sparkline";
import { complianceTrend, evaluationsByMonth, planStatusBreakdown } from "@/lib/sample-data";

export default function ChartsGallery() {
  return (
    <GalleryFrame
      eyebrow="Gallery · Charts"
      title="Editorial charts."
      description="Big numbers; sparing axes; mono numerals; hairlines. The chart serves the headline, not the other way around."
    >
      <Specimen label="Sparkline · inline">
        <div className="flex items-center gap-4">
          <span className="font-mono text-2xl" style={{ color: "var(--shell-ink)" }}>+12%</span>
          <MiniSparkline data={[3, 5, 4, 7, 6, 9, 8]} width={140} height={36} />
          <span className="text-xs" style={{ color: "var(--shell-muted)" }}>evaluations · 7d</span>
        </div>
      </Specimen>
      <Specimen label="Line · trend">
        <Line data={complianceTrend.map((p) => p.value)} labels={complianceTrend.map((p) => p.month)} />
      </Specimen>
      <Specimen label="Bar · monthly">
        <Bars data={evaluationsByMonth.map((p) => p.value)} labels={evaluationsByMonth.map((p) => p.month)} />
      </Specimen>
      <Specimen label="Donut">
        <Donut data={planStatusBreakdown} />
      </Specimen>
      <Specimen label="Stacked progress · share-of">
        <div className="w-full max-w-md space-y-2">
          {planStatusBreakdown.map((p) => {
            const total = planStatusBreakdown.reduce((s, q) => s + q.value, 0);
            const pct = (p.value / total) * 100;
            return (
              <div key={p.label}>
                <div className="flex items-baseline justify-between text-xs">
                  <span style={{ color: "var(--shell-ink)" }}>{p.label}</span>
                  <span className="font-mono" style={{ color: "var(--shell-muted)" }}>{p.value} · {pct.toFixed(0)}%</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full" style={{ background: "#f4f4f7" }}>
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "var(--shell-accent)" }} />
                </div>
              </div>
            );
          })}
        </div>
      </Specimen>
    </GalleryFrame>
  );
}

function Line({ data, labels }: { data: number[]; labels: string[] }) {
  const w = 480;
  const h = 140;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const step = w / (data.length - 1);
  const points = data
    .map((v, i) => `${i * step},${h - ((v - min) / range) * (h - 16) - 8}`)
    .join(" ");
  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h + 20}`} preserveAspectRatio="none" className="max-w-2xl">
      <polyline fill="none" stroke="var(--shell-accent)" strokeWidth={1.5} points={points} />
      {data.map((v, i) => (
        <text
          key={i}
          x={i * step}
          y={h + 16}
          fontSize={9}
          fill="#6b7280"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
          textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"}
        >
          {labels[i]}
        </text>
      ))}
    </svg>
  );
}

function Bars({ data, labels }: { data: number[]; labels: string[] }) {
  const max = Math.max(...data);
  return (
    <div className="flex h-32 w-full max-w-2xl items-end gap-1.5">
      {data.map((v, i) => (
        <div key={i} className="flex flex-1 flex-col items-center gap-1">
          <div className="w-full rounded-t" style={{ height: `${(v / max) * 100}%`, background: "var(--shell-accent)", opacity: 0.85 }} />
          <span className="font-mono text-[10px]" style={{ color: "var(--shell-muted)" }}>{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}

function Donut({ data }: { data: { label: string; value: number }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = 36;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const palette = ["#5e6ad2", "#b67623", "#c4564a", "#3a8e60", "#6b7280"];
  return (
    <div className="flex items-center gap-6">
      <svg viewBox="0 0 100 100" width={96} height={96}>
        {data.map((d, i) => {
          const len = (d.value / total) * c;
          const stroke = palette[i % palette.length];
          const dasharray = `${len} ${c - len}`;
          const dashoffset = -offset;
          offset += len;
          return (
            <circle
              key={d.label}
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={stroke}
              strokeWidth={14}
              strokeDasharray={dasharray}
              strokeDashoffset={dashoffset}
              transform="rotate(-90 50 50)"
            />
          );
        })}
      </svg>
      <ul className="space-y-1.5 text-xs">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: palette[i % palette.length] }} />
            <span style={{ color: "var(--shell-ink)" }}>{d.label}</span>
            <span className="ml-auto font-mono" style={{ color: "var(--shell-muted)" }}>{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
