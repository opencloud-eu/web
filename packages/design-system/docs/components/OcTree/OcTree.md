---
title: OcTree component
next: false
prev: false
---

# OcTree component

## Description

The `OcTree` component shows a tree of `OcTreeItem` components. It takes care of the keyboard: the arrow keys, Home and End move between the visible items and expand or collapse them, and the tree is a single tab stop.

Used with its default slot, the tree doesn't know where its items come from. Each `OcTreeItem` gets told whether it's expanded and asks to be expanded or collapsed via events. Its content goes into the default slot, the items below it into the `children` slot.

An item with a route is a link and marks the current location. An item without a route can be selected instead, with a click, Enter or Space.

Given `data`, the tree renders the items from it and keeps their state, see [Rendering from data](#rendering-from-data).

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
| `Space`       | Same as `Enter`.                                                                     |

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

### Rendering from data

With `data` the tree renders its items itself. It keeps track of the expanded and the selected nodes (`v-model:expanded`, `v-model:selected`) and emits `expand` to load the nodes below a node. The nodes below a node are read from it (`children-key`), or `get-children` returns them, so they can stay in a store and only the first level is passed as `data`. Every node asks for its own, a change only renders the node it concerns again. The tree tells nodes apart by their id (`id-key`): with ids that are unique and stay the same, replacing `data` keeps the items, the expanded nodes and the focus. `item-props` gives the item of a node anything an `oc-tree-item` takes. The tree takes the type of the nodes from `data`: the keys, `item-props`, the events and the `item` slot are typed with it. `TreeItemPropsGetter` and `TreeNodeId` from the helpers type what gets passed to the tree.

::: livecode {path=/components/OcTree/data.vue}
<<< @/components/OcTree/data.vue
:::

::: component-api
