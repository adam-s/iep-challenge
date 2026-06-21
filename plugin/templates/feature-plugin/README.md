# Feature plugin scaffold

Minimum starting point for a new `@plugin/plugin-*` package.

## How to use

1. Copy the directory:

   ```sh
   cp -r templates/feature-plugin packages/plugin-yourname
   ```

2. Replace BOTH placeholders. `__NAME__` is the kebab/lowercase id;
   `__Name__` is the PascalCase prefix used for interface/type names.
   The two are distinct because TypeScript identifiers care about
   case — a naive single-token sed mangles `__NAME__Api` into
   `yournameApi` instead of `YournameApi`.

   ```sh
   cd packages/plugin-yourname
   # macOS:
   find . -type f -exec sed -i '' 's/__NAME__/yourname/g' {} +
   find . -type f -exec sed -i '' 's/__Name__/Yourname/g' {} +
   # Linux:
   find . -type f -exec sed -i 's/__NAME__/yourname/g' {} +
   find . -type f -exec sed -i 's/__Name__/Yourname/g' {} +
   ```

3. Update the description in `package.json` and the schema/manifest in
   `src/` for your domain.

4. `pnpm install` from the workspace root, then `pnpm test` — the test
   suite should pass against your fresh plugin.

5. Add the plugin to `apps/host/src/plugins.ts` and (if needed) to
   the root `package.json` devDependencies so `__tests__/` can import
   it.
