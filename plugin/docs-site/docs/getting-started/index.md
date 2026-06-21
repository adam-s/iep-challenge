---
title: Getting started
description: Install the workspace, run the host, and create your first plugin.
sidebar_position: 1
sidebar_label: Overview
---

# Getting started

This section walks through the smallest path from a clean checkout to a
running host with a plugin you authored.

1. [Installation](./installation.md) — workspace requirements and the
   `pnpm install` step.
2. [Project layout](./project-layout.md) — where the framework lives,
   where plugins live, and what each directory is for.
3. [Create a plugin](./create-a-plugin.md) — scaffold, wire, and verify.
4. [Create a module](./create-a-module.md) — extend an existing
   plugin's extension point.
5. [Run the host](./run-the-host.md) — boot the Next.js app and
   capture a snapshot.

The workflow is intentionally short. Most new domain work is a single
`pnpm new-plugin <name>` call plus two lines in `apps/host/src/plugins.ts`.
