# Feature plugin scaffold

Minimum starting point for a new `@plugin/plugin-*` package.

## How to use

1. Copy the directory:

   ```sh
   cp -r templates/feature-plugin packages/plugin-yourname
   ```

2. Replace every occurrence of `audiences` with your plugin's id (kebab-case):

   ```sh
   cd packages/plugin-yourname
   # macOS:
   find . -type f -exec sed -i '' 's/audiences/yourname/g' {} +
   # Linux:
   find . -type f -exec sed -i 's/audiences/yourname/g' {} +
   ```

3. Update the description in `package.json` and the schema/manifest in
   `src/` for your domain.

4. `pnpm install` from the workspace root, then `pnpm test` — the test
   suite should pass against your fresh plugin.

5. Register the plugin in `apps/host/src/plugins.ts` (when Phase 5
   lands the host app).
