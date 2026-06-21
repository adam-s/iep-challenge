---
title: Extension points
description: Many-to-one contribution slots owned by a plugin.
sidebar_position: 5
---

# Extension points

An extension point is a typed contribution slot. One plugin owns the slot; many
plugins or modules can contribute items to it.

## Shape

The owner creates the point with `createExtensionPoint()` and lists it in
`contributes.extensionPoints`.

Contributors list the same point in `contributes.contributesTo` and call
`ctx.extensionPoints.contribute()` during activation.

## Lifecycle rule

Extension-point contributions do not create activation-order edges. A plugin
that consumes its own extension point during `activate()` may see a partial set.

Use one of these patterns instead:

- Lazy-read the extension point at the moment of use.
- Read the complete set from host-level glue after activation.
- Add a dedicated post-activation lifecycle hook if the framework needs one.

## Example

```ts
export const templateFormattersExtensionPoint =
  createExtensionPoint<TemplateFormatter>({
    id: 'templates.formatters',
  });
```

```ts
ctx.extensionPoints.contribute(templateFormattersExtensionPoint, {
  name: 'markdown',
  format(input) {
    return renderMarkdown(input);
  },
});
```
