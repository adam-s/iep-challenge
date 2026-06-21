---
title: Audit
description: Framework-owned audit emission and denial records.
sidebar_position: 12
---

# Audit

Every state-changing call leaves an audit trace. The framework owns
the denial path and a small set of reserved channels; plugins own
the success path for their domain.

## Three sources of audit rows

1. **Framework-owned denial rows.** When a server action's policy
   denies a call, the runtime writes a denial row before the handler
   runs. The row carries the qualified action name, the resolved
   principal, the target bag, the policy id, and the correlation id.
2. **Plugin-owned action rows.** A plugin's `handler` emits a
   success row through `ctx.auditor.emit(channel, payload)` when the
   mutation completes. The channel must appear in the plugin's
   declared `contributes.auditChannels`.
3. **Framework-reserved channels.** A short list of channels —
   `access.denied`, `host.startup`, `host.config-loaded` — is reserved
   for the runtime. Plugin manifests cannot declare these channels.

## Declared channels

A plugin declares audit channels in its manifest:

```ts
contributes: {
  auditChannels: ["messages.sent", "messages.archived"],
}
```

The plugin-scoped `ctx.auditor` only allows emission to declared
channels. An attempt to emit to a reserved channel — or to a channel
the plugin did not declare — throws at runtime.

## Correlation id

Every audit row carries a correlation id. The same id threads through
a cross-plugin call chain so the audit log can answer "what
chain of actions led to this denial?" The correlation id also
threads through denial records — answering "what did this user try to
do that they couldn't?" is a queryable trace, not a forensic
reconstruction.

## Denial row shape

A denial row records, at minimum:

- the qualified action name (`messages.send`),
- the policy id evaluated (`messages.canSendInConversation`),
- the principal's id and persona kind,
- the target bag the policy saw (the post-`normalize` projection),
- a short reason — typically the failing sub-clause of the policy
  expression,
- the correlation id.

The shape is fixed by the runtime, not the plugin. A plugin cannot
reshape a denial row, cannot suppress one, and cannot emit one
manually.

## Why fail-closed denials are audit signal

A denial means a user attempted a state change they were not
permitted to make. That is information — it tells the system either
that the policy is wrong (the user should have been able to act) or
that the UI offered an action it should not have offered. Both are
bugs the audit log surfaces.

## Next steps

- [Server actions](./server-actions.md)
- [Access control](./access-control.md)
