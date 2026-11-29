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
import { hideElementTooltip, showElementTooltip } from '@opencloud-eu/design-system/helpers'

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
}

/**
 * Makes an element a drop target via an optional drop target hook: highlights it for allowed
 * drags and explains via tooltip why other drags can't be dropped.
 */
export function useDragDropTarget({
  drop,
  element,
  exclude = undefined,
  context = undefined
}: {
  drop: MaybeRefOrGetter<DragDropTarget | undefined>
  /** the element that shows the tooltip */
  element: Ref<HTMLElement>
  /** a part of the element that is no part of the drop target, e.g. with drop targets of its own */
  exclude?: MaybeRefOrGetter<HTMLElement | null | undefined>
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

  // a drag can end without leaving the element (e.g. cancelled via Escape), dragend fires at the
  // drag source and bubbles up to the document. a new drag can also start without leaving it.
  function listenForDragEnd() {
    document.addEventListener('dragend', resetDropState)
    document.addEventListener('dragstart', resetDropState)
  }

  function resetDropState() {
    document.removeEventListener('dragend', resetDropState)
    document.removeEventListener('dragstart', resetDropState)
    isDropTargetActive.value = false
    hideDropHint()
  }

  function isExcluded(event: DragEvent) {
    return !!toValue(exclude)?.contains(event.target as Node)
  }

  function onDragOver(event: DragEvent) {
    if (isExcluded(event)) {
      resetDropState()
      return
    }
    const dropHook = toValue(drop)
    if (!dropHook.isAllowed(event)) {
      // the hook can refuse a drag it allowed before (e.g. depending on modifier keys)
      isDropTargetActive.value = false
      const message = dropHook.notAllowedMessage?.(event)
      if (message) {
        listenForDragEnd()
        showDropHint(message)
      }
      return
    }
    hideDropHint()
    // allows the drop, otherwise the browser shows the "not allowed" cursor
    event.preventDefault()
    listenForDragEnd()
    isDropTargetActive.value = true
  }

  function onDragLeave(event: DragEvent) {
    if ((event.currentTarget as HTMLElement).contains(event.relatedTarget as HTMLElement)) {
      return
    }
    resetDropState()
  }

  function onDrop(event: DragEvent) {
    resetDropState()
    if (isExcluded(event)) {
      return
    }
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
