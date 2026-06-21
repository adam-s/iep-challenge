"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowLeft,
  GripVertical,
  Play,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import {
  PALETTE,
  getWidget,
  type TemplateItem,
} from "@iep/widgets/registry";
import { saveTemplateAction } from "@/lib/actions";

type Props = {
  template: { id: string; name: string; items: TemplateItem[] };
};

export function BuilderClient({ template }: Props) {
  const router = useRouter();
  const [name, setName] = useState(template.name);
  const [items, setItems] = useState<TemplateItem[]>(template.items);
  const [selectedId, setSelectedId] = useState<string | null>(
    template.items[0]?.instanceId ?? null,
  );
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Edit revision vs last-persisted revision. dirty = work that would
  // be lost on close; drives autosave, the status label, and the
  // beforeunload guard.
  const [rev, setRev] = useState(0);
  const [savedRev, setSavedRev] = useState(0);
  const firstRender = useRef(true);
  const inFlight = useRef(false);
  const dirty = rev !== savedRev;

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setRev((r) => r + 1);
  }, [name, items]);

  // Debounced autosave: persist ~1s after the last edit. `saving` in
  // the deps reschedules edits that arrived while a save was in
  // flight. Manual Save and Run reuse the same save().
  useEffect(() => {
    if (!dirty || saving) return;
    const t = setTimeout(() => {
      void save();
    }, 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rev, savedRev, saving]);

  // Closing the window with unsaved or in-flight work prompts first.
  useEffect(() => {
    if (!dirty && !saving) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saving]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  function addWidget(kind: string) {
    const w = getWidget(kind);
    if (!w) return;
    const item: TemplateItem = {
      instanceId: crypto.randomUUID(),
      kind,
      config: structuredClone(w.defaultConfig),
    };
    setItems((prev) => [...prev, item]);
    setSelectedId(item.instanceId);
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((i) => i.instanceId !== id));
    setSelectedId((curr) => (curr === id ? null : curr));
  }

  function updateConfig(id: string, config: unknown) {
    setItems((prev) =>
      prev.map((i) => (i.instanceId === id ? { ...i, config } : i)),
    );
  }

  function onDragEnd(ev: DragEndEvent) {
    const { active, over } = ev;
    if (!over || active.id === over.id) return;
    setItems((prev) => {
      const from = prev.findIndex((i) => i.instanceId === active.id);
      const to = prev.findIndex((i) => i.instanceId === over.id);
      if (from < 0 || to < 0) return prev;
      return arrayMove(prev, from, to);
    });
  }

  async function save(): Promise<boolean> {
    if (inFlight.current) return false;
    inFlight.current = true;
    const at = rev;
    setSaving(true);
    setSaveError(null);
    try {
      await saveTemplateAction(template.id, { name, items });
      setSavedRev(at);
      setSavedAt(Date.now());
      return true;
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  const selected =
    items.find((i) => i.instanceId === selectedId) ?? null;
  const selectedWidget = selected ? getWidget(selected.kind) : null;

  return (
    <div className="flex h-full flex-col">
      <header
        className="flex shrink-0 items-center gap-3 border-b px-5 py-3 md:px-8"
        style={{ borderColor: "var(--shell-hairline)", background: "#ffffff" }}
      >
        <Link
          href="/library"
          className="inline-flex items-center gap-1 text-xs"
          style={{ color: "var(--shell-muted)" }}
        >
          <ArrowLeft size={12} /> Templates
        </Link>
        <div className="ml-2 h-5 w-px" style={{ background: "var(--shell-hairline)" }} />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Untitled template"
          className="min-w-0 flex-1 bg-transparent text-base font-medium outline-none"
          style={{ color: "var(--shell-ink)" }}
        />
        {saveError ? (
          <span className="inline-flex items-center gap-2 text-xs" style={{ color: "#8a342a" }}>
            Save failed
            <button
              type="button"
              onClick={() => void save()}
              className="rounded border px-1.5 py-0.5"
              style={{ borderColor: "rgba(196,86,74,0.4)", color: "#8a342a" }}
            >
              Retry
            </button>
          </span>
        ) : (
          <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
            {saving
              ? "Saving…"
              : dirty
                ? "Unsaved changes"
                : savedAt
                  ? `Saved ${new Date(savedAt).toLocaleTimeString()}`
                  : "All changes saved"}
          </span>
        )}
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-ink)",
            opacity: saving ? 0.6 : 1,
          }}
        >
          <Save size={13} strokeWidth={1.75} />
          {saving ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          onClick={async () => {
            if (await save()) router.push(`/run/${template.id}`);
          }}
          className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          <Play size={13} strokeWidth={2} />
          Run
        </button>
      </header>

      <div className="flex flex-1 min-h-0 flex-col md:flex-row">
        <Palette onAdd={addWidget} />
        <Canvas
          items={items}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onRemove={removeItem}
          onDragEnd={onDragEnd}
          sensors={sensors}
        />
        <Configure
          selected={selected}
          widget={selectedWidget}
          onChange={(c) => selected && updateConfig(selected.instanceId, c)}
        />
      </div>
    </div>
  );
}

function Palette({ onAdd }: { onAdd: (kind: string) => void }) {
  return (
    <aside
      className="flex md:h-full min-h-0 flex-col border-b md:w-60 md:border-b-0 md:border-r"
      style={{ borderColor: "var(--shell-hairline)", background: "#ffffff" }}
    >
      <div className="shrink-0 px-4 py-3">
        <h2
          className="text-[10px] font-medium uppercase tracking-[0.12em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Widgets
        </h2>
      </div>
      <ul className="flex min-h-0 flex-row gap-2 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:overflow-x-visible md:overflow-y-auto md:pb-3">
        {PALETTE.map((w) => (
          <li key={w.kind} className="shrink-0">
            <button
              type="button"
              onClick={() => onAdd(w.kind)}
              className="group flex w-full items-start gap-2 rounded-md border bg-white px-3 py-2 text-left text-sm hover:bg-[#f8f8fb]"
              style={{
                borderColor: "var(--shell-hairline)",
                color: "var(--shell-ink)",
              }}
            >
              <Plus
                size={13}
                strokeWidth={2}
                style={{ color: "var(--shell-accent)", marginTop: 2 }}
              />
              <span className="min-w-0">
                <span className="block font-medium">{w.label}</span>
                <span
                  className="block text-xs"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {w.description}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}

type CanvasProps = {
  items: TemplateItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onDragEnd: (ev: DragEndEvent) => void;
  sensors: ReturnType<typeof useSensors>;
};

function Canvas({
  items,
  selectedId,
  onSelect,
  onRemove,
  onDragEnd,
  sensors,
}: CanvasProps) {
  return (
    <div
      className="flex-1 min-h-0 overflow-y-auto px-5 py-6 md:px-8"
      style={{ background: "var(--shell-canvas)" }}
    >
      {items.length === 0 ? (
        <div
          className="rounded-lg border bg-white px-6 py-16 text-center text-sm"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-muted)",
          }}
        >
          Pick a widget from the left to start your template.
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
        >
          <SortableContext
            items={items.map((i) => i.instanceId)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="mx-auto flex max-w-2xl flex-col gap-3">
              {items.map((item) => (
                <CanvasItem
                  key={item.instanceId}
                  item={item}
                  selected={selectedId === item.instanceId}
                  onSelect={() => onSelect(item.instanceId)}
                  onRemove={() => onRemove(item.instanceId)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}

function CanvasItem({
  item,
  selected,
  onSelect,
  onRemove,
}: {
  item: TemplateItem;
  selected: boolean;
  onSelect: () => void;
  onRemove: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.instanceId });
  const w = getWidget(item.kind);
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };
  return (
    <li ref={setNodeRef} style={style}>
      <div
        onClick={onSelect}
        className="cursor-pointer rounded-lg border bg-white p-3"
        style={{
          borderColor: selected
            ? "var(--shell-accent)"
            : "var(--shell-hairline)",
          boxShadow: selected ? "0 0 0 2px rgba(94,106,210,0.18)" : undefined,
        }}
      >
        <div className="flex items-center gap-2 pb-2">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label="Drag to reorder"
            className="cursor-grab rounded p-1"
            style={{ color: "var(--shell-muted)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <GripVertical size={14} strokeWidth={1.75} />
          </button>
          <span
            className="text-[10px] font-medium uppercase tracking-[0.12em]"
            style={{ color: "var(--shell-muted)" }}
          >
            {w?.label ?? item.kind}
          </span>
          <span className="ml-auto">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemove();
              }}
              aria-label="Remove widget"
              className="rounded p-1"
              style={{ color: "var(--shell-muted)" }}
            >
              <Trash2 size={13} strokeWidth={1.75} />
            </button>
          </span>
        </div>
        {w ? (
          <div className="pointer-events-none">
            <w.Run
              config={item.config}
              value={undefined}
              onChange={() => {}}
            />
          </div>
        ) : (
          <p style={{ color: "var(--shell-muted)" }} className="text-sm">
            Unknown widget kind: {item.kind}
          </p>
        )}
      </div>
    </li>
  );
}

function Configure({
  selected,
  widget,
  onChange,
}: {
  selected: TemplateItem | null;
  widget: ReturnType<typeof getWidget> | null;
  onChange: (c: unknown) => void;
}) {
  return (
    <aside
      className="flex md:h-full min-h-0 flex-col border-t md:w-80 md:border-t-0 md:border-l"
      style={{ borderColor: "var(--shell-hairline)", background: "#ffffff" }}
    >
      <div className="shrink-0 px-4 py-3">
        <h2
          className="text-[10px] font-medium uppercase tracking-[0.12em]"
          style={{ color: "var(--shell-muted)" }}
        >
          Configure
        </h2>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-6">
        {!selected || !widget ? (
          <p className="text-sm" style={{ color: "var(--shell-muted)" }}>
            Select a widget on the canvas to configure it.
          </p>
        ) : (
          <widget.Configure
            config={selected.config}
            onChange={onChange}
          />
        )}
      </div>
    </aside>
  );
}
