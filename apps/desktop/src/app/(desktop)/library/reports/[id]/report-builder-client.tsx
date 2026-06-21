"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowLeft,
  GripVertical,
  Plus,
  Printer,
  Save,
  Trash2,
} from "lucide-react";
import { saveReportTemplateAction } from "@/lib/actions";
import type { Goal, Student } from "@/lib/db/queries";
import { CELL_CATALOG, CellConfigure, CellPreview } from "./cells-ui";
import type { ReportCell, ReportTemplate } from "@/lib/reports/types";

export function ReportBuilderClient({
  template: initial,
  students,
  goals,
}: {
  template: ReportTemplate;
  students: Student[];
  goals: Goal[];
}) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [cells, setCells] = useState<ReportCell[]>(initial.sections);
  const [selectedId, setSelectedId] = useState<string | null>(
    initial.sections[0]?.id ?? null,
  );
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const selected = useMemo(
    () => cells.find((c) => c.id === selectedId) ?? null,
    [cells, selectedId],
  );

  const addCell = (kind: ReportCell["kind"]) => {
    const proto = CELL_CATALOG.find((c) => c.kind === kind);
    if (!proto) return;
    const next: ReportCell = { ...proto.makeDefault(), id: crypto.randomUUID() };
    setCells((cs) => [...cs, next]);
    setSelectedId(next.id);
  };

  const removeCell = (id: string) => {
    setCells((cs) => cs.filter((c) => c.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const updateCell = (id: string, patch: Partial<ReportCell>) => {
    setCells(
      (cs) =>
        cs.map((c) =>
          c.id === id ? ({ ...c, ...patch } as ReportCell) : c,
        ) as ReportCell[],
    );
  };

  const onDragEnd = (ev: DragEndEvent) => {
    const { active, over } = ev;
    if (!over || active.id === over.id) return;
    setCells((cs) => {
      const from = cs.findIndex((c) => c.id === active.id);
      const to = cs.findIndex((c) => c.id === over.id);
      return from === -1 || to === -1 ? cs : arrayMove(cs, from, to);
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      await saveReportTemplateAction({
        ...initial,
        name,
        sections: cells,
      });
      setSavedAt(Date.now());
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <header
        className="flex shrink-0 items-center gap-3 border-b px-5 py-3 md:px-8"
        style={{ borderColor: "var(--color-hairline)", background: "#ffffff" }}
      >
        <Link
          href="/library"
          className="inline-flex items-center gap-1 text-xs"
          style={{ color: "var(--color-muted)" }}
        >
          <ArrowLeft size={12} /> Library
        </Link>
        <div
          className="ml-2 h-5 w-px"
          style={{ background: "var(--color-hairline)" }}
        />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Untitled report"
          className="min-w-0 flex-1 bg-transparent text-base font-medium outline-none"
          style={{ color: "var(--color-ink)" }}
        />
        <span className="text-xs" style={{ color: "var(--color-muted)" }}>
          {savedAt
            ? `Saved ${new Date(savedAt).toLocaleTimeString()}`
            : "Unsaved changes"}
        </span>
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
          style={{
            borderColor: "var(--color-hairline)",
            color: "var(--color-ink)",
            opacity: saving ? 0.6 : 1,
          }}
        >
          <Save size={13} strokeWidth={1.75} />
          {saving ? "Saving…" : "Save"}
        </button>
        <Link
          href={`/print/reports/${initial.id}`}
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
          style={{ background: "var(--color-data)" }}
        >
          <Printer size={13} strokeWidth={2} />
          Preview
        </Link>
      </header>

      <div className="flex flex-1 min-h-0 flex-col md:flex-row">
        <Palette onAdd={addCell} />
        <Canvas
          cells={cells}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onRemove={removeCell}
          onDragEnd={onDragEnd}
          sensors={sensors}
        />
        <Configure
          selected={selected}
          students={students}
          goals={goals}
          onChange={(patch) => selected && updateCell(selected.id, patch)}
        />
      </div>
    </div>
  );
}

function Palette({ onAdd }: { onAdd: (kind: ReportCell["kind"]) => void }) {
  return (
    <aside
      className="flex md:h-full min-h-0 flex-col border-b md:w-60 md:border-b-0 md:border-r"
      style={{ borderColor: "var(--color-hairline)", background: "#ffffff" }}
    >
      <div className="shrink-0 px-4 py-3">
        <h2
          className="text-[10px] font-medium uppercase tracking-[0.12em]"
          style={{ color: "var(--color-muted)" }}
        >
          Cells
        </h2>
      </div>
      <ul className="flex min-h-0 flex-row gap-2 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:overflow-x-visible md:overflow-y-auto md:pb-3">
        {CELL_CATALOG.map((c) => (
          <li key={c.kind} className="shrink-0">
            <button
              type="button"
              onClick={() => onAdd(c.kind)}
              className="group flex w-full items-start gap-2 rounded-md border bg-white px-3 py-2 text-left text-sm hover:bg-[#f8f8fb]"
              style={{
                borderColor: "var(--color-hairline)",
                color: "var(--color-ink)",
              }}
            >
              <Plus
                size={13}
                strokeWidth={2}
                style={{ color: "var(--color-data)", marginTop: 2 }}
              />
              <span className="min-w-0">
                <span className="block font-medium">{c.label}</span>
                <span
                  className="block text-xs"
                  style={{ color: "var(--color-muted)" }}
                >
                  {c.description}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}

function Canvas({
  cells,
  selectedId,
  onSelect,
  onRemove,
  onDragEnd,
  sensors,
}: {
  cells: ReportCell[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onDragEnd: (ev: DragEndEvent) => void;
  sensors: ReturnType<typeof useSensors>;
}) {
  return (
    <div
      className="flex-1 min-h-0 overflow-y-auto px-5 py-6 md:px-8"
      style={{ background: "var(--color-canvas)" }}
    >
      {cells.length === 0 ? (
        <div
          className="mx-auto max-w-2xl rounded-lg border bg-white px-6 py-16 text-center text-sm"
          style={{
            borderColor: "var(--color-hairline)",
            color: "var(--color-muted)",
          }}
        >
          Drop a cell from the left to begin. Cells stack top-to-bottom in
          the order shown here.
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
        >
          <SortableContext
            items={cells.map((c) => c.id)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="mx-auto flex max-w-2xl flex-col gap-3">
              {cells.map((c) => (
                <CanvasCell
                  key={c.id}
                  cell={c}
                  selected={selectedId === c.id}
                  onSelect={() => onSelect(c.id)}
                  onRemove={() => onRemove(c.id)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}

function CanvasCell({
  cell,
  selected,
  onSelect,
  onRemove,
}: {
  cell: ReportCell;
  selected: boolean;
  onSelect: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: cell.id });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };
  const meta = CELL_CATALOG.find((c) => c.kind === cell.kind);
  return (
    <li ref={setNodeRef} style={style}>
      <div
        onClick={onSelect}
        className="cursor-pointer rounded-lg border bg-white p-3"
        style={{
          borderColor: selected
            ? "var(--color-data)"
            : "var(--color-hairline)",
          boxShadow: selected ? "0 0 0 2px var(--color-data-bg)" : "none",
        }}
      >
        <div className="flex items-center gap-2 pb-2">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label="Drag to reorder"
            className="cursor-grab rounded p-1"
            style={{ color: "var(--color-muted)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <GripVertical size={13} strokeWidth={1.75} />
          </button>
          <span
            className="text-[10px] font-medium uppercase tracking-[0.12em]"
            style={{ color: "var(--color-muted)" }}
          >
            {meta?.label ?? cell.kind}
          </span>
          <span className="flex-1" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            aria-label="Remove cell"
            className="rounded p-1"
            style={{ color: "var(--color-muted)" }}
          >
            <Trash2 size={13} strokeWidth={1.75} />
          </button>
        </div>
        <CellPreview cell={cell} />
      </div>
    </li>
  );
}

function Configure({
  selected,
  students,
  goals,
  onChange,
}: {
  selected: ReportCell | null;
  students: Student[];
  goals: Goal[];
  onChange: (patch: Partial<ReportCell>) => void;
}) {
  return (
    <aside
      className="flex md:h-full min-h-0 flex-col border-t md:w-80 md:border-t-0 md:border-l"
      style={{ borderColor: "var(--color-hairline)", background: "#ffffff" }}
    >
      <div className="shrink-0 px-4 py-3">
        <h2
          className="text-[10px] font-medium uppercase tracking-[0.12em]"
          style={{ color: "var(--color-muted)" }}
        >
          Configure
        </h2>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-6">
        {!selected ? (
          <p className="text-sm" style={{ color: "var(--color-muted)" }}>
            Select a cell on the canvas to configure its data binding.
          </p>
        ) : (
          <CellConfigure
            cell={selected}
            students={students}
            goals={goals}
            onChange={onChange}
          />
        )}
      </div>
    </aside>
  );
}
