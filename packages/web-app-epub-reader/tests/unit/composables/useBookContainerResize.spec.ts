import { Location } from 'epubjs'
import { nextTick, shallowRef } from 'vue'
import { useBookContainerResize } from '../../../src/composables/useBookContainerResize'
import { createLocation, createRenditionMock, mountComposable } from '../mocks'

class ResizeObserverMock {
  static instances: ResizeObserverMock[] = []
  elements = new Set<Element>()
  constructor(public callback: ResizeObserverCallback) {
    ResizeObserverMock.instances.push(this)
  }
  observe(element: Element) {
    this.elements.add(element)
  }
  unobserve(element: Element) {
    this.elements.delete(element)
  }
  disconnect() {
    this.elements.clear()
  }
}

function resizeElement(element: Element) {
  for (const observer of ResizeObserverMock.instances) {
    if (observer.elements.has(element)) {
      observer.callback([], observer as unknown as ResizeObserver)
    }
  }
}

function setup() {
  const rendition = shallowRef(createRenditionMock() as any)
  const location = shallowRef<Location | undefined>()
  const container = shallowRef(document.createElement('div'))
  const { wrapper } = mountComposable(() =>
    useBookContainerResize({ rendition, location, container })
  )
  return { rendition, location, container, wrapper }
}

describe('useBookContainerResize', () => {
  beforeEach(() => {
    ResizeObserverMock.instances = []
    vi.stubGlobal('ResizeObserver', ResizeObserverMock)
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('relayouts the book on container resizes only once the first page is displayed', async () => {
    const { rendition, location, container } = setup()
    await nextTick()
    resizeElement(container.value)
    expect(rendition.value.resize).not.toHaveBeenCalled()

    location.value = createLocation()
    await nextTick()
    resizeElement(container.value)

    expect(rendition.value.resize).toHaveBeenCalledTimes(1)
    expect(rendition.value.resize).toHaveBeenCalledWith(undefined, undefined)
  })

  it('relayouts the book right away and throttles further resizes', async () => {
    const { rendition, location, container } = setup()
    location.value = createLocation()
    await nextTick()

    resizeElement(container.value)
    expect(rendition.value.resize).toHaveBeenCalledTimes(1)

    resizeElement(container.value)
    expect(rendition.value.resize).toHaveBeenCalledTimes(1)

    vi.runAllTimers()
    expect(rendition.value.resize).toHaveBeenCalledTimes(2)
  })

  it('stops relayouting and drops a pending relayout when the location goes away', async () => {
    const { rendition, location, container } = setup()
    location.value = createLocation()
    await nextTick()
    resizeElement(container.value)
    resizeElement(container.value)

    location.value = undefined
    await nextTick()
    vi.runAllTimers()
    resizeElement(container.value)
    vi.runAllTimers()

    expect(rendition.value.resize).toHaveBeenCalledTimes(1)
  })

  it('drops a pending relayout on unmount', async () => {
    const { rendition, location, container, wrapper } = setup()
    location.value = createLocation()
    await nextTick()
    resizeElement(container.value)
    resizeElement(container.value)

    wrapper.unmount()
    vi.runAllTimers()

    expect(rendition.value.resize).toHaveBeenCalledTimes(1)
  })
})
