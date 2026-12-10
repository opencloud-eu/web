import { MaybeRefOrGetter, onBeforeUnmount, toValue, watch } from 'vue'
import { TreeItemControls, useTreeContext } from './useTreeKeyboard'

/**
 * Registers the treeitem element of an item at its tree, which handles the keyboard for it. The
 * element differs between an item that is a link and one that isn't, the focus moves along.
 */
export function useTreeItem({
  element,
  isLink,
  controls
}: {
  element: MaybeRefOrGetter<HTMLElement | undefined>
  isLink: () => boolean
  controls: TreeItemControls
}) {
  const tree = useTreeContext()
  let registered: HTMLElement | null = null
  let hadFocus = false

  function unregister() {
    if (registered) {
      tree?.unregister(registered)
      registered = null
    }
  }

  watch(isLink, () => {
    hadFocus = !!registered && registered === document.activeElement
  })
  watch(
    () => toValue(element),
    (newElement) => {
      unregister()
      if (!newElement) {
        return
      }
      registered = newElement
      tree?.register(newElement, controls, { focus: hadFocus })
      hadFocus = false
    },
    { flush: 'post', immediate: true }
  )
  onBeforeUnmount(unregister)

  return tree
}
