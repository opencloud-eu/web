import { isRef, nextTick, type Ref, ref } from 'vue'
import { getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { dragOverExpandDelay, useDragOverExpand } from './useDragOverExpand'

function createDragEvent(type: string) {
  return new Event(type, { bubbles: true, cancelable: true }) as DragEvent
}

describe('useDragOverExpand', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('expands a collapsed element once an allowed drag rested on it long enough, without accepting it', async () => {
    const { dragOver, expand } = getWrapper()
    const event = await dragOver()

    vi.advanceTimersByTime(dragOverExpandDelay - 1)
    expect(expand).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(expand).toHaveBeenCalledOnce()
    expect(event.defaultPrevented).toBe(false)
  })
  it('does not expand when the drag leaves before the delay', async () => {
    const { element, dragOver, expand } = getWrapper()
    await dragOver()
    vi.advanceTimersByTime(dragOverExpandDelay / 2)

    element().dispatchEvent(createDragEvent('dragleave'))
    await nextTick()
    vi.advanceTimersByTime(dragOverExpandDelay)

    expect(expand).not.toHaveBeenCalled()
  })
  it.each(['dragend', 'drop'])('does not expand after a %s anywhere', async (type) => {
    const { dragOver, expand } = getWrapper()
    await dragOver()

    document.dispatchEvent(createDragEvent(type))
    await nextTick()
    vi.advanceTimersByTime(dragOverExpandDelay)

    expect(expand).not.toHaveBeenCalled()
  })
  it('does not expand for drags that are not allowed', async () => {
    const { dragOver, expand } = getWrapper({ isAllowed: () => false })
    await dragOver()
    vi.advanceTimersByTime(dragOverExpandDelay)
    expect(expand).not.toHaveBeenCalled()
  })
  it('expands an element again that got collapsed while the drag rests on it', async () => {
    const isExpanded = ref(true)
    const { dragOver, expand } = getWrapper({ isExpanded })
    await dragOver()

    isExpanded.value = false
    await nextTick()
    vi.advanceTimersByTime(dragOverExpandDelay)

    expect(expand).toHaveBeenCalledOnce()
  })
  it('does not expand an expanded element', async () => {
    const { dragOver, expand } = getWrapper({ isExpanded: true })
    await dragOver()
    vi.advanceTimersByTime(dragOverExpandDelay)
    expect(expand).not.toHaveBeenCalled()
  })
})

function getWrapper({
  isAllowed = () => true,
  isExpanded = false
}: { isAllowed?: (event: DragEvent) => boolean; isExpanded?: boolean | Ref<boolean> } = {}) {
  const expand = vi.fn()
  const wrapper = getComposableWrapper(
    () =>
      useDragOverExpand({
        isAllowed,
        isExpanded: isRef(isExpanded) ? isExpanded : ref(isExpanded),
        expand
      }),
    { template: '<div v-on="dragOverExpandListeners" />' }
  )
  const element = () => wrapper.element as HTMLElement

  async function dragOver() {
    const event = createDragEvent('dragover')
    element().dispatchEvent(event)
    await nextTick()
    return event
  }

  return { element, dragOver, expand }
}
