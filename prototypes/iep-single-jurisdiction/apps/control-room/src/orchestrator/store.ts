import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { DEBUG } from "./debug";
import { runsDir } from "./paths";

// Disk layout for a run. Mirrors the architecture (§4):
//
// .snapshots/control-room/runs/{workflow-id}/{run-id}/
//   ├── manifest.json
//   └── steps/
//       └── 0000-baseline/
//           └── personas/
//               ├── {label}.json     ← { derived, rendered, agreement }
//               └── {label}.jpg
//
// No timeline.json, no audit.json, no per-step db.sql. The dashboard reads
// per-persona JSON sidecars directly; nothing in the minimum harness needs
// the cut sidecars.

export type RunManifest = {
  workflowId: string;
  runId: string;
  fixture: string;
  cast: string[];
  stepIds: string[];
  startedAt: string;
  completedAt?: string;
};

export class RunStore {
  constructor(public readonly workflowId: string, public readonly runId: string) {}

  baseDir(): string {
    return resolve(runsDir(), this.workflowId, this.runId);
  }

  stepDir(stepIndex: number, stepId: string): string {
    const folder = `${String(stepIndex).padStart(4, "0")}-${stepId}`;
    return resolve(this.baseDir(), "steps", folder);
  }

  personasDir(stepIndex: number, stepId: string): string {
    return resolve(this.stepDir(stepIndex, stepId), "personas");
  }

  async writeManifest(manifest: RunManifest): Promise<void> {
    await mkdir(this.baseDir(), { recursive: true });
    await writeFile(
      resolve(this.baseDir(), "manifest.json"),
      JSON.stringify(manifest, null, 2),
    );
    DEBUG("store.manifest", "wrote", () => ({
      workflowId: this.workflowId,
      runId: this.runId,
    }));
  }

  // Snapshotter writes individual persona files ({label}.json, {label}.jpg)
  // into this directory; store just ensures it exists.
  async ensurePersonasDir(stepIndex: number, stepId: string): Promise<string> {
    const dir = this.personasDir(stepIndex, stepId);
    await mkdir(dir, { recursive: true });
    return dir;
  }
}

export function newRunId(): string {
  // Short, sortable run id. Derived from epoch ms + process.hrtime to be
  // unique-by-construction without dragging in a UUID dep.
  const a = Date.now().toString(36);
  const b = process.hrtime.bigint().toString(36).slice(-4);
  return `${a}-${b}`;
}
