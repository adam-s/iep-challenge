// createSnapshotStoreBinding — factory that replaces the per-plugin
// STORE_KEY + bind + get quartet.
//
// Every state-machine plugin pins its snapshot store on globalThis
// so the no-self-consume rule of the host's plugin-validator (a
// plugin cannot inject its OWN ApiRef as a dep) is sidestepped. This
// factory generates the bind + get pair from a single pluginId,
// normalizing the global key to `__plugin2_<pluginId>_store__`.
//
// HMR-safe: globalThis survives Next.js dev module replacement, so
// a re-activated plugin overwrites the binding rather than leaking
// the old store.

import type { SnapshotStore } from "@plugin/core";

export interface SnapshotStoreBinding {
  readonly bind: (store: SnapshotStore) => void;
  readonly get: () => SnapshotStore;
}

type StoreGlobals = typeof globalThis & {
  [key: string]: SnapshotStore | null | undefined;
};

export function createSnapshotStoreBinding(
  pluginId: string,
): SnapshotStoreBinding {
  const key = `__plugin2_${pluginId}_store__`;
  return {
    bind(store) {
      (globalThis as StoreGlobals)[key] = store;
    },
    get() {
      const s = (globalThis as StoreGlobals)[key];
      if (s === null || s === undefined) {
        throw new Error(
          `${pluginId}: snapshot store not bound — ensure the plugin's activate() has run`,
        );
      }
      return s;
    },
  };
}
