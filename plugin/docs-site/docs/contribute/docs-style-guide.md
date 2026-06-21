---
title: Documentation style guide
description: Local writing conventions for framework documentation.
sidebar_position: 1
---

# Documentation style guide

Write documentation as if you are explaining the system to a competent engineer
who is new to this codebase.

## Tone

- Be direct and professional.
- Respect the reader's time.
- Define project-specific terms on first use.
- Prefer concrete behavior over broad claims.
- Avoid promises about future work unless the status is explicitly marked.

## Markdown conventions

- Use sentence case for headings.
- Use code style for paths, filenames, commands, package names, API refs, and
  field names.
- Use fenced code blocks with language tags.
- Use Markdown links with descriptive text.
- Use `1.` for ordered lists.
- Use `-` for unordered lists.

## Code snippets

Do not include a shell prompt in commands:

```shell
pnpm docs:build
```

Separate command output from the command:

```console
[SUCCESS] Generated static files
```

## Admonitions

Use Docusaurus admonitions sparingly:

- `:::note` for supplemental context.
- `:::tip` for a helpful shortcut.
- `:::caution` for pitfalls.
- `:::danger` for data-loss, security, or access-control risk.

## Word list

| Term | Usage |
| --- | --- |
| plugin | Lowercase for the concept. |
| module | Lowercase for the concept. |
| extension point | Two words, lowercase unless starting a sentence. |
| API ref | Use this form for `ApiRef` concepts in prose. |
| server action | Lowercase for the concept. |
| access control | Lowercase unless part of a code identifier. |
