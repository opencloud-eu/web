---
title: OcTreeItem component
next: false
prev: false
---

# OcTreeItem component

## Description

The `OcTreeItem` component is an item of an [OcTree](./OcTree). It renders a row with a control to expand and collapse the item, followed by its content, and below that the group of its children.

The item doesn't keep any state. It gets told whether it's expanded, current or selected, and asks for changes via its events.

## Usage

### Links and selection

An item with a route (`to`) is a link. The one that links to the current location gets marked with `is-current`.

An item without a route can be selected with a click, Enter or Space. It emits `select`, and the selected one gets marked with `is-selected`.

### Children

The items below an item go into its `children` slot. They only get rendered while the item is expanded. An item that can't have children should set `is-expandable` to `false`. It isn't announced as collapsed then and doesn't show its control, while keeping the space of it so the items of a level stay aligned. While `is-loading` is set, the item shows a spinner, is marked as busy and the tree announces that it loads.

`has-toggle` decides about the control apart from that, e.g. to keep it for all items of a tree whether they have children or not.

### The row

Attributes and listeners of the component apply to its row, e.g. `draggable` and drag listeners to make it a drag source or a drop target. `is-highlighted` and `tooltip` mark and explain the row for a tree that handles drops itself, an item with a `drop` target does both on its own. The component exposes the element of its row as `row`.

## Examples

### Dropping onto items

An item with a `drop` target accepts drags. The target decides whether a drag may be dropped (`isAllowed`), gets the drop (`handler`) and can explain why a drag is refused (`notAllowedMessage`), which the item shows as a tooltip and the tree announces. The item takes care of the rest: it gets highlighted for an allowed drag and asks to be expanded when the drag rests on it. `expandsOnDragOver` decides about that apart from `isAllowed`, e.g. for an item that can't take the drop itself while one of its children can. An item that can't have children (`is-expandable` set to `false`) doesn't expand on drag over.

The handler gets a context with `expand` for a collapsed item, to show what got dropped into it. That also works for an item that couldn't have children before the drop.

What gets dragged is up to the drag source, e.g. another item of the tree made draggable via its attributes.

See the examples of [OcTree](./OcTree).

::: component-api
