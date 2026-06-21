import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { apiFetch } from "./client";
import {
  drainQueue,
  enqueueSave,
  getSnapshot,
  subscribe,
  type QueueSnapshot,
} from "../lib/offline-queue";
import type {
  CaseloadStudent,
  EligibilityValue,
  Goal,
  GoalProgress,
  Interaction,
  SaveInteractionInput,
  Student,
  Support,
} from "../lib/types";

// Query-key conventions — array form for TanStack Query v5 invalidation.
export const qk = {
  students: () => ["students"] as const,
  student: (id: string) => ["student", id] as const,
  goals: (studentId: string) => ["goals", studentId] as const,
  progress: (studentId: string) => ["progress", studentId] as const,
  supports: (studentId: string) => ["supports", studentId] as const,
  interactions: (studentId: string) => ["interactions", studentId] as const,
};

export function useStudents() {
  return useQuery({
    queryKey: qk.students(),
    queryFn: () =>
      apiFetch<{ students: CaseloadStudent[] }>("/api/students").then(
        (r) => r.students,
      ),
  });
}

export function useStudent(studentId: string) {
  return useQuery({
    queryKey: qk.student(studentId),
    queryFn: () =>
      apiFetch<{ student: Student }>(`/api/students/${studentId}`).then(
        (r) => r.student,
      ),
  });
}

export function useStudentGoals(studentId: string) {
  return useQuery({
    queryKey: qk.goals(studentId),
    queryFn: () =>
      apiFetch<{ studentId: string; goals: Goal[] }>(
        `/api/students/${studentId}/goals`,
      ).then((r) => r.goals),
  });
}

export function useStudentProgress(studentId: string) {
  return useQuery({
    queryKey: qk.progress(studentId),
    queryFn: () =>
      apiFetch<{ goals: GoalProgress[] }>(
        `/api/students/${studentId}/progress`,
      ).then((r) => r.goals),
  });
}

export function useStudentSupports(studentId: string) {
  return useQuery({
    queryKey: qk.supports(studentId),
    queryFn: () =>
      apiFetch<{ supports: Support[] }>(
        `/api/students/${studentId}/supports`,
      ).then((r) => r.supports),
  });
}

export function useStudentInteractions(studentId: string, limit = 50) {
  return useQuery({
    queryKey: qk.interactions(studentId),
    queryFn: () =>
      apiFetch<{ interactions: Interaction[] }>(
        `/api/interactions?studentId=${studentId}&limit=${limit}`,
      ).then((r) => r.interactions),
  });
}

// PATCH a student's editable fields. Used by the StudentDetail header. The
// PATCH input is *partial* by design — only the fields that changed get
// pushed (we compute the diff in the consumer; the server accepts a subset).
export type StudentPatchInput = {
  legalName?: string;
  preferredName?: string | null;
  dob?: string | null;
  gradeLevel?: string | null;
  eligibilityCategories?: EligibilityValue[];
  isEmergentBilingual?: boolean;
};

export function usePatchStudent(studentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: StudentPatchInput) =>
      apiFetch<{ student: Student }>(`/api/students/${studentId}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      }).then((r) => r.student),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.student(studentId) });
      qc.invalidateQueries({ queryKey: qk.students() });
    },
  });
}

// Save flow now goes through the offline queue. The mutation always resolves
// with the queued item id immediately — actual server-truth invalidation
// happens in the queue drainer (see useFlushOfflineQueue) after the POST
// succeeds. This pattern means a save is "done" from the teacher's
// perspective the instant it lands in AsyncStorage, regardless of network.
//
// On enqueue we also (a) prepend a synthetic Interaction to the cached
// /api/interactions list so the Recent tab updates instantly, and (b)
// fire-and-forget a drain so the actual POST happens immediately when we're
// online — without this, the only drain triggers were app boot + network-
// state changes, so a save in a stable foreground session never reached
// the DB until app restart.
export function useSaveInteraction() {
  const qc = useQueryClient();
  const flush = useFlushOfflineQueue();
  return useMutation({
    mutationFn: async (input: SaveInteractionInput) => {
      const queued = await enqueueSave(input);

      // Optimistic Recent-tab update. The synthetic id is the queue id; on
      // drain success the cache is invalidated and the real server row
      // (with its real uuid) replaces this stub. If the drain fails we keep
      // the optimistic row visible — it's already persisted in the offline
      // queue, so the data isn't lost.
      const synthetic: Interaction = {
        id: queued.id,
        studentId: input.studentId,
        goalId: input.goalId,
        capturedAt: new Date().toISOString(),
        durationMinutes: input.durationMinutes ?? null,
        setting: input.setting ?? null,
        groupSize: input.groupSize ?? 1,
        promptLevel: input.promptLevel,
        resultValue: extractResultValue(input.result),
        resultTrialsCorrect: extractTrialsCorrect(input.result),
        resultTrialsTotal: extractTrialsTotal(input.result),
        notes: input.notes ?? null,
        metadata: (input.metadata as Record<string, unknown>) ?? {},
      };
      qc.setQueryData<Interaction[]>(
        qk.interactions(input.studentId),
        (prev) => (prev ? [synthetic, ...prev] : [synthetic]),
      );

      void flush();
      return queued;
    },
  });
}

// Drain the queue eagerly. Call once on app boot, on connectivity restore,
// and immediately after each enqueue (see useSaveInteraction).
export function useFlushOfflineQueue() {
  const qc = useQueryClient();
  return async () => {
    await drainQueue({
      onSuccess: (item) => {
        qc.invalidateQueries({ queryKey: qk.progress(item.input.studentId) });
        qc.invalidateQueries({ queryKey: qk.interactions(item.input.studentId) });
        qc.invalidateQueries({ queryKey: qk.students() });
      },
    });
  };
}

// Tiny helpers to project the polymorphic MeasurementResult into the flat
// columns the Interaction row uses. Mirrors how the server splits the
// result into resultValue / resultTrialsCorrect / resultTrialsTotal.
function extractResultValue(r: SaveInteractionInput["result"]): string | null {
  switch (r.kind) {
    case "frequency":
      return String(r.count);
    case "duration":
      return String(r.seconds);
    case "rate":
      return r.minutes > 0 ? String(r.count / r.minutes) : String(r.count);
    case "rubric":
      return String(r.level);
    case "interval":
      return String(r.observed);
    case "trial":
    case "percent":
      return r.trialsTotal > 0
        ? String((r.trialsCorrect / r.trialsTotal) * 100)
        : null;
    default:
      return null;
  }
}

function extractTrialsCorrect(r: SaveInteractionInput["result"]): number | null {
  return r.kind === "trial" || r.kind === "percent" ? r.trialsCorrect : null;
}

function extractTrialsTotal(r: SaveInteractionInput["result"]): number | null {
  return r.kind === "trial" || r.kind === "percent" ? r.trialsTotal : null;
}

// Subscribe to the queue snapshot for the "N pending" banner + Settings screen.
export function useOfflineQueue(): QueueSnapshot {
  const [snapshot, setSnapshot] = useState<QueueSnapshot>({
    items: [],
    draining: false,
  });
  useEffect(() => {
    let mounted = true;
    void getSnapshot().then((s) => {
      if (mounted) setSnapshot(s);
    });
    const unsub = subscribe((s) => {
      if (mounted) setSnapshot(s);
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);
  return snapshot;
}
