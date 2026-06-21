/**
 * The backend boot engine. `createSpecializedBackend` takes the set of
 * service factories (defaults are supplied by `@keystone/backend-defaults`)
 * and returns a `Backend` you `.add()` plugins/modules/extra services to,
 * then `.start()`.
 *
 * Boot sequence (Backstage's order):
 *   1. resolve root services lazily as deps demand them;
 *   2. for each plugin: run its *modules'* init first — so any extension
 *      points the plugin owns are populated — then the plugin's own init;
 *   3. fire startup hooks via the root lifecycle controller.
 * Shutdown runs the lifecycle's shutdown hooks in reverse.
 */
import {
  coreServices,
  createServiceFactory,
  isExtensionPoint,
  isServiceFactory,
  isServiceRef,
  isRegistrationsFeature,
  type AnyServiceFactory,
  type BackendFeature,
  type InternalRegistration,
  type RootConfigResolutionService,
  type RootLifecycleService,
} from "@keystone/backend-plugin-api";
import {
  composeSchema,
  projectFrontend,
  Resolver,
  type ProvenanceMap,
  type SectionContribution,
  type Source,
} from "@keystone/config-schema";
import { ServiceRegistry } from "./ServiceRegistry.js";

export interface Backend {
  add(feature: BackendFeature): void;
  start(): Promise<void>;
  stop(): Promise<void>;
  /** The visibility-projected config subset safe to ship to the SPA (available after start()). */
  frontendConfig(): Readonly<Record<string, unknown>>;
}

/**
 * Internal extension of the public RootLifecycleService that the default
 * implementation provides so the initializer can actually fire the hooks.
 */
export interface RootLifecycleController extends RootLifecycleService {
  startup(): Promise<void>;
  shutdown(): Promise<void>;
}

function isController(v: unknown): v is RootLifecycleController {
  return (
    typeof v === "object" &&
    v !== null &&
    typeof (v as { startup?: unknown }).startup === "function" &&
    typeof (v as { shutdown?: unknown }).shutdown === "function"
  );
}

const ROOT = "<root>";

class BackendImpl implements Backend {
  readonly #registry: ServiceRegistry;
  readonly #features: BackendFeature[] = [];
  readonly #configSource: Source | undefined;
  #resolution: RootConfigResolutionService = { sections: {}, provenance: new Map(), frontend: {} };
  #started = false;
  #controller: RootLifecycleController | undefined;

  constructor(defaultServiceFactories: ReadonlyArray<AnyServiceFactory>, configSource?: Source) {
    this.#registry = new ServiceRegistry(defaultServiceFactories);
    this.#configSource = configSource;
  }

  add(feature: BackendFeature): void {
    if (this.#started) throw new Error("Backend.add: cannot add features after start()");
    this.#features.push(feature);
  }

  frontendConfig(): Readonly<Record<string, unknown>> {
    return this.#resolution.frontend;
  }

  async start(): Promise<void> {
    if (this.#started) throw new Error("Backend.start: already started");
    this.#started = true;

    const registrations: InternalRegistration[] = [];
    for (const feature of this.#features) {
      if (isServiceFactory(feature)) {
        this.#registry.add(feature);
      } else if (isRegistrationsFeature(feature)) {
        registrations.push(feature.getRegistration());
      } else {
        throw new Error("Backend.start: unknown feature kind added to the backend");
      }
    }

    // Group by plugin; collect extension-point impls per plugin.
    const byPlugin = new Map<string, { plugins: InternalRegistration[]; modules: InternalRegistration[] }>();
    const extPoints = new Map<string, Map<string, unknown>>();
    for (const reg of registrations) {
      const bucket = byPlugin.get(reg.pluginId) ?? { plugins: [], modules: [] };
      (reg.moduleId !== undefined ? bucket.modules : bucket.plugins).push(reg);
      byPlugin.set(reg.pluginId, bucket);

      const points = extPoints.get(reg.pluginId) ?? new Map<string, unknown>();
      for (const ep of reg.extensionPoints) points.set(ep.ref.id, ep.impl);
      extPoints.set(reg.pluginId, points);
    }

    // Resolve config before init: every plugin's contributed schema is now
    // known, so compose + layer-merge + floor-enforce once and expose the
    // result (plus the frontend projection) before any plugin reads it.
    await this.#resolveConfig(registrations);

    for (const [pluginId, bucket] of byPlugin) {
      const points = extPoints.get(pluginId) ?? new Map<string, unknown>();
      for (const reg of bucket.modules) await this.#runInit(reg, points);
      for (const reg of bucket.plugins) await this.#runInit(reg, points);
    }

    const rootLifecycle = await this.#registry.get(coreServices.rootLifecycle, ROOT);
    if (isController(rootLifecycle)) {
      this.#controller = rootLifecycle;
      await rootLifecycle.startup();
    }
  }

  async stop(): Promise<void> {
    await this.#controller?.shutdown();
  }

  /**
   * Compose every plugin's contributed config schema (plugins only — modules
   * don't own sections), resolve the layered Source through it (defaults +
   * floors applied, provenance tracked), project the frontend-visible subset,
   * and override the `rootConfigResolution` root service with the result. The
   * plugin-scoped `coreServices.config` (a default factory) reads from it.
   * Throws on invalid/missing-required config — bad config must fail boot.
   */
  async #resolveConfig(registrations: readonly InternalRegistration[]): Promise<void> {
    const sections: SectionContribution[] = [];
    for (const reg of registrations) {
      if (reg.moduleId === undefined && reg.config !== undefined) {
        sections.push({ pluginId: reg.pluginId, schema: reg.config });
      }
    }
    const schema = composeSchema(sections);
    let value: Record<string, unknown>;
    let provenance: ProvenanceMap = new Map();
    if (this.#configSource !== undefined) {
      const resolved = await new Resolver(this.#configSource, schema).layers();
      value = resolved.value;
      provenance = resolved.provenance;
    } else {
      // No layered Source (e.g. a specialized backend in tests): defaults only.
      value = schema.validate({});
    }
    const frontend = projectFrontend(schema, value) as Record<string, unknown>;
    this.#resolution = { sections: value, provenance, frontend };
    this.#registry.add(
      createServiceFactory({
        service: coreServices.rootConfigResolution,
        factory: () => this.#resolution,
      }),
    );
  }

  async #runInit(reg: InternalRegistration, points: Map<string, unknown>): Promise<void> {
    const resolved: Record<string, unknown> = {};
    for (const [name, dep] of Object.entries(reg.init.deps)) {
      if (isExtensionPoint(dep)) {
        if (!points.has(dep.id)) {
          throw new Error(
            `Backend: ${describe(reg)} depends on extension point "${dep.id}", ` +
              `which no plugin/module registered for "${reg.pluginId}"`,
          );
        }
        resolved[name] = points.get(dep.id);
      } else if (isServiceRef(dep)) {
        resolved[name] = await this.#registry.get(dep, reg.pluginId);
      } else {
        throw new Error(`Backend: ${describe(reg)} declared an unknown dep "${name}"`);
      }
    }
    await reg.init.func(resolved);
  }
}

function describe(reg: InternalRegistration): string {
  return reg.moduleId !== undefined
    ? `module "${reg.pluginId}/${reg.moduleId}"`
    : `plugin "${reg.pluginId}"`;
}

export function createSpecializedBackend(options: {
  readonly defaultServiceFactories: ReadonlyArray<AnyServiceFactory>;
  /** The layered raw config Source resolved (per contributed schema) at start(). */
  readonly configSource?: Source;
}): Backend {
  return new BackendImpl(options.defaultServiceFactories, options.configSource);
}
