---
title: Directory
description: The people directory consumed by the dev persona switcher.
sidebar_position: 5
---

# Directory

Package: `@plugin/plugin-directory`
Source: `plugins/directory/`

The directory plugin owns the list of individuals available for the
dev persona switcher and (post-Tranche 4) the runtime people table.
It contributes the `directory` config section and a
`directoryApiRef`.

The plugin is consumed wherever the host or another plugin needs to
resolve a person record — most visibly, the persona switcher in the
host's dev shell.

## Why it ships

The persona switcher is a workspace-wide affordance. Putting the
people list behind an ApiRef and a config section keeps the host
from hardcoding "who can be impersonated" and lets a deployment
override the list through layered config.
