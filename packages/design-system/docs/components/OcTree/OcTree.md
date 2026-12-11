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

With `data` the tree renders its items itself and keeps track of the expanded and the selected nodes (`v-model:expanded`, `v-model:selected`).

::: livecode {path=/components/OcTree/data.vue}
<<< @/components/OcTree/data.vue
:::

- `get-children` returns the nodes below a node, so they can stay in a store and only the first level is passed as `data`. Without it they are read from the node (`children-key`).
- `item-props` gives the item of a node anything an `oc-tree-item` takes.
- `get-id` returns what identifies a node, when that isn't a property of it (`id-key`).
- The `expand` event is the place to load the nodes below a node.

#### Large trees

The tree only renders the nodes again that a change concerns. A few things keep that cheap:

- Ids (`id-key`) that are unique and stay the same. Replacing `data` then keeps the items, the expanded nodes and the focus.
- `item-props` is called once per node and can return computed properties, e.g. `isCurrent: computed(() => ...)`. When what they read changes, only they are calculated again. Reactive state that `item-props` reads itself makes the tree call it again for every node.
- A node that says whether it `isExpandable` isn't asked for the nodes below it (`get-children`) until it gets expanded.
- Objects and functions that `item-props` and `get-children` return are compared with `===`: the same ones as before are no change.

::: component-api
