import { computed, MaybeRefOrGetter, onBeforeUnmount, Ref, ref, toValue, unref, watch } from 'vue'
import { useTimeoutFn } from '@vueuse/core'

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
  /** whether the drag counts, no listeners without it */
  isAllowed: MaybeRefOrGetter<((event: DragEvent) => boolean) | undefined>
  isExpanded: Ref<boolean>
  expand: () => void
}) {
  const isDragOver = ref(false)
  const { start, stop } = useTimeoutFn(expand, dragOverExpandDelay, { immediate: false })

  watch(isDragOver, (isOver) => {
    stop()
    if (!isOver || unref(isExpanded)) {
      return
    }
    start()
  })

  // a drag can end without leaving the element (e.g. cancelled via Escape or dropped elsewhere)
  function stopListening() {
    document.removeEventListener('dragend', reset)
    document.removeEventListener('drop', reset)
  }

  function reset() {
    stopListening()
    isDragOver.value = false
  }

  function onDragOver(event: DragEvent) {
    const allowed = toValue(isAllowed)?.(event) === true
    if (allowed && !unref(isDragOver)) {
      document.addEventListener('dragend', reset)
      document.addEventListener('drop', reset)
    }
    if (!allowed) {
      stopListening()
    }
    isDragOver.value = allowed
  }

  function onDragLeave(event: DragEvent) {
    if ((event.currentTarget as HTMLElement).contains(event.relatedTarget as HTMLElement)) {
      return
    }
    reset()
  }

  const dragOverExpandListeners = computed(() => {
    if (!toValue(isAllowed)) {
      return {}
    }
    return { dragenter: onDragOver, dragover: onDragOver, dragleave: onDragLeave }
  })

  onBeforeUnmount(reset)

  return { dragOverExpandListeners }
}
