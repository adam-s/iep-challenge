/**
 * ExtensionRegistry — resolves a tree of UI extensions per the
 * Backstage frontend-system model.
 *
 * Build steps at host boot:
 *   1. Collect every plugin's contributes.extensions[] into a flat
 *      list, prefixed by pluginId so ids are globally unique.
 *   2. Group by attachTo (parent id + input name).
 *   3. Topologically sort: an extension's factory runs only after
 *      every child attached to one of its inputs has produced its
 *      outputs (children-first / leaves-up).
 *   4. Walk in order; for each extension, build the inputs view
 *      from already-resolved children, call factory(context), and
 *      stash the outputs keyed by extension id.
 *   5. The "root" extension (typically `app/root@children`'s
 *      attachment point with id `app/root`) is the entry point;
 *      callers read its outputs by data ref to get the final React
 *      tree, the resolved route list, etc.
 *
 * Errors surface loud:
 *   - missing parent id → "X attaches to Y which doesn't exist"
 *   - missing input name → "X attaches to Y@nope; Y has no input nope"
 *   - singleton with >1 attachment → "Y@input is singleton; got N"
 *   - factory throws → wrapped with extension id for context
 *   - cycle → "extension cycle: A → B → A"
 *
 * The registry doesn't decide what data refs mean — it just shuttles
 * typed (ref, value) pairs from factory to input.
 */
import {
  extensionId as toExtensionId,
  type ExtensionDataRef,
  type ExtensionDataValue,
  type ExtensionDefinition,
  type ExtensionFactoryContext,
  type ResolvedInputArray,
  type ResolvedInputValue,
  type ResolvedInputs,
} from "@plugin/core";

interface RegisteredExtension {
  readonly pluginId: string;
  readonly id: string;
  readonly def: ExtensionDefinition;
}

interface ResolvedExtension {
  readonly id: string;
  /** Map from data-ref id → emitted value. */
  readonly outputs: ReadonlyMap<string, unknown>;
}

export class ExtensionRegistry {
  readonly #extensions = new Map<string, RegisteredExtension>();
  /** parent extension id → input name → child extension ids (in registration order) */
  readonly #childrenByParent = new Map<string, Map<string, string[]>>();
  /** Resolution results, keyed by extension id. */
  readonly #resolved = new Map<string, ResolvedExtension>();
  #resolveCalled = false;

  /** Register every extension from a plugin's contributes.extensions[]. */
  registerFromPlugin(pluginId: string, exts: readonly ExtensionDefinition[]): void {
    for (const def of exts) {
      if (def.disabled === true) continue;
      const id = toExtensionId(def, pluginId);
      if (this.#extensions.has(id)) {
        throw new Error(
          `ExtensionRegistry: duplicate extension id "${id}" — every kind/name pair within a plugin must be unique`,
        );
      }
      this.#extensions.set(id, { pluginId, id, def });
      const parentMap =
        this.#childrenByParent.get(def.attachTo.id) ??
        new Map<string, string[]>();
      const bucket = parentMap.get(def.attachTo.input) ?? [];
      bucket.push(id);
      parentMap.set(def.attachTo.input, bucket);
      this.#childrenByParent.set(def.attachTo.id, parentMap);
    }
  }

  /** Register a host-owned root extension (no plugin scope). */
  registerRoot(def: ExtensionDefinition): void {
    this.registerFromPlugin("core", [def]);
  }

  ids(): readonly string[] {
    return [...this.#extensions.keys()];
  }

  /**
   * Resolve every extension's outputs. Idempotent: subsequent calls
   * return the same map. Throws on missing parent, missing input,
   * cycle, or factory error.
   */
  resolve(): ReadonlyMap<string, ResolvedExtension> {
    if (this.#resolveCalled) return this.#resolved;
    this.#resolveCalled = true;

    // Cross-reference validation: every extension's attachTo must
    // point at a registered parent + a declared input. EXCEPT the
    // synthetic "app/root" attachment target, which has no Extension
    // backing — the host's AppRoot is the synthetic root. Children
    // of app/root just record themselves under app/root.children.
    for (const ext of this.#extensions.values()) {
      const parentId = ext.def.attachTo.id;
      if (parentId === "app/root") continue;
      const parent = this.#extensions.get(parentId);
      if (parent === undefined) {
        throw new Error(
          `ExtensionRegistry: "${ext.id}" attaches to unknown parent "${parentId}"`,
        );
      }
      const inputName = ext.def.attachTo.input;
      const parentInput = parent.def.inputs?.[inputName];
      if (parentInput === undefined) {
        throw new Error(
          `ExtensionRegistry: "${ext.id}" attaches to "${parentId}@${inputName}", but "${parentId}" has no input named "${inputName}"`,
        );
      }
    }

    // Topological sort: a parent depends on its children.
    const order = this.#topoSort();

    for (const extId of order) {
      const ext = this.#extensions.get(extId);
      if (ext === undefined) continue;
      const inputs = this.#buildInputs(ext);
      const ctx: ExtensionFactoryContext = {
        id: ext.id,
        pluginId: ext.pluginId,
        inputs,
      };
      let outputs: Iterable<ExtensionDataValue<unknown>>;
      try {
        outputs = ext.def.factory(ctx);
      } catch (err) {
        throw new Error(
          `ExtensionRegistry: factory for "${ext.id}" threw: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
      const outMap = new Map<string, unknown>();
      const expected = new Set(ext.def.output.map((r) => r.id));
      for (const tuple of outputs) {
        if (!expected.has(tuple.ref.id)) {
          throw new Error(
            `ExtensionRegistry: "${ext.id}" emitted data ref "${tuple.ref.id}" not declared in output`,
          );
        }
        outMap.set(tuple.ref.id, tuple.value);
      }
      this.#resolved.set(ext.id, { id: ext.id, outputs: outMap });
    }
    return this.#resolved;
  }

  /** Return the resolved outputs for one extension, or undefined. */
  get(extensionId: string): ResolvedExtension | undefined {
    if (!this.#resolveCalled) this.resolve();
    return this.#resolved.get(extensionId);
  }

  /**
   * Convenience: pull all values for a given data ref across every
   * child attached to a particular parent + input slot. Used by the
   * host's bootstrap code to drag the resolved tree out as data.
   */
  childrenOf<T>(
    parentId: string,
    inputName: string,
    dataRef: ExtensionDataRef<T>,
  ): readonly T[] {
    if (!this.#resolveCalled) this.resolve();
    const parentMap = this.#childrenByParent.get(parentId);
    const childIds = parentMap?.get(inputName) ?? [];
    const out: T[] = [];
    for (const childId of childIds) {
      const child = this.#resolved.get(childId);
      if (child === undefined) continue;
      const v = child.outputs.get(dataRef.id);
      if (v !== undefined) out.push(v as T);
    }
    return out;
  }

  // ── internals ──────────────────────────────────────────────────

  #topoSort(): readonly string[] {
    const visited = new Set<string>();
    const inProgress = new Set<string>();
    const order: string[] = [];
    const visit = (id: string, stack: readonly string[]): void => {
      if (visited.has(id)) return;
      if (inProgress.has(id)) {
        throw new Error(
          `ExtensionRegistry: cycle detected: ${[...stack, id].join(" → ")}`,
        );
      }
      inProgress.add(id);
      // Visit every child of this extension FIRST so the child's
      // outputs are available when this extension's factory runs.
      const parentMap = this.#childrenByParent.get(id);
      if (parentMap !== undefined) {
        for (const childIds of parentMap.values()) {
          for (const childId of childIds) {
            visit(childId, [...stack, id]);
          }
        }
      }
      inProgress.delete(id);
      visited.add(id);
      order.push(id);
    };
    for (const id of this.#extensions.keys()) visit(id, []);
    return order;
  }

  #buildInputs(ext: RegisteredExtension): ResolvedInputs {
    const inputs: Record<
      string,
      ResolvedInputValue | ResolvedInputArray | undefined
    > = {};
    const declared = ext.def.inputs ?? {};
    const parentMap = this.#childrenByParent.get(ext.id) ?? new Map();

    for (const [inputName, inputSpec] of Object.entries(declared)) {
      const childIds = parentMap.get(inputName) ?? [];
      if (inputSpec.singleton) {
        if (childIds.length === 0) {
          if (inputSpec.optional) {
            inputs[inputName] = undefined;
            continue;
          }
          throw new Error(
            `ExtensionRegistry: required singleton input "${ext.id}@${inputName}" has no attachment`,
          );
        }
        if (childIds.length > 1) {
          throw new Error(
            `ExtensionRegistry: singleton input "${ext.id}@${inputName}" got ${String(childIds.length)} attachments (must be 0..1)`,
          );
        }
        const childId = childIds[0];
        if (childId === undefined) continue;
        const child = this.#resolved.get(childId);
        if (child === undefined) {
          throw new Error(
            `ExtensionRegistry: child "${childId}" not yet resolved when building inputs for "${ext.id}" — internal toposort bug`,
          );
        }
        inputs[inputName] = makeResolvedInputValue(child);
      } else {
        const resolvedChildren = childIds
          .map((id: string) => this.#resolved.get(id))
          .filter((c: ResolvedExtension | undefined): c is ResolvedExtension => c !== undefined)
          .map(makeResolvedInputValue);
        const array: ResolvedInputArray = {
          children: resolvedChildren,
          map<T>(ref: ExtensionDataRef<T>): readonly T[] {
            const out: T[] = [];
            for (const child of resolvedChildren) {
              const v = child.getOptional(ref);
              if (v !== undefined) out.push(v);
            }
            return out;
          },
        };
        inputs[inputName] = array;
      }
    }
    return inputs;
  }
}

function makeResolvedInputValue(child: ResolvedExtension): ResolvedInputValue {
  return {
    get<T>(ref: ExtensionDataRef<T>): T {
      const v = child.outputs.get(ref.id);
      if (v === undefined) {
        throw new Error(
          `ExtensionRegistry.get: extension "${child.id}" did not emit "${ref.id}"`,
        );
      }
      return v as T;
    },
    getOptional<T>(ref: ExtensionDataRef<T>): T | undefined {
      return child.outputs.get(ref.id) as T | undefined;
    },
  };
}
