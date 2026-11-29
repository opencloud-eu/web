import { MaybeRefOrGetter, toValue } from 'vue'
import { useEventListener, useRafFn } from '@vueuse/core'

/** how close to the top or bottom edge a drag starts to scroll the element */
export const dragAutoScrollZone = 56
const MIN_SPEED = 120
const MAX_SPEED = 900
// browsers report a drag that rests on an element at least every 550ms
const DRAG_TIMEOUT = 1000

/**
 * Scrolls a scrollable element while a drag rests near its top or bottom edge, so drop targets
 * outside of its visible part can be reached: the closer to the edge, the faster. Browsers only
 * do that in a narrow belt right at the edge.
 */
export function useDragAutoScroll({
  element
}: {
  element: MaybeRefOrGetter<HTMLElement | null | undefined>
}) {
  // pixels per second, negative scrolls up
  let speed = 0
  let lastDragTime = 0

  const { pause, resume } = useRafFn(
    ({ delta, timestamp }) => {
      const el = toValue(element)
      // the end of a drag can get missed, e.g. when its source got removed meanwhile
      if (!el || timestamp - lastDragTime > DRAG_TIMEOUT) {
        pause()
        return
      }
      el.scrollTop += (speed * delta) / 1000
    },
    { immediate: false }
  )

  // a drag can end without leaving the element (e.g. cancelled via Escape or dropped)
  useEventListener(document, ['dragend', 'drop'], pause)

  function getSpeed(distanceToEdge: number) {
    const depth = 1 - Math.max(distanceToEdge, 0) / dragAutoScrollZone
    return MIN_SPEED + (MAX_SPEED - MIN_SPEED) * depth
  }

  function onDragOver(event: DragEvent) {
    const { top, bottom } = (event.currentTarget as HTMLElement).getBoundingClientRect()
    const toTop = event.clientY - top
    const toBottom = bottom - event.clientY
    if (toTop >= dragAutoScrollZone && toBottom >= dragAutoScrollZone) {
      pause()
      return
    }
    speed = toTop < toBottom ? -getSpeed(toTop) : getSpeed(toBottom)
    lastDragTime = performance.now()
    resume()
  }

  // dragleave also fires when the drag moves on between the children of the element, and not
  // every browser tells where it went. the position does.
  function onDragLeave(event: DragEvent) {
    const { left, right, top, bottom } = (
      event.currentTarget as HTMLElement
    ).getBoundingClientRect()
    const isInside =
      event.clientX >= left &&
      event.clientX <= right &&
      event.clientY >= top &&
      event.clientY <= bottom
    if (!isInside) {
      pause()
    }
  }

  return {
    dragAutoScrollListeners: { dragenter: onDragOver, dragover: onDragOver, dragleave: onDragLeave }
  }
}
