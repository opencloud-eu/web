---
title: OcTree component
next: false
prev: false
---

# OcTree component

## Description

The `OcTree` component shows a tree of `OcTreeItem` components. It takes care of the keyboard: the arrow keys, Home and End move between the visible items and expand or collapse them, and the tree is a single tab stop.

The tree doesn't know where its items come from. Each `OcTreeItem` gets told whether it's expanded and asks to be expanded or collapsed via events. Its content goes into the default slot, the items below it into the `children` slot.

An item with a route is a link and marks the current location. An item without a route can be selected instead, with a click, Enter or Space.

See [OcTreeItem](./OcTreeItem) for the properties, events and slots of an item.

### Keyboard

| Key           | Action                                                                               |
| ------------- | ------------------------------------------------------------------------------------ |
| `ArrowDown`   | Moves the focus to the next visible item.                                            |
| `ArrowUp`     | Moves the focus to the previous visible item.                                        |
| `ArrowRight`  | Expands a collapsed item. On an expanded item it moves the focus to its first child. |
| `ArrowLeft`   | Collapses an expanded item. On any other item it moves the focus to its parent.      |
| `Home`, `End` | Moves the focus to the first or the last visible item.                               |
| `Enter`       | Follows the link of an item, or selects an item without a route.                     |
| `Space`       | Selects an item without a route.                                                     |

Keys pressed together with `Alt`, `Ctrl`, `Meta` or `Shift` are left alone, and so are keys and clicks within a control in the content of an item, e.g. an input or a button.

## Examples

### Selecting items

::: livecode {path=/components/OcTree/default.vue}
<<< @/components/OcTree/default.vue
:::

### Dropping onto items

The fruits can be dragged into another basket. The full basket refuses them and says why.

::: livecode {path=/components/OcTree/drop.vue}
<<< @/components/OcTree/drop.vue
:::

::: component-api
