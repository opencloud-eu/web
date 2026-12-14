import { inject, InjectionKey, MaybeRefOrGetter, nextTick, provide, toValue } from 'vue'

export interface TreeItemControls {
  /** whether the item can have children, items known to have none are end nodes */
  isExpandable: () => boolean
  isExpanded: () => boolean
  expand: () => void
  collapse: () => void
  /** selects the item, left out for items that are links */
  select?: () => void
}

export interface TreeItemsContext {
  /** registers the treeitem element of a node, so the keyboard can expand and collapse it */
  register: (item: HTMLElement, controls: TreeItemControls, options?: { focus?: boolean }) => void
  unregister: (item: HTMLElement) => void
  /** gets called when the current or selected item changed, it's the tab stop when tabbing into the tree */
  updateTabStop: () => void
}

interface TreeKeyContext {
  item: HTMLElement
  items: HTMLElement[]
  index: number
  itemControls: TreeItemControls
}

type TreeKeyHandler = (context: TreeKeyContext) => void

const treeItemsKey: InjectionKey<TreeItemsContext> = Symbol('ocTreeItems')

function getLevel(item: HTMLElement) {
  return Number(item.getAttribute('aria-level'))
}

/**
 * Keyboard support of a tree, following the treeview patterns of the WAI-ARIA authoring practices:
 * the arrow keys, Home and End move between the visible items and expand or collapse them, Enter
 * follows the link of an item or selects it, like Space. The tree is a single tab stop (roving
 * tabindex): the item focused last while the focus is in the tree, otherwise the current location,
 * the selected item or the first item.
 */
export function useTreeKeyboard({ tree }: { tree: MaybeRefOrGetter<HTMLElement | null> }) {
  const controls = new Map<HTMLElement, TreeItemControls>()
  let focusedItem: HTMLElement | null = null
  let isTabStopUpdateScheduled = false

  function getItems() {
    return Array.from(toValue(tree)?.querySelectorAll<HTMLElement>('[role="treeitem"]') || [])
  }

  // the item of the parent node, the group of a node sits in the list item of its parent
  function getParentItem(item: HTMLElement) {
    const parentItem = item
      .closest('[role="group"]')
      ?.closest('li')
      ?.querySelector<HTMLElement>('[role="treeitem"]')
    return parentItem && toValue(tree)?.contains(parentItem) ? parentItem : null
  }

  // the items after and before an item, closest first, without the ones below it
  function getNeighbourItems(item: HTMLElement) {
    const items = getItems()
    const index = items.indexOf(item)
    const group = item.closest('li')
    const following = items.slice(index + 1).filter((other) => !group?.contains(other))
    return [...following, ...items.slice(0, index).reverse()]
  }

  // the control that shows the tree of an item, e.g. the toggle of a nav item. starts at the item,
  // the tree might be on its way out already
  function getTreeControl(item: HTMLElement) {
    for (let el = item.parentElement; el; el = el.parentElement) {
      const control =
        el.id && document.querySelector<HTMLElement>(`[aria-controls="${CSS.escape(el.id)}"]`)
      if (control) {
        return control
      }
    }
    return null
  }

  function getAncestorItems(item: HTMLElement) {
    const ancestors: HTMLElement[] = []
    for (let parent = getParentItem(item); parent; parent = getParentItem(parent)) {
      ancestors.push(parent)
    }
    return ancestors
  }

  function setTabStop() {
    const items = getItems()
    const tabStop =
      (focusedItem && items.includes(focusedItem) && focusedItem) ||
      items.find((item) => item.getAttribute('aria-current') === 'location') ||
      items.find((item) => item.getAttribute('aria-selected') === 'true') ||
      items[0]
    items.forEach((item) => {
      item.tabIndex = item === tabStop ? 0 : -1
    })
  }

  // nodes register one after another, the tab stop gets updated once after them
  function updateTabStop() {
    if (isTabStopUpdateScheduled) {
      return
    }
    isTabStopUpdateScheduled = true
    nextTick(() => {
      isTabStopUpdateScheduled = false
      setTabStop()
    })
  }

  function focusItem(item: HTMLElement | null | undefined, options?: FocusOptions) {
    if (!item) {
      return
    }
    focusedItem = item
    setTabStop()
    item.focus(options)
  }

  function getItemOf(event: Event) {
    const item = (event.target as HTMLElement).closest?.<HTMLElement>('[role="treeitem"]')
    return item && controls.has(item) ? item : null
  }

  function expandOrFocusFirstChild({ item, items, index, itemControls }: TreeKeyContext) {
    if (!itemControls.isExpandable()) {
      return
    }
    if (!itemControls.isExpanded()) {
      itemControls.expand()
      return
    }
    const firstChild = items[index + 1]
    if (firstChild && getLevel(firstChild) > getLevel(item)) {
      focusItem(firstChild)
    }
  }

  function collapseOrFocusParent({ item, itemControls }: TreeKeyContext) {
    if (itemControls.isExpandable() && itemControls.isExpanded()) {
      itemControls.collapse()
      return
    }
    focusItem(getParentItem(item))
  }

  function selectItem({ itemControls }: TreeKeyContext) {
    itemControls.select?.()
  }

  // the browser only follows a link on Enter, Space would scroll the page
  function selectOrFollowItem({ item, itemControls }: TreeKeyContext) {
    if (itemControls.select) {
      itemControls.select()
      return
    }
    item.click()
  }

  const keyHandlers: Record<string, TreeKeyHandler> = {
    ArrowDown: ({ items, index }) => focusItem(items[index + 1]),
    ArrowUp: ({ items, index }) => focusItem(items[index - 1]),
    Home: ({ items }) => focusItem(items[0]),
    End: ({ items }) => focusItem(items.at(-1)),
    ArrowRight: expandOrFocusFirstChild,
    ArrowLeft: collapseOrFocusParent,
    Enter: selectItem,
    ' ': selectOrFollowItem
  }

  function onKeydown(event: KeyboardEvent) {
    // e.g. Alt+ArrowLeft navigates back
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return
    }
    const item = getItemOf(event)
    // keys pressed within the content of an item belong to that content, e.g. an input
    if (!item || event.target !== item) {
      return
    }
    const handleKey = keyHandlers[event.key]
    const itemControls = controls.get(item)
    // Enter on a link is left to the browser, which follows it
    if (!handleKey || (event.key === 'Enter' && !itemControls.select)) {
      return
    }
    const items = getItems()
    handleKey({ item, items, index: items.indexOf(item), itemControls })
    event.preventDefault()
  }

  function onFocusin(event: FocusEvent) {
    const item = getItemOf(event)
    if (!item) {
      return
    }
    focusedItem = item
    setTabStop()
  }

  // tabbing back into the tree lands on the current location again
  function onFocusout(event: FocusEvent) {
    if (toValue(tree)?.contains(event.relatedTarget as Node)) {
      return
    }
    focusedItem = null
    updateTabStop()
  }

  provideTreeItems({
    register(item, itemControls, { focus = false } = {}) {
      controls.set(item, itemControls)
      if (focus) {
        // it only can be focused as the tab stop
        focusItem(item)
        return
      }
      updateTabStop()
    },
    unregister(item) {
      controls.delete(item)
      // e.g. an ancestor got collapsed or moved away, the focus moves to the closest ancestor left,
      // otherwise to the closest item left (e.g. a top level item got removed) or the control of the tree
      if (item.contains(document.activeElement)) {
        const candidates = [...getAncestorItems(item), ...getNeighbourItems(item)]
        const treeControl = getTreeControl(item)
        // the tree only scrolls to where the focus goes for the keyboard. an item focused by the
        // mouse, e.g. one that got dragged away, leaves the tree where it is.
        const preventScroll = !document.activeElement.matches(':focus-visible')
        nextTick(() => {
          const candidate = candidates.find((other) => other.isConnected)
          if (candidate) {
            focusItem(candidate, { preventScroll })
            return
          }
          treeControl?.focus()
        })
      }
      if (item === focusedItem) {
        focusedItem = null
      }
      updateTabStop()
    },
    updateTabStop
  })

  return { onKeydown, onFocusin, onFocusout }
}

/** the items of a tree register with it, so it can move between them with the keyboard */
function provideTreeItems(items: TreeItemsContext) {
  provide(treeItemsKey, items)
}

export function useTreeItems() {
  return inject(treeItemsKey, undefined)
}
