---
title: Plugin inventory
description: Generated inventory of packages, plugins, modules, and app packages.
sidebar_position: 1
---

# Plugin inventory

Generated from the current workspace source tree. Run `pnpm docs:generate` after plugin, module, API, or extension-point changes.

| ID | Kind | Package | Path | Extends |
| --- | --- | --- | --- | --- |
| `@plugin/core` | package | `@plugin/core` | `packages/core` | - |
| `@plugin/domain-expression` | domain | `@plugin/domain-expression` | `packages/domain/expression` | - |
| `@plugin/domain-rights` | domain | `@plugin/domain-rights` | `packages/domain/rights` | - |
| `@plugin/host` | app | `@plugin/host` | `apps/host` | - |
| `@plugin/runtime` | package | `@plugin/runtime` | `packages/runtime` | - |
| `@plugin/service-auth` | service | `@plugin/service-auth` | `packages/services/auth` | - |
| `@plugin/service-cache` | service | `@plugin/service-cache` | `packages/services/cache` | - |
| `@plugin/service-root-health` | service | `@plugin/service-root-health` | `packages/services/root-health` | - |
| `@plugin/service-scheduler` | service | `@plugin/service-scheduler` | `packages/services/scheduler` | - |
| `@plugin/ui` | package | `@plugin/ui` | `packages/ui` | - |
| `admin-provisioning` | plugin | `@plugin/plugin-admin-provisioning` | `plugins/admin-provisioning` | - |
| `audiences` | plugin | `@plugin/plugin-audiences` | `plugins/audiences` | - |
| `audiences-module-rights-graph` | module | `@plugin/audiences-module-rights-graph` | `plugins/audiences-module-rights-graph` | `audiences` |
| `consumer` | plugin | `@plugin/plugin-consumer` | `plugins/consumer` | - |
| `directory` | plugin | `@plugin/plugin-directory` | `plugins/directory` | - |
| `example` | plugin | `@plugin/plugin-example` | `plugins/example` | - |
| `meetings` | plugin | `@plugin/plugin-meetings` | `plugins/meetings` | - |
| `meetings-config` | plugin | `@plugin/plugin-meetings-config` | `plugins/meetings-config` | - |
| `messages` | plugin | `@plugin/plugin-messages` | `plugins/messages` | - |
| `personas` | plugin | `@plugin/plugin-personas` | `plugins/personas` | - |
| `routing` | plugin | `@plugin/plugin-routing` | `plugins/routing` | - |
| `templates` | plugin | `@plugin/plugin-templates` | `plugins/templates` | - |
| `templates-module-markdown` | module | `@plugin/templates-module-markdown` | `plugins/templates-module-markdown` | `templates` |

## Details

### `@plugin/core`

- Kind: `package`
- Package: `@plugin/core`
- Path: `packages/core`
- Access-control contributions: no

**API refs declared in source**

- `core.accessControl`
- `core.identity`
- `core.logger`
- `core.requestContext`

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `@plugin/domain-expression`

- Kind: `domain`
- Package: `@plugin/domain-expression`
- Path: `packages/domain/expression`
- Access-control contributions: no

**API refs declared in source**

None detected.

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `@plugin/domain-rights`

- Kind: `domain`
- Package: `@plugin/domain-rights`
- Path: `packages/domain/rights`
- Access-control contributions: no

**API refs declared in source**

None detected.

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `@plugin/host`

- Kind: `app`
- Package: `@plugin/host`
- Path: `apps/host`
- Access-control contributions: no

**API refs declared in source**

None detected.

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `@plugin/runtime`

- Kind: `package`
- Package: `@plugin/runtime`
- Path: `packages/runtime`
- Access-control contributions: no

**API refs declared in source**

None detected.

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `@plugin/service-auth`

- Kind: `service`
- Package: `@plugin/service-auth`
- Path: `packages/services/auth`
- Access-control contributions: no

**API refs declared in source**

None detected.

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `@plugin/service-cache`

- Kind: `service`
- Package: `@plugin/service-cache`
- Path: `packages/services/cache`
- Access-control contributions: no

**API refs declared in source**

None detected.

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `@plugin/service-root-health`

- Kind: `service`
- Package: `@plugin/service-root-health`
- Path: `packages/services/root-health`
- Access-control contributions: no

**API refs declared in source**

None detected.

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `@plugin/service-scheduler`

- Kind: `service`
- Package: `@plugin/service-scheduler`
- Path: `packages/services/scheduler`
- Access-control contributions: no

**API refs declared in source**

None detected.

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `@plugin/ui`

- Kind: `package`
- Package: `@plugin/ui`
- Path: `packages/ui`
- Access-control contributions: no

**API refs declared in source**

None detected.

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `admin-provisioning`

- Kind: `plugin`
- Package: `@plugin/plugin-admin-provisioning`
- Path: `plugins/admin-provisioning`
- Access-control contributions: no

**API refs declared in source**

None detected.

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `audiences`

- Kind: `plugin`
- Package: `@plugin/plugin-audiences`
- Path: `plugins/audiences`
- Access-control contributions: no

**API refs declared in source**

- `plugin.audiences`

**Extension points declared in source**

- `plugin.audiences.resolvers`

**Server actions detected in source**

- `sendBroadcast`

**Tables declared in manifest**

- `auditEmitters`
- `broadcasts`
- `extensions`
- `href`
- `icon`
- `label`
- `name`
- `order`
- `realtime`
- `section`
- `serverActions`

**State machines declared in manifest**

None detected.

### `audiences-module-rights-graph`

- Kind: `module`
- Package: `@plugin/audiences-module-rights-graph`
- Path: `plugins/audiences-module-rights-graph`
- Extends: `audiences`
- Access-control contributions: no

**API refs declared in source**

None detected.

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `consumer`

- Kind: `plugin`
- Package: `@plugin/plugin-consumer`
- Path: `plugins/consumer`
- Access-control contributions: no

**API refs declared in source**

None detected.

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `directory`

- Kind: `plugin`
- Package: `@plugin/plugin-directory`
- Path: `plugins/directory`
- Access-control contributions: no

**API refs declared in source**

- `plugin.directory`

**Extension points declared in source**

None detected.

**Server actions detected in source**

- `addPerson`

**Tables declared in manifest**

- `addedPersons`

**State machines declared in manifest**

None detected.

### `example`

- Kind: `plugin`
- Package: `@plugin/plugin-example`
- Path: `plugins/example`
- Access-control contributions: no

**API refs declared in source**

- `plugin.example.gates`

**Extension points declared in source**

- `plugin.example.gateRenderers`

**Server actions detected in source**

- `recordAck`

**Tables declared in manifest**

- `auditEmitters`
- `extensions`
- `href`
- `icon`
- `label`
- `name`
- `order`
- `permissions`
- `realtime`
- `section`

**State machines declared in manifest**

- `auditEmitters`
- `extensions`
- `gateAck`
- `href`
- `icon`
- `label`
- `name`
- `order`
- `permissions`
- `realtime`
- `section`
- `tables`

### `meetings`

- Kind: `plugin`
- Package: `@plugin/plugin-meetings`
- Path: `plugins/meetings`
- Access-control contributions: yes

**API refs declared in source**

- `plugin.meetings`

**Extension points declared in source**

None detected.

**Server actions detected in source**

- `acknowledgePwn`
- `acknowledgeSafeguards`
- `addStudent`
- `createMeeting`
- `draftPwn`
- `invite`
- `presentSafeguards`
- `recordDecision`
- `savePwnFields`
- `scheduleMeeting`
- `sendPwn`
- `startConsent`

**Tables declared in manifest**

- `auditLog`
- `caseManagerships`
- `consents`
- `decisions`
- `familyMemberships`
- `graphEdges`
- `meetings`
- `participants`
- `pwns`
- `safeguards`
- `studentPersonas`
- `students`
- `teacherAssignments`

**State machines declared in manifest**

- `ardLifecycle`
- `consentFlow`
- `pwnFlow`
- `safeguardsFlow`
- `signatureCeremony`

### `meetings-config`

- Kind: `plugin`
- Package: `@plugin/plugin-meetings-config`
- Path: `plugins/meetings-config`
- Access-control contributions: no

**API refs declared in source**

- `plugin.meetings-config`

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `messages`

- Kind: `plugin`
- Package: `@plugin/plugin-messages`
- Path: `plugins/messages`
- Access-control contributions: no

**API refs declared in source**

- `plugin.messages`

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

- `messages`
- `participants`
- `people`
- `systemEvents`
- `threads`

**State machines declared in manifest**

- `messageThread`

### `personas`

- Kind: `plugin`
- Package: `@plugin/plugin-personas`
- Path: `plugins/personas`
- Access-control contributions: no

**API refs declared in source**

- `plugin.personas`

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `routing`

- Kind: `plugin`
- Package: `@plugin/plugin-routing`
- Path: `plugins/routing`
- Access-control contributions: no

**API refs declared in source**

- `plugin.routing`

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `templates`

- Kind: `plugin`
- Package: `@plugin/plugin-templates`
- Path: `plugins/templates`
- Access-control contributions: no

**API refs declared in source**

- `plugin.templates`

**Extension points declared in source**

- `plugin.templates.formatters`

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.

### `templates-module-markdown`

- Kind: `module`
- Package: `@plugin/templates-module-markdown`
- Path: `plugins/templates-module-markdown`
- Extends: `templates`
- Access-control contributions: no

**API refs declared in source**

None detected.

**Extension points declared in source**

None detected.

**Server actions detected in source**

None detected.

**Tables declared in manifest**

None detected.

**State machines declared in manifest**

None detected.
