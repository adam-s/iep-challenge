#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const docsSiteRoot = path.resolve(scriptDir, '..');
const workspaceRoot = path.resolve(docsSiteRoot, '..');
const generatedDir = path.join(docsSiteRoot, 'docs', 'reference', 'generated');

const sourceRoots = [
  ['packages', 'package'],
  ['packages/services', 'service'],
  ['packages/domain', 'domain'],
  ['plugins', 'plugin'],
  ['apps', 'app'],
];

function readIfExists(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return undefined;
  }
}

function listPackageDirs(root) {
  const absRoot = path.join(workspaceRoot, root);
  if (!fs.existsSync(absRoot)) return [];
  return fs
    .readdirSync(absRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(absRoot, entry.name))
    .filter((dir) => fs.existsSync(path.join(dir, 'package.json')));
}

function matchAll(source, regex) {
  return [...source.matchAll(regex)].map((m) => m[1]).filter(Boolean);
}

function unique(values) {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

function extractArrayIdentifiers(source, fieldName) {
  const match = source.match(new RegExp(`${fieldName}\\s*:\\s*\\[([\\s\\S]*?)\\]`, 'm'));
  if (!match) return [];
  return unique(
    match[1]
      .split(',')
      .map((part) => part.replace(/\/\/.*$/gm, '').trim())
      .map((part) => part.replace(/\s+/g, ' '))
      .filter((part) => /^[A-Za-z_$][\w$]*$/.test(part)),
  );
}

function extractObjectKeys(source, fieldName) {
  const match = source.match(new RegExp(`${fieldName}\\s*:\\s*\\{([\\s\\S]*?)\\n\\s*\\}`, 'm'));
  if (!match) return [];
  return unique(
    [...match[1].matchAll(/^\s*([A-Za-z_$][\w$]*)\s*[:,]/gm)].map((m) => m[1]),
  );
}

function extractDefaultManifest(source) {
  const kindMatch = source.match(/export\s+default\s+define(Module|Plugin)\s*\(/);
  const idMatch = source.match(/export\s+default\s+define(?:Module|Plugin)\s*\(\s*\{[\s\S]*?\bid\s*:\s*["']([^"']+)["']/m);
  const extendsMatch = source.match(/export\s+default\s+defineModule\s*\(\s*\{[\s\S]*?\bextends\s*:\s*["']([^"']+)["']/m);
  if (!kindMatch && !idMatch) return undefined;
  return {
    kind: kindMatch?.[1] === 'Module' ? 'module' : 'plugin',
    id: idMatch?.[1],
    extends: extendsMatch?.[1],
  };
}

function scanPackage(dir, fallbackKind) {
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const indexPath = path.join(dir, 'src', 'index.ts');
  const source = readIfExists(indexPath) ?? '';
  const fullSource = readTree(path.join(dir, 'src'));
  const manifest = extractDefaultManifest(source);
  const relativePath = path.relative(workspaceRoot, dir);
  const kind = manifest?.kind ?? fallbackKind;
  const id = manifest?.id ?? pkg.name ?? path.basename(dir);

  return {
    id,
    packageName: pkg.name ?? path.basename(dir),
    kind,
    path: relativePath,
    extends: manifest?.extends,
    apiRefs: unique(matchAll(fullSource, /createApiRef(?:<[^>]+>)?\s*\(\s*\{\s*id\s*:\s*["']([^"']+)["']/g)),
    extensionPoints: unique(matchAll(fullSource, /createExtensionPoint(?:<[^>]+>)?\s*\(\s*\{\s*id\s*:\s*["']([^"']+)["']/g)),
    realtimeTopics: unique(matchAll(fullSource, /createRealtimeTopic(?:<[^>]+>)?\s*\(\s*\{\s*name\s*:\s*["']([^"']+)["']/g)),
    serverActions: unique(matchAll(fullSource, /defineServerAction(?:<[\s\S]*?>)?\s*\(\s*\{\s*name\s*:\s*["']([^"']+)["']/g)),
    consumes: extractArrayIdentifiers(source, 'consumes'),
    contributesTo: extractArrayIdentifiers(source, 'contributesTo'),
    manifestApiRefs: extractArrayIdentifiers(source, 'apiRefs'),
    manifestExtensionPoints: extractArrayIdentifiers(source, 'extensionPoints'),
    tables: extractObjectKeys(source, 'tables'),
    stateMachines: extractObjectKeys(source, 'stateMachines'),
    hasAccessControl: /\baccessControl\s*:/.test(source),
  };
}

function readTree(root) {
  if (!fs.existsSync(root)) return '';
  let out = '';
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const abs = path.join(root, entry.name);
    if (entry.isDirectory()) {
      out += readTree(abs);
      continue;
    }
    if (
      entry.isFile() &&
      entry.name.endsWith('.ts') &&
      !entry.name.endsWith('.test.ts') &&
      !entry.name.endsWith('.spec.ts') &&
      !entry.name.endsWith('.d.ts')
    ) {
      out += '\n' + fs.readFileSync(abs, 'utf8');
    }
  }
  return out;
}

function mdList(values) {
  if (values.length === 0) return 'None detected.';
  return values.map((value) => `- \`${value}\``).join('\n');
}

function tableRow(cells) {
  return `| ${cells.map((cell) => String(cell).replace(/\n/g, '<br />')).join(' | ')} |`;
}

function write(fileName, content) {
  fs.mkdirSync(generatedDir, { recursive: true });
  fs.writeFileSync(path.join(generatedDir, fileName), content.trimEnd() + '\n');
}

const packages = sourceRoots.flatMap(([root, kind]) =>
  listPackageDirs(root).map((dir) => scanPackage(dir, kind)),
);

packages.sort((a, b) => a.id.localeCompare(b.id));

write(
  'plugin-inventory.generated.md',
  `---
title: Plugin inventory
description: Generated inventory of packages, plugins, modules, and app packages.
sidebar_position: 1
---

# Plugin inventory

Generated from the current workspace source tree. Run \`pnpm docs:generate\` after plugin, module, API, or extension-point changes.

| ID | Kind | Package | Path | Extends |
| --- | --- | --- | --- | --- |
${packages
  .map((pkg) =>
    tableRow([
      `\`${pkg.id}\``,
      pkg.kind,
      `\`${pkg.packageName}\``,
      `\`${pkg.path}\``,
      pkg.extends === undefined ? '-' : `\`${pkg.extends}\``,
    ]),
  )
  .join('\n')}

## Details

${packages
  .map(
    (pkg) => `### \`${pkg.id}\`

- Kind: \`${pkg.kind}\`
- Package: \`${pkg.packageName}\`
- Path: \`${pkg.path}\`
${pkg.extends === undefined ? '' : `- Extends: \`${pkg.extends}\`\n`}- Access-control contributions: ${pkg.hasAccessControl ? 'yes' : 'no'}

**API refs declared in source**

${mdList(pkg.apiRefs)}

**Extension points declared in source**

${mdList(pkg.extensionPoints)}

**Server actions detected in source**

${mdList(pkg.serverActions)}

**Tables declared in manifest**

${mdList(pkg.tables)}

**State machines declared in manifest**

${mdList(pkg.stateMachines)}
`,
  )
  .join('\n')}
`,
);

function nodeId(id) {
  return id.replace(/[^A-Za-z0-9_]/g, '_');
}

const moduleExtendsEdges = [];
for (const pkg of packages) {
  if (pkg.extends !== undefined) {
    moduleExtendsEdges.push(`  ${nodeId(pkg.id)} -->|"extends"| ${nodeId(pkg.extends)}`);
  }
}

function renderSubgraph(label, kinds) {
  const members = packages.filter((pkg) => kinds.includes(pkg.kind));
  if (members.length === 0) return '';
  return `  subgraph ${nodeId(label)}["${label}"]\n${members
    .map((pkg) => `    ${nodeId(pkg.id)}["${pkg.id}"]`)
    .join('\n')}\n  end`;
}

const graphSection = [
  '  direction TB',
  renderSubgraph('plugins', ['plugin']),
  renderSubgraph('modules', ['plugin']).length > 0 ? '' : '',
  renderSubgraph('services', ['service']),
  renderSubgraph('packages', ['package']),
  renderSubgraph('domain', ['domain']),
  renderSubgraph('apps', ['app']),
  ...(moduleExtendsEdges.length === 0
    ? ['  empty["no extends edges detected"]']
    : moduleExtendsEdges),
]
  .filter((line) => line.length > 0)
  .join('\n');

const consumesRows = [];
const contributesRows = [];
for (const pkg of packages) {
  for (const ref of pkg.consumes) {
    consumesRows.push(`| \`${pkg.id}\` | \`${ref}\` |`);
  }
  for (const point of pkg.contributesTo) {
    contributesRows.push(`| \`${pkg.id}\` | \`${point}\` |`);
  }
}

write(
  'reference-graph.generated.md',
  `---
title: Reference graph
description: Generated Mermaid graph of plugin / module / service / package relationships.
sidebar_position: 2
---

# Reference graph

Generated from the current workspace source tree. Run \`pnpm docs:generate\` after plugin, module, API, or extension-point changes.

The graph groups packages by kind and renders the \`extends\` edges between
modules and their host plugins. Plugin-to-plugin \`consumes\` and
\`contributesTo\` relationships are listed in the tables below — they are
many-to-many and quickly turn a node graph into hairball.

\`\`\`mermaid
flowchart TB
${graphSection}
\`\`\`

## Consumes

A plugin or module that **reads** a sibling plugin's API ref.

| Package | Reads (API ref) |
| --- | --- |
${consumesRows.length === 0 ? '| none | - |' : consumesRows.join('\n')}

## Contributes to

A plugin or module that **contributes** to a sibling plugin's extension
point.

| Package | Contributes to (extension point) |
| --- | --- |
${contributesRows.length === 0 ? '| none | - |' : contributesRows.join('\n')}

## Notes

- \`extends\` edges come from \`defineModule({ extends })\`.
- \`consumes\` and \`contributesTo\` labels use manifest identifiers when they can be detected statically.
- This page is a source inventory, not a replacement for \`createHost()\` validation.
`,
);

write(
  'api-and-extension-refs.generated.md',
  `---
title: API and extension refs
description: Generated list of API refs, extension points, realtime topics, and access-control contributors.
sidebar_position: 3
---

# API and extension refs

Generated from the current workspace source tree. Run \`pnpm docs:generate\` after plugin, module, API, or extension-point changes.

## API refs

${mdList(unique(packages.flatMap((pkg) => pkg.apiRefs)))}

## Extension points

${mdList(unique(packages.flatMap((pkg) => pkg.extensionPoints)))}

## Realtime topics

${mdList(unique(packages.flatMap((pkg) => pkg.realtimeTopics)))}

## Packages with access-control contributions

${mdList(packages.filter((pkg) => pkg.hasAccessControl).map((pkg) => pkg.id))}
`,
);

console.log(`Generated ${packages.length} package inventory entries in ${path.relative(process.cwd(), generatedDir)}`);
