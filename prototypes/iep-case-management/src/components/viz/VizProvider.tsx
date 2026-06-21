"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { VizSubject, VizSubjectKind } from "./types";

type OpenRequest = {
  subjectId?: string;
  kind?: VizSubjectKind;
} | null;

interface VizContextValue {
  subjects: VizSubject[];
  open: OpenRequest;
  register: (subject: VizSubject) => () => void;
  openViz: (req: NonNullable<OpenRequest>) => void;
  closeViz: () => void;
}

const VizContext = createContext<VizContextValue | null>(null);

/**
 * Registry + modal-state holder for the contextual viz overlay. Lives high in
 * the tree so page-level components can register the state machines / rights
 * subgraphs that are in play on the current route, and the header trigger can
 * read that list to decide whether to render and what to show.
 */
export function VizProvider({ children }: { children: React.ReactNode }) {
  const [subjects, setSubjects] = useState<VizSubject[]>([]);
  const [open, setOpen] = useState<OpenRequest>(null);

  const register = useCallback((subject: VizSubject) => {
    setSubjects((prev) => {
      const next = prev.filter((s) => s.id !== subject.id);
      next.push(subject);
      return next;
    });
    return () => {
      setSubjects((prev) => prev.filter((s) => s.id !== subject.id));
    };
  }, []);

  const openViz = useCallback((req: NonNullable<OpenRequest>) => {
    setOpen(req);
  }, []);

  const closeViz = useCallback(() => setOpen(null), []);

  const value = useMemo(
    () => ({ subjects, open, register, openViz, closeViz }),
    [subjects, open, register, openViz, closeViz],
  );

  return <VizContext.Provider value={value}>{children}</VizContext.Provider>;
}

function useVizContext(): VizContextValue {
  const ctx = useContext(VizContext);
  if (!ctx) {
    throw new Error("Viz hooks must be used inside <VizProvider>");
  }
  return ctx;
}

export function useVizSubjects(): VizSubject[] {
  return useVizContext().subjects;
}

/**
 * Register a subject for the lifetime of the calling component. Re-registers
 * on every change to the subject (its `id` keys the entry).
 */
export function useRegisterVizSubject(subject: VizSubject | null | undefined): void {
  const { register } = useVizContext();
  // Serialize so we only re-register when the meaningful shape changes.
  const key = subject ? `${subject.id}:${subject.kind}` : null;
  useEffect(() => {
    if (!subject) return;
    return register(subject);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, register]);
}

export function useOpenViz(): {
  openViz: (req: NonNullable<OpenRequest>) => void;
  closeViz: () => void;
  open: OpenRequest;
} {
  const { openViz, closeViz, open } = useVizContext();
  return { openViz, closeViz, open };
}
