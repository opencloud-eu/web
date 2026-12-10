import { Ref, ref, unref, watch } from 'vue'
import { useEventListener, useTimeoutFn } from '@vueuse/core'

/** how long an allowed drag has to rest on a collapsed element before it expands */
export const dragOverExpandDelay = 800

/**
 * Expands a collapsed element (e.g. a tree node or a nav item with expandable content) while an
 * allowed drag rests on it, so the dragged content can reach what's inside. Leaving it before the
 * delay cancels it. The element is no drop target by this: nothing gets accepted, highlighted or
 * explained.
 */
export function useDragOverExpand({
  isAllowed,
  isExpanded,
  expand
}: {
  /** whether the drag counts */
  isAllowed: (event: DragEvent) => boolean
  isExpanded: Ref<boolean>
  expand: () => void
}) {
  const isDragOver = ref(false)
  const { start, stop } = useTimeoutFn(expand, dragOverExpandDelay, { immediate: false })

  // also when it gets collapsed while the drag rests on it
  watch([isDragOver, isExpanded], ([isOver]) => {
    stop()
    if (!isOver || unref(isExpanded)) {
      return
    }
    start()
  })

  function reset() {
    isDragOver.value = false
  }

  // a drag can end without leaving the element (e.g. cancelled via Escape or dropped elsewhere)
  useEventListener(() => (unref(isDragOver) ? document : null), ['dragend', 'drop'], reset)

  function onDragOver(event: DragEvent) {
    isDragOver.value = isAllowed(event)
  }

  function onDragLeave(event: DragEvent) {
    if ((event.currentTarget as HTMLElement).contains(event.relatedTarget as HTMLElement)) {
      return
    }
    reset()
  }

  const dragOverExpandListeners = {
    dragenter: onDragOver,
    dragover: onDragOver,
    dragleave: onDragLeave
  }

  return { dragOverExpandListeners }
}
