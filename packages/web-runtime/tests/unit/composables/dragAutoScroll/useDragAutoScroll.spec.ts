import { getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { dragAutoScrollZone, useDragAutoScroll } from '../../../../src/composables/dragAutoScroll'

const frameMs = 100

function dispatchDrag(target: EventTarget, type: string, clientY = 0) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clientX', { value: 50 })
  Object.defineProperty(event, 'clientY', { value: clientY })
  target.dispatchEvent(event)
}

describe('useDragAutoScroll', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('scrolls down while a drag rests near the bottom edge', () => {
    const { element } = getWrapper()
    dispatchDrag(element, 'dragover', 390)
    vi.advanceTimersByTime(frameMs * 3)
    expect(element.scrollTop).toBeGreaterThan(0)
  })
  it('scrolls up while a drag rests near the top edge', () => {
    const { element } = getWrapper({ scrollTop: 500 })
    dispatchDrag(element, 'dragover', 10)
    vi.advanceTimersByTime(frameMs * 3)
    expect(element.scrollTop).toBeLessThan(500)
  })
  it('scrolls faster the closer the drag is to the edge', () => {
    const atTheEdge = getWrapper()
    dispatchDrag(atTheEdge.element, 'dragover', 399)
    const inTheZone = getWrapper()
    dispatchDrag(inTheZone.element, 'dragover', 400 - dragAutoScrollZone + 5)
    vi.advanceTimersByTime(frameMs * 3)
    expect(atTheEdge.element.scrollTop).toBeGreaterThan(inTheZone.element.scrollTop)
    expect(inTheZone.element.scrollTop).toBeGreaterThan(0)
  })
  it('keeps scrolling while the drag moves on between the children of the element', () => {
    const { element } = getWrapper()
    dispatchDrag(element, 'dragover', 390)
    dispatchDrag(element, 'dragleave', 390)
    vi.advanceTimersByTime(frameMs * 3)
    expect(element.scrollTop).toBeGreaterThan(0)
  })
  it('stops scrolling when the drag does not get reported anymore, e.g. its end got missed', () => {
    const { element } = getWrapper()
    dispatchDrag(element, 'dragover', 390)
    vi.advanceTimersByTime(1500)

    const scrollTop = element.scrollTop
    vi.advanceTimersByTime(frameMs * 3)

    expect(scrollTop).toBeGreaterThan(0)
    expect(element.scrollTop).toBe(scrollTop)
  })
  it('does not scroll while the drag is away from the edges', () => {
    const { element } = getWrapper({ scrollTop: 100 })
    dispatchDrag(element, 'dragover', 200)
    vi.advanceTimersByTime(frameMs * 3)
    expect(element.scrollTop).toBe(100)
  })
  it.each([
    {
      name: 'the drag moves away from the edge',
      stop: (el: HTMLElement) => dispatchDrag(el, 'dragover', 200)
    },
    {
      name: 'the drag leaves the element',
      stop: (el: HTMLElement) => dispatchDrag(el, 'dragleave', 450)
    },
    { name: 'the drag ends', stop: () => dispatchDrag(document, 'dragend') },
    { name: 'the drag gets dropped', stop: () => dispatchDrag(document, 'drop') }
  ])('stops scrolling when $name', ({ stop }) => {
    const { element } = getWrapper()
    dispatchDrag(element, 'dragover', 390)
    vi.advanceTimersByTime(frameMs * 3)

    stop(element)
    const scrollTop = element.scrollTop
    vi.advanceTimersByTime(frameMs * 3)

    expect(element.scrollTop).toBe(scrollTop)
  })
})

function getWrapper({ scrollTop = 0 } = {}) {
  const wrapper = getComposableWrapper(
    () => useDragAutoScroll({ element: (): HTMLElement => wrapper.element }),
    { template: '<div v-on="dragAutoScrollListeners" />' }
  )
  const element = wrapper.element as HTMLElement
  element.getBoundingClientRect = () => ({ left: 0, right: 100, top: 0, bottom: 400 }) as DOMRect
  element.scrollTop = scrollTop
  return { element }
}
