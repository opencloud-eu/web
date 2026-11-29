import { inject, InjectionKey, MaybeRefOrGetter, nextTick, provide, toValue } from 'vue'

export interface NavTreeItemControls {
  /** whether the item can have children, folders known to have no subfolders are end nodes */
  isParent: () => boolean
  isExpanded: () => boolean
  expand: () => void
  collapse: () => void
}

export interface NavTreeContext {
  /** registers the treeitem element of a node, so the keyboard can expand and collapse it */
  register: (item: HTMLElement, controls: NavTreeItemControls) => void
  unregister: (item: HTMLElement) => void
  /** gets called when the current location changed, it's the tab stop when tabbing into the tree */
  updateTabStop: () => void
}

interface NavTreeKeyContext {
  item: HTMLElement
  items: HTMLElement[]
  index: number
  itemControls: NavTreeItemControls
}

const navTreeKey: InjectionKey<NavTreeContext> = Symbol('navTree')

function getLevel(item: HTMLElement) {
  return Number(item.getAttribute('aria-level'))
}

/**
 * Keyboard support of a sidebar nav tree, following the navigation treeview pattern of the WAI-ARIA
 * authoring practices: the arrow keys, Home and End move between the visible items and expand or
 * collapse them, Enter follows the link. The tree is a single tab stop (roving tabindex): the item
 * focused last while the focus is in the tree, otherwise the current location or the first item.
 */
export function useNavTreeKeyboard({ tree }: { tree: MaybeRefOrGetter<HTMLElement | null> }) {
  const controls = new Map<HTMLElement, NavTreeItemControls>()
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

  function expandOrFocusFirstChild({ item, items, index, itemControls }: NavTreeKeyContext) {
    if (!itemControls.isParent()) {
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

  function collapseOrFocusParent({ item, itemControls }: NavTreeKeyContext) {
    if (itemControls.isParent() && itemControls.isExpanded()) {
      itemControls.collapse()
      return
    }
    focusItem(getParentItem(item))
  }

  const keyHandlers: Record<string, (context: NavTreeKeyContext) => void> = {
    ArrowDown: ({ items, index }) => focusItem(items[index + 1]),
    ArrowUp: ({ items, index }) => focusItem(items[index - 1]),
    Home: ({ items }) => focusItem(items[0]),
    End: ({ items }) => focusItem(items.at(-1)),
    ArrowRight: expandOrFocusFirstChild,
    ArrowLeft: collapseOrFocusParent
  }

  function onKeydown(event: KeyboardEvent) {
    // e.g. Alt+ArrowLeft navigates back
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return
    }
    const item = getItemOf(event)
    if (!item) {
      return
    }
    const handleKey = keyHandlers[event.key]
    if (!handleKey) {
      return
    }
    const items = getItems()
    handleKey({ item, items, index: items.indexOf(item), itemControls: controls.get(item) })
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

  provide(navTreeKey, {
    register(item, itemControls) {
      controls.set(item, itemControls)
      updateTabStop()
    },
    unregister(item) {
      controls.delete(item)
      // e.g. an ancestor got collapsed or moved away, the focus moves to the closest ancestor left,
      // otherwise to the closest item left (e.g. a space got removed) or the control of the tree
      if (item.contains(document.activeElement)) {
        const candidates = [...getAncestorItems(item), ...getNeighbourItems(item)]
        const treeControl = getTreeControl(item)
        // the tree only scrolls to where the focus goes for the keyboard. an item focused by the
        // mouse, e.g. a folder that got dragged away, leaves the tree where it is.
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

export function useNavTreeContext() {
  return inject(navTreeKey)
}
