---
title: Services
description: Framework-owned runtime services and plugin-facing APIs.
sidebar_position: 6
---

# Services

Services are framework-owned capabilities that plugins use through scoped
contexts or API refs. They should be separate from domain plugin APIs.

## Existing service surfaces

- Logger, exposed as `ctx.logger`.
- Config, exposed as `ctx.config`.
- Audit, exposed as `ctx.auditor`.
- Database, exposed as `ctx.db`.
- State machines, exposed in server-action context.
- Realtime, exposed in server-action context.
- Access control, exposed through the framework policy stage.

## Rule of thumb

Use a service when the capability is framework infrastructure. Use a plugin API
when the capability belongs to a domain plugin.

Examples:

- Audit writer: service.
- Meeting lookup API: plugin API.
- Access-control evaluator: service.
- Template renderer: plugin API.
