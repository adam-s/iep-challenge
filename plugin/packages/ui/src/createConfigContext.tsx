"use client";

/**
 * createConfigContext — typed React-context factory for plugin
 * config sections.
 *
 * Lifts apps/meetings/src/lib/config/terminology-context.tsx's
 * pattern: a server-side caller reads a section from the merged
 * config and provides it through context; client components consume
 * via the hook. The bespoke TerminologyProvider/useTerminology pair
 * generalizes to a generic factory so any plugin (terminology,
 * citations, district, future sections) gets a typed
 * Provider + hook in one call.
 *
 * The framework already has Resolver.section(name) for reading the
 * value server-side; the Provider just hydrates it across the
 * client/server boundary.
 *
 * Usage (in a plugin's UI module):
 *   const Terminology = createConfigContext<TerminologySection>({
 *     name: "terminology",
 *   });
 *
 *   // in layout.tsx:
 *   const value = await resolver.section<TerminologySection>("terminology");
 *   return <Terminology.Provider value={value}>{children}</Terminology.Provider>;
 *
 *   // in a client component:
 *   const t = Terminology.use(); // throws if outside provider
 */
import {
  createContext,
  useContext,
  type ReactElement,
  type ReactNode,
} from "react";

export interface ConfigContext<T> {
  /** Wrap a subtree with the resolved section value. */
  Provider(props: { value: T; children: ReactNode }): ReactElement;
  /** Hook — throws if used outside the Provider. */
  use(): T;
  /** Hook — returns undefined outside the Provider. */
  useOptional(): T | undefined;
}

export function createConfigContext<T>(args: {
  /** Section name (used in error messages so misuse is greppable). */
  name: string;
}): ConfigContext<T> {
  const Context = createContext<T | undefined>(undefined);
  Context.displayName = `ConfigSection(${args.name})`;
  return {
    Provider({ value, children }) {
      return <Context.Provider value={value}>{children}</Context.Provider>;
    },
    use(): T {
      const v = useContext(Context);
      if (v === undefined) {
        throw new Error(
          `${args.name}: hook used outside of <${args.name}Provider> — wrap the consuming subtree with the section's Provider`,
        );
      }
      return v;
    },
    useOptional(): T | undefined {
      return useContext(Context);
    },
  };
}
