/**
 * Workspace-wide ambient declaration for `*.module.css` imports.
 *
 * Every tsconfig in plugin2 includes this file via `compilerOptions.types`
 * or `include` so primitive packages can `import styles from "./Foo.module.css"`
 * without a per-file .d.ts.
 *
 * Next.js + the broader Webpack pipeline handles the actual CSS bundling;
 * this only declares the import shape for tsc.
 */
declare module "*.module.css" {
  const classes: Readonly<Record<string, string>>;
  export default classes;
}
