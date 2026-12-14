import {
  computed,
  MaybeRefOrGetter,
  nextTick,
  onBeforeUnmount,
  Ref,
  ref,
  toValue,
  unref
} from 'vue'
import { useEventListener } from '@vueuse/core'
import { hideElementTooltip, showElementTooltip } from '../../helpers'
import { isLeavingElement } from './isLeavingElement'

/** what the element offers to the handler of a drop */
export interface DragDropContext {
  /** expands the collapsed content of the element, e.g. to show what got dropped into it */
  expand?: () => void
}

/** decides about and handles drops onto an element, e.g. of resources dragged out of a resource view */
export interface DragDropTarget {
  /** whether the dragged content may be dropped, gets called while dragging over the element */
  isAllowed: (event: DragEvent) => boolean
  handler: (event: DragEvent, context?: DragDropContext) => void
  /**
   * explains why the dragged content can't be dropped, shown while dragging it over the element.
   * an empty message shows nothing, e.g. for drags the target doesn't handle at all
   */
  notAllowedMessage?: (event: DragEvent) => string
  /**
   * whether a drag resting on the element expands it, for elements that do so (e.g. the items of a
   * tree). defaults to `isAllowed`
   */
  expandsOnDragOver?: (event: DragEvent) => boolean
}

/** whether a drag resting on the element of the drop target expands it, see `expandsOnDragOver` */
export function expandsOnDragOver(drop: DragDropTarget, event: DragEvent) {
  return drop.expandsOnDragOver ? drop.expandsOnDragOver(event) : drop.isAllowed(event)
}

/**
 * Makes an element a drop target via an optional drop target hook: highlights it for allowed
 * drags and explains via tooltip why other drags can't be dropped.
 */
export function useDragDropTarget({
  drop,
  element,
  context
}: {
  drop: MaybeRefOrGetter<DragDropTarget | undefined>
  /** the element that shows the tooltip */
  element: Ref<HTMLElement>
  /** what the element offers to the handler of a drop */
  context?: MaybeRefOrGetter<DragDropContext | undefined>
}) {
  const isDropTargetActive = ref(false)
  // explains why a drag can't be dropped, hover tooltips don't work while dragging
  const dropHint = ref('')

  async function showDropHint(message: string) {
    if (unref(dropHint) === message) {
      return
    }
    dropHint.value = message
    // the tooltip directive picks up the new text on the next render
    await nextTick()
    showElementTooltip(unref(element))
  }

  function hideDropHint() {
    if (!unref(dropHint)) {
      return
    }
    hideElementTooltip(unref(element))
    dropHint.value = ''
  }

  function resetDropState() {
    isDropTargetActive.value = false
    hideDropHint()
  }

  // a drag can end without leaving the element (e.g. cancelled via Escape), dragend fires at the
  // drag source and bubbles up to the document. a new drag can also start without leaving it.
  // only listens while there is something to reset, a tree has a lot of drop targets
  useEventListener(
    () => (unref(isDropTargetActive) || unref(dropHint) ? document : null),
    ['dragend', 'dragstart'],
    resetDropState
  )

  function onDragOver(event: DragEvent) {
    const dropHook = toValue(drop)
    if (!dropHook.isAllowed(event)) {
      // the hook can refuse a drag it allowed before (e.g. depending on modifier keys)
      isDropTargetActive.value = false
      const message = dropHook.notAllowedMessage?.(event)
      if (message) {
        showDropHint(message)
      } else {
        hideDropHint()
      }
      return
    }
    hideDropHint()
    // allows the drop, otherwise the browser shows the "not allowed" cursor
    event.preventDefault()
    isDropTargetActive.value = true
  }

  function onDragLeave(event: DragEvent) {
    if (!isLeavingElement(event)) {
      return
    }
    resetDropState()
  }

  function onDrop(event: DragEvent) {
    resetDropState()
    const dropHook = toValue(drop)
    if (!dropHook.isAllowed(event)) {
      return
    }
    event.preventDefault()
    dropHook.handler(event, toValue(context))
  }

  const dropListeners = computed(() => {
    if (!toValue(drop)) {
      return {}
    }
    return { dragenter: onDragOver, dragover: onDragOver, dragleave: onDragLeave, drop: onDrop }
  })

  onBeforeUnmount(resetDropState)

  return { isDropTargetActive, dropHint, dropListeners }
}
