import { MaybeRefOrGetter, onBeforeUnmount, toValue } from 'vue'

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
  let frame: number | null = null
  let lastTime: number | null = null
  let lastDragTime = 0

  function scroll(time: number) {
    const el = toValue(element)
    // the end of a drag can get missed, e.g. when its source got removed meanwhile
    if (!el || !speed || time - lastDragTime > DRAG_TIMEOUT) {
      stop()
      return
    }
    el.scrollTop += (speed * (time - (lastTime ?? time))) / 1000
    lastTime = time
    frame = requestAnimationFrame(scroll)
  }

  // a drag can end without leaving the element (e.g. cancelled via Escape or dropped)
  function stop() {
    document.removeEventListener('dragend', stop)
    document.removeEventListener('drop', stop)
    if (frame !== null) {
      cancelAnimationFrame(frame)
    }
    speed = 0
    frame = null
    lastTime = null
  }

  function getSpeed(distanceToEdge: number) {
    const depth = 1 - Math.max(distanceToEdge, 0) / dragAutoScrollZone
    return MIN_SPEED + (MAX_SPEED - MIN_SPEED) * depth
  }

  function onDragOver(event: DragEvent) {
    const { top, bottom } = (event.currentTarget as HTMLElement).getBoundingClientRect()
    const toTop = event.clientY - top
    const toBottom = bottom - event.clientY
    if (toTop >= dragAutoScrollZone && toBottom >= dragAutoScrollZone) {
      stop()
      return
    }
    speed = toTop < toBottom ? -getSpeed(toTop) : getSpeed(toBottom)
    lastDragTime = performance.now()
    if (frame === null) {
      document.addEventListener('dragend', stop)
      document.addEventListener('drop', stop)
      frame = requestAnimationFrame(scroll)
    }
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
      stop()
    }
  }

  onBeforeUnmount(stop)

  return {
    dragAutoScrollListeners: { dragenter: onDragOver, dragover: onDragOver, dragleave: onDragLeave }
  }
}
