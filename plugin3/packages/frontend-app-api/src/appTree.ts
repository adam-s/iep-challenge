/**
 * Resolve a flat set of extension specs into an attachment tree, then
 * instantiate it bottom-up.
 *
 * Build phase: index every (enabled) extension by its fully-qualified
 * id, then link each to its parent's named input. Missing parents,
 * undeclared inputs, and singleton violations are boot errors — we want
 * a misconfigured graph to fail loudly before render, not silently drop
 * a contribution.
 *
 * Instantiate phase: a node's factory consumes its children's outputs,
 * so children must be built first. We memoize per node and recurse into
 * inputs, which is a post-order (leaves → root) walk with cycle
 * detection.
 */
import {
  extensionId,
  type AnyExtensionDefinition,
  type ExtensionDataContainer,
  type ExtensionDataRef,
  type ExtensionDataValue,
  type ExtensionInput,
  type ApiHolder,
} from "@keystone/frontend-plugin-api";

export interface AppNodeSpec {
  readonly id: string;
  readonly extension: AnyExtensionDefinition;
  readonly pluginId: string;
  readonly disabled: boolean;
  readonly config: unknown;
  /** Effective attachment — the extension's own, unless overridden by app-config. */
  readonly attachTo: AnyExtensionDefinition["attachTo"];
}

export interface AppNode {
  readonly id: string;
  readonly spec: AppNodeSpec;
  /** input name → child nodes attached there */
  readonly attachments: Map<string, AppNode[]>;
  instance?: AppNodeInstance;
}

export interface AppNodeInstance {
  readonly node: AppNode;
  readonly outputs: Map<string, unknown>;
  get<T>(ref: ExtensionDataRef<T>): T | undefined;
}

export interface AppTree {
  readonly root: AppNode;
  readonly nodes: ReadonlyMap<string, AppNode>;
}

const ROOT_ID = "root";

/** Turn an extension definition (with its owning plugin id) into a spec, applying any app-config overrides. */
export function makeSpec(
  extension: AnyExtensionDefinition,
  pluginId: string,
  overrides: {
    readonly config?: unknown;
    readonly disabled?: boolean;
    readonly attachTo?: AnyExtensionDefinition["attachTo"];
  } = {},
): AppNodeSpec {
  return {
    id: extensionId(extension, pluginId),
    extension,
    pluginId,
    disabled: overrides.disabled ?? extension.disabled,
    config: overrides.config ?? {},
    attachTo: overrides.attachTo ?? extension.attachTo,
  };
}

export function buildAppTree(specs: ReadonlyArray<AppNodeSpec>): AppTree {
  const nodes = new Map<string, AppNode>();
  for (const spec of specs) {
    if (spec.disabled) continue;
    if (nodes.has(spec.id)) {
      throw new Error(
        `buildAppTree: duplicate extension id "${spec.id}" (plugin "${spec.pluginId}")`,
      );
    }
    nodes.set(spec.id, { id: spec.id, spec, attachments: new Map() });
  }

  const root = nodes.get(ROOT_ID);
  if (root === undefined) {
    throw new Error(`buildAppTree: no "${ROOT_ID}" extension — the app provides this built-in`);
  }

  for (const node of nodes.values()) {
    if (node.id === ROOT_ID) continue;
    const { id: parentId, input } = node.spec.attachTo;
    const parent = nodes.get(parentId);
    if (parent === undefined) {
      throw new Error(
        `buildAppTree: extension "${node.id}" attaches to "${parentId}", which is not present`,
      );
    }
    const parentInputs = parent.spec.extension.inputs;
    if (!(input in parentInputs)) {
      throw new Error(
        `buildAppTree: extension "${node.id}" attaches to input "${parentId}:${input}", ` +
          `but "${parentId}" declares no such input (has: ${Object.keys(parentInputs).join(", ") || "none"})`,
      );
    }
    const bucket = parent.attachments.get(input) ?? [];
    bucket.push(node);
    parent.attachments.set(input, bucket);
  }

  return { root, nodes };
}

export function instantiateAppTree(tree: AppTree, apis: ApiHolder): AppNodeInstance {
  const inProgress = new Set<string>();

  function instantiate(node: AppNode): AppNodeInstance {
    if (node.instance !== undefined) return node.instance;
    if (inProgress.has(node.id)) {
      throw new Error(
        `instantiateAppTree: extension cycle detected at "${node.id}" ` +
          `(chain: ${[...inProgress].join(" -> ")} -> ${node.id})`,
      );
    }
    inProgress.add(node.id);
    try {
      const inputs = resolveInputs(node, instantiate);
      const factoryOutputs = node.spec.extension.factory({
        node: { id: node.id },
        apis,
        config: node.spec.config,
        inputs: inputs as never,
      });
      const outputs = collectOutputs(node, factoryOutputs);
      const instance: AppNodeInstance = {
        node,
        outputs,
        get: (ref) => outputs.get(ref.id) as never,
      };
      node.instance = instance;
      return instance;
    } finally {
      inProgress.delete(node.id);
    }
  }

  return instantiate(tree.root);
}

function resolveInputs(
  node: AppNode,
  instantiate: (n: AppNode) => AppNodeInstance,
): Record<string, ExtensionDataContainer | ReadonlyArray<ExtensionDataContainer> | undefined> {
  const declared = node.spec.extension.inputs as Record<string, ExtensionInput>;
  const resolved: Record<
    string,
    ExtensionDataContainer | ReadonlyArray<ExtensionDataContainer> | undefined
  > = {};

  for (const [inputName, decl] of Object.entries(declared)) {
    const children = node.attachments.get(inputName) ?? [];
    const containers = children.map((child) =>
      containerFor(instantiate(child), decl, node.id, inputName),
    );
    if (decl.config.singleton) {
      if (containers.length > 1) {
        throw new Error(
          `instantiateAppTree: input "${node.id}:${inputName}" is singleton but ` +
            `${containers.length} extensions attached`,
        );
      }
      if (containers.length === 0) {
        if (!decl.config.optional) {
          throw new Error(
            `instantiateAppTree: required singleton input "${node.id}:${inputName}" has no attachment`,
          );
        }
        resolved[inputName] = undefined;
      } else {
        resolved[inputName] = containers[0];
      }
    } else {
      resolved[inputName] = containers;
    }
  }
  return resolved;
}

function containerFor(
  instance: AppNodeInstance,
  decl: ExtensionInput,
  parentId: string,
  inputName: string,
): ExtensionDataContainer {
  for (const ref of decl.extensionData) {
    if (!ref.config.optional && !instance.outputs.has(ref.id)) {
      throw new Error(
        `instantiateAppTree: extension "${instance.node.id}" attached to "${parentId}:${inputName}" ` +
          `must produce required data "${ref.id}" but did not`,
      );
    }
  }
  return {
    node: { id: instance.node.id },
    get: (ref) => instance.outputs.get(ref.id) as never,
    $refs: decl.extensionData,
    *[Symbol.iterator](): Iterator<ExtensionDataValue> {
      for (const [id, value] of instance.outputs) {
        yield { $$type: "@keystone/ExtensionDataValue", id, value } as ExtensionDataValue;
      }
    },
  };
}

function collectOutputs(
  node: AppNode,
  factoryOutputs: Iterable<ExtensionDataValue>,
): Map<string, unknown> {
  const outputs = new Map<string, unknown>();
  for (const value of factoryOutputs) outputs.set(value.id, value.value);

  for (const ref of node.spec.extension.output) {
    if (!ref.config.optional && !outputs.has(ref.id)) {
      throw new Error(
        `instantiateAppTree: extension "${node.id}" declares required output "${ref.id}" ` +
          `but its factory did not yield it`,
      );
    }
  }
  return outputs;
}
