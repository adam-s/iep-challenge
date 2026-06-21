import Link from "next/link";
import { Copy, FileText, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { ConfirmButton } from "@/components/ui/confirm-button";
import {
  BarsArt,
  BrowseTile,
  CurveArt,
  DotsArt,
  FlowArt,
  GridArt,
  StairsArt,
} from "@/components/ui/browse-tile";
import {
  createReportTemplateAction,
  createTemplateAction,
  deleteReportTemplateAction,
  deleteTemplateAction,
  duplicateReportTemplateAction,
  duplicateTemplateAction,
} from "@/lib/actions";
import {
  listReportTemplates,
  listTemplates,
  type AssessmentTemplate,
} from "@/lib/db/queries";

export const dynamic = "force-dynamic";

/* Browse tile vocabulary — one per TEA form kind. */
const KIND_TILES = [
  {
    kind: "frequency",
    label: "Frequency",
    art: <BarsArt />,
    background: "var(--color-data)",
  },
  {
    kind: "duration",
    label: "Duration",
    art: <CurveArt />,
    background: "color-mix(in srgb, var(--color-data) 70%, var(--color-anchor))",
  },
  {
    kind: "interval",
    label: "Interval",
    art: <GridArt />,
    background: "var(--color-anchor)",
  },
  {
    kind: "trial-by-trial",
    label: "Trial-by-trial",
    art: <DotsArt />,
    background: "color-mix(in srgb, var(--color-data) 85%, var(--color-anchor))",
  },
  {
    kind: "task-analysis",
    label: "Task analysis",
    art: <StairsArt />,
    background: "color-mix(in srgb, var(--color-anchor) 80%, white)",
  },
  {
    kind: "abc",
    label: "A-B-C",
    art: <FlowArt />,
    background: "var(--color-user)",
  },
] as const;

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string }>;
}) {
  const { kind: kindFilter } = await searchParams;
  const templates = listTemplates();
  const reportTemplates = listReportTemplates();

  // Determine which "kind" each template represents (kind of its first item).
  const templateKind = (t: AssessmentTemplate): string =>
    t.items[0]?.kind ?? "—";

  const isExample = (t: AssessmentTemplate) => t.name.startsWith("Example · ");
  const exampleTemplates = templates.filter(isExample);
  const userTemplates = templates.filter((t) => !isExample(t));

  const filtered = kindFilter
    ? userTemplates.filter((t) => templateKind(t) === kindFilter)
    : userTemplates;

  return (
    <div>
      <PageHeader
        title="Templates"
        description="Pick a form to browse, or start a new template. Each tile maps to one of the six Texas SPED Support data-collection templates."
        actions={
          <form action={createTemplateAction}>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
              style={{ background: "var(--color-data)" }}
            >
              <Plus size={13} strokeWidth={2} />
              New template
            </button>
          </form>
        }
      />

      <div className="mx-auto max-w-6xl px-5 py-5 md:px-8 md:py-6 space-y-8">
        <ul
          className="grid grid-cols-2 md:grid-cols-3 gap-3 list-none p-0 m-0"
        >
          {KIND_TILES.map((t) => (
            <li key={t.kind}>
              <BrowseTile
                label={t.label}
                art={t.art}
                href={kindFilter === t.kind ? "/library" : `/library?kind=${t.kind}`}
                background={t.background}
                selected={kindFilter === t.kind}
              />
            </li>
          ))}
        </ul>

        {exampleTemplates.length > 0 && !kindFilter ? (
          <section>
            <header
              style={{
                display: "flex",
                alignItems: "baseline",
                justifyContent: "space-between",
                paddingBottom: 8,
              }}
            >
              <h2
                className="label-eyebrow"
                style={{ margin: 0, fontSize: 12, color: "var(--color-muted)" }}
              >
                Examples · clone to start
              </h2>
              <span
                className="label-eyebrow"
                style={{ color: "var(--color-subtle)" }}
              >
                {exampleTemplates.length}
              </span>
            </header>
            <ul
              style={{
                listStyle: "none",
                padding: 0,
                margin: 0,
                background: "var(--color-surface)",
                border: "1px solid var(--color-hairline)",
                borderRadius: 8,
                overflow: "hidden",
              }}
            >
              {exampleTemplates.map((t, i) => {
                const stripped = t.name.replace(/^Example · /, "");
                return (
                  <li
                    key={t.id}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "auto 1fr 100px 100px auto",
                      alignItems: "center",
                      gap: 12,
                      padding: "10px 16px",
                      borderTop:
                        i === 0 ? undefined : "1px solid var(--color-hairline)",
                    }}
                  >
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 600,
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                        padding: "3px 8px",
                        borderRadius: 999,
                        background: "var(--color-user)",
                        color: "#ffffff",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Example
                    </span>
                    <span
                      style={{
                        fontWeight: 500,
                        color: "var(--color-ink)",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                      title={stripped}
                    >
                      {stripped}
                    </span>
                    <span
                      className="tabular-nums"
                      style={{ fontSize: 12, color: "var(--color-muted)" }}
                    >
                      {t.items.length} widget{t.items.length === 1 ? "" : "s"}
                    </span>
                    <span
                      style={{
                        fontFamily:
                          "var(--font-mono, ui-monospace, Menlo, monospace)",
                        fontSize: 11,
                        color: "var(--color-muted)",
                        padding: "2px 8px",
                        borderRadius: 4,
                        border: "1px solid var(--color-hairline)",
                        background: "var(--color-canvas)",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        justifySelf: "start",
                      }}
                    >
                      {templateKind(t)}
                    </span>
                    <span style={{ display: "flex", gap: 6 }}>
                      <Link
                        href={`/builder/${t.id}`}
                        style={btnGhost}
                        title="View / edit"
                      >
                        <Pencil size={11} strokeWidth={1.75} />
                        View
                      </Link>
                      <form action={duplicateTemplateAction.bind(null, t.id)}>
                        <button
                          type="submit"
                          style={{
                            ...btnGhost,
                            background: "var(--color-data)",
                            color: "#fff",
                            border: "1px solid var(--color-data)",
                          }}
                          title="Clone to your templates"
                        >
                          <Copy size={11} strokeWidth={1.75} />
                          Clone
                        </button>
                      </form>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {!kindFilter ? (
          <section>
            <header
              style={{
                display: "flex",
                alignItems: "baseline",
                justifyContent: "space-between",
                paddingBottom: 8,
              }}
            >
              <h2
                className="label-eyebrow"
                style={{ margin: 0, fontSize: 12, color: "var(--color-muted)" }}
              >
                Reports
              </h2>
              <form action={createReportTemplateAction}>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-md border bg-white px-2.5 py-1 text-xs"
                  style={{
                    borderColor: "var(--color-hairline)",
                    color: "var(--color-ink)",
                  }}
                >
                  <Plus size={11} strokeWidth={2} />
                  New report
                </button>
              </form>
            </header>
            <ul
              style={{
                listStyle: "none",
                padding: 0,
                margin: 0,
                background: "var(--color-surface)",
                border: "1px solid var(--color-hairline)",
                borderRadius: 8,
                overflow: "hidden",
              }}
            >
              {reportTemplates.length === 0 ? (
                <li
                  style={{
                    padding: "20px 16px",
                    color: "var(--color-muted)",
                    fontSize: 13,
                    textAlign: "center",
                  }}
                >
                  No report templates yet. Re-run synth to seed defaults.
                </li>
              ) : null}
              {reportTemplates.map((r, i) => (
                <li
                  key={r.id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "auto 1fr 100px auto",
                    alignItems: "center",
                    gap: 12,
                    padding: "10px 16px",
                    borderTop:
                      i === 0 ? undefined : "1px solid var(--color-hairline)",
                  }}
                >
                  <FileText
                    size={13}
                    strokeWidth={1.75}
                    style={{ color: "var(--color-muted)" }}
                  />
                  <span
                    style={{
                      fontWeight: 500,
                      color: "var(--color-ink)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={r.name}
                  >
                    {r.name}
                  </span>
                  <span
                    className="tabular-nums"
                    style={{ fontSize: 12, color: "var(--color-muted)" }}
                  >
                    {r.sections.length} cell{r.sections.length === 1 ? "" : "s"}
                  </span>
                  <span style={{ display: "flex", gap: 6 }}>
                    <Link
                      href={`/library/reports/${r.id}`}
                      style={btnGhost}
                      title="Edit"
                    >
                      <Pencil size={11} strokeWidth={1.75} />
                      Edit
                    </Link>
                    <Link
                      href={`/print/reports/${r.id}`}
                      target="_blank"
                      style={btnGhost}
                      title="Preview print layout"
                    >
                      <Printer size={11} strokeWidth={1.75} />
                      Preview
                    </Link>
                    <form
                      action={duplicateReportTemplateAction.bind(null, r.id)}
                    >
                      <button type="submit" style={btnGhost} title="Duplicate">
                        <Copy size={11} strokeWidth={1.75} />
                      </button>
                    </form>
                    <ConfirmButton
                      action={deleteReportTemplateAction.bind(null, r.id)}
                      style={{ ...btnGhost, color: "var(--color-warn)" }}
                      title="Delete"
                      confirmLabel="Delete?"
                    >
                      <Trash2 size={11} strokeWidth={1.75} />
                    </ConfirmButton>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section>
          <header
            style={{
              display: "flex",
              alignItems: "baseline",
              justifyContent: "space-between",
              paddingBottom: 8,
            }}
          >
            <h2 className="label-eyebrow" style={{ margin: 0, fontSize: 12 }}>
              {kindFilter
                ? `${KIND_TILES.find((t) => t.kind === kindFilter)?.label ?? kindFilter} templates`
                : "All templates"}
            </h2>
            <span
              className="label-eyebrow"
              style={{ color: "var(--color-subtle)" }}
            >
              {filtered.length}
            </span>
          </header>

          {filtered.length === 0 ? (
            <div
              style={{
                background: "var(--color-surface)",
                border: "1px dashed var(--color-hairline)",
                borderRadius: 8,
                padding: "32px 16px",
                textAlign: "center",
                color: "var(--color-muted)",
                fontSize: 14,
              }}
            >
              No templates yet. Start with “New template”.
            </div>
          ) : (
            <ul
              style={{
                listStyle: "none",
                padding: 0,
                margin: 0,
                background: "var(--color-surface)",
                border: "1px solid var(--color-hairline)",
                borderRadius: 8,
                overflow: "hidden",
              }}
            >
              {filtered.map((t, i) => (
                <li
                  key={t.id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 90px 200px auto",
                    alignItems: "center",
                    gap: 12,
                    padding: "10px 16px",
                    borderTop:
                      i === 0 ? undefined : "1px solid var(--color-hairline)",
                  }}
                >
                  <span
                    style={{
                      fontWeight: 500,
                      color: "var(--color-ink)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {t.name}
                  </span>
                  <span
                    className="tabular-nums"
                    style={{ fontSize: 12, color: "var(--color-muted)" }}
                  >
                    {t.items.length} widget{t.items.length === 1 ? "" : "s"}
                  </span>
                  <span
                    className="tabular-nums"
                    style={{ fontSize: 12, color: "var(--color-muted)" }}
                  >
                    {new Date(t.updatedAt).toLocaleString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "2-digit",
                    })}
                  </span>
                  <span style={{ display: "flex", gap: 6 }}>
                    <Link
                      href={`/builder/${t.id}`}
                      style={btnGhost}
                      title="Edit"
                    >
                      <Pencil size={11} strokeWidth={1.75} />
                      Edit
                    </Link>
                    <form action={duplicateTemplateAction.bind(null, t.id)}>
                      <button type="submit" style={btnGhost} title="Duplicate">
                        <Copy size={11} strokeWidth={1.75} />
                        Copy
                      </button>
                    </form>
                    <ConfirmButton
                      action={deleteTemplateAction.bind(null, t.id)}
                      style={{ ...btnGhost, color: "var(--color-warn)" }}
                      title="Delete"
                      confirmLabel="Delete?"
                    >
                      <Trash2 size={11} strokeWidth={1.75} />
                    </ConfirmButton>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

const btnGhost: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
  padding: "5px 10px",
  fontSize: 12,
  background: "var(--color-surface)",
  border: "1px solid var(--color-hairline)",
  borderRadius: 6,
  color: "var(--color-ink)",
  cursor: "pointer",
  textDecoration: "none",
};
