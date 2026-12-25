---
title: OcRange component
next: false
prev: false
---

# OcRange component

## Description

The `OcRange` component allows users to select a value from a defined range.

## Accessibility

The `label` property is required and represents the name of the input.

## Examples

### Default

The default use case needs a `label` and a `v-model` to bind the selected value.

::: livecode {path=/components/OcRange/default.vue}
<<< @/components/OcRange/default.vue
:::

### Vertical

With `vertical`, the range stands upright with its minimum at the bottom, e.g. for a volume that folds out of a button. It takes the height of its parent.

::: livecode {path=/components/OcRange/vertical.vue}
<<< @/components/OcRange/vertical.vue
:::

::: component-api
