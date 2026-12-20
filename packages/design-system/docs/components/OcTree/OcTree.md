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

The row of an item is indented by its level. `--oc-tree-item-indent` holds that indentation, for anything drawn in the row that should start where its content does, e.g. a line above it:

```css
.my-tree-row::before {
  inset-inline: var(--oc-tree-item-indent) 0;
}
```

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

A tree that takes several selected nodes (`multiple`) knows more:

| Key                                        | Action                                                |
| ------------------------------------------ | ----------------------------------------------------- |
| `Shift` + `ArrowDown`, `Shift` + `ArrowUp` | Selects all items up to the next or the previous one. |
| `Shift` + `Space`                          | Selects all items up to the item.                     |
| `Ctrl` + `Shift` + `Home`, `End`           | Selects all items up to the first or the last one.    |
| `Ctrl` + `Space`                           | Selects the item, or takes it out of the selection.   |
| `Ctrl` + `A`                               | Selects all visible items.                            |

Other keys pressed together with `Alt`, `Ctrl`, `Meta` or `Shift` are left alone, and so are keys and clicks within a control in the content of an item, e.g. an input or a button.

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
- `get-id` returns what identifies a node, e.g. when that is put together from several of its properties. Without it the id is read from the node (`id-key`).
- `item-props` gives the item of a node anything an `oc-tree-item` takes.
- `multiple` lets the user select several nodes, see [Selecting several nodes](#selecting-several-nodes).
- `load-children` loads the nodes below a node, see [Loading nodes](#loading-nodes).

The ids have to be unique and stay the same. Replacing `data` then keeps the items, the expanded nodes and the focus.

The tree takes the type of the nodes from `data`: the keys, the functions, the events and the `item` slot are typed with it. `TreeItemPropsGetter` and `TreeNodeId` from the helpers type what gets passed to the tree.

#### Selecting several nodes

With `multiple` the user selects several nodes: one more or less with `Ctrl` or `Meta`, all shown nodes up to a node with `Shift`. `selected` is a list of ids then, in the order of the tree. A range starts at the node selected last, or at the first selected node once that one isn't selected any more, e.g. because `selected` got replaced. `select` and `deselect` tell about every node whose selection the user changed, in the order of the tree.

Here the selected fruits can be dragged into another basket together. A fruit that isn't selected gets dragged on its own.

::: livecode {path=/components/OcTree/multiple.vue}
<<< @/components/OcTree/multiple.vue
:::

#### Loading nodes

With `load-children` the tree loads the nodes below a node itself. It calls the function whenever a node gets expanded, so the nodes are up to date. That goes for a node the user expands and for one that is expanded from the start, e.g. a restored `expanded`: the tree loads its way down level by level. A node whose nodes aren't known yet is shown as loading meanwhile, which is `undefined` from `get-children` or `children-key`, an empty list says that there are none. A node that has nodes keeps showing them until the new ones are there.

::: livecode {path=/components/OcTree/load.vue}
<<< @/components/OcTree/load.vue
:::

- The function either returns the nodes, which the tree keeps then, or puts them where `get-children` finds them, e.g. into a store. A function that doesn't want to load every time answers from what it has. `reloadChildren(node)` of the tree loads the nodes below an expanded node again.
- The expanded nodes below a node are loaded again with it, when it gets expanded and with `reloadChildren`.
- The function gets the `reason` the tree asks for: the user expanded the node (`expand`), it got shown expanded without that (`show`), or `reloadChildren` (`reload`). A function that keeps what it loaded can answer from that unless the user asked.
- The function gets a `signal` to pass on to its request. It aborts when the node gets collapsed or isn't shown any more, when its nodes get loaded again and when the tree goes away.
- When the user expands a node, `expand` is emitted first and the function is called after it, once the node shows as expanded. An app that keeps the expanded nodes itself has stored the node by then. It aborts when the tree doesn't need the result any more: the nodes get loaded again, or the tree goes away.
- When the function fails, the tree emits `load-error` and collapses the node, unless it shows nodes from before. Expanding the node tries again.
- Until its nodes are loaded a node is expandable. `item-props` can say otherwise with `isExpandable`, and it can set `isLoading` itself.

#### Large trees

The tree only renders the nodes again that a change concerns. A few things keep that cheap:

- `item-props` is called once per node and can return computed properties:

  ```ts
  // calculated again for every node when `current` changes
  const itemProps = (node) => ({ isCurrent: unref(current) === node.id })
  // only the computed properties are calculated again, and only the nodes they change render
  const itemProps = (node) => ({ isCurrent: computed(() => unref(current) === node.id) })
  ```

  Composables that inject, like `useRoute`, belong into the setup of the component or into `item-props` itself, not into a computed property, as in any component.

- A node whose `item-props` state whether it `isExpandable` isn't asked for the nodes below it (`get-children`) until it gets expanded.
- A node is the same as before if it is the same object (`===`), and so is a value that `item-props` returns. A new list of the same nodes is no change. A new object for a node renders its item again and calls `item-props` for it again.
- For the same reason a change inside an object goes unnoticed, unless the object is reactive: hand out a new object for what changed.

::: component-api
