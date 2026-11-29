import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import {
  DragDropContext,
  DragDropTarget,
  useDragDropTarget
} from '../../../../src/composables/dropTarget'

function createDragEvent(type: string) {
  return new Event(type, { bubbles: true, cancelable: true }) as DragEvent
}

function getDropTarget({ isAllowed = true, notAllowedMessage = '' } = {}) {
  return {
    isAllowed: vi.fn(() => isAllowed),
    handler: vi.fn(),
    notAllowedMessage: vi.fn(() => notAllowedMessage)
  }
}

describe('useDragDropTarget', () => {
  it('accepts and marks allowed drags', () => {
    const { element, state } = getWrapper(getDropTarget())
    const event = createDragEvent('dragover')
    element().dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
    expect(state.isDropTargetActive.value).toBe(true)
  })
  it('neither accepts nor marks drags that are not allowed, but explains why', async () => {
    const { element, state } = getWrapper(
      getDropTarget({ isAllowed: false, notAllowedMessage: 'No' })
    )
    const event = createDragEvent('dragover')
    element().dispatchEvent(event)
    await flushPromises()

    expect(event.defaultPrevented).toBe(false)
    expect(state.isDropTargetActive.value).toBe(false)
    expect(state.dropHint.value).toBe('No')
  })
  it('shows no hint without a message, e.g. for external drags', async () => {
    const { element, state } = getWrapper(getDropTarget({ isAllowed: false }))
    element().dispatchEvent(createDragEvent('dragover'))
    await flushPromises()
    expect(state.dropHint.value).toBe('')
  })
  it('calls the handler on an allowed drop and resets the state', () => {
    const drop = getDropTarget()
    const { element, state } = getWrapper(drop)
    element().dispatchEvent(createDragEvent('dragover'))
    const event = createDragEvent('drop')
    element().dispatchEvent(event)

    expect(drop.handler).toHaveBeenCalledWith(event, undefined)
    expect(state.isDropTargetActive.value).toBe(false)
  })
  it('passes what the element offers to the handler, e.g. expanding it', () => {
    const drop = getDropTarget()
    const context = { expand: vi.fn() }
    const { element } = getWrapper(drop, context)
    const event = createDragEvent('drop')
    element().dispatchEvent(event)

    expect(drop.handler).toHaveBeenCalledWith(event, context)
  })
  it('does not call the handler on a drop that is not allowed', () => {
    const drop = getDropTarget({ isAllowed: false })
    const { element } = getWrapper(drop)
    element().dispatchEvent(createDragEvent('drop'))
    expect(drop.handler).not.toHaveBeenCalled()
  })
  it.each(['dragend', 'dragstart'])('resets the state on a %s anywhere', (type) => {
    const { element, state } = getWrapper(getDropTarget())
    element().dispatchEvent(createDragEvent('dragover'))

    document.dispatchEvent(createDragEvent(type))

    expect(state.isDropTargetActive.value).toBe(false)
  })
  it('resets the state when the drag leaves the element', () => {
    const { element, state } = getWrapper(getDropTarget())
    element().dispatchEvent(createDragEvent('dragover'))
    element().dispatchEvent(createDragEvent('dragleave'))
    expect(state.isDropTargetActive.value).toBe(false)
  })
  it('ignores drags over an excluded part of the element', () => {
    const drop = getDropTarget()
    let state: ReturnType<typeof useDragDropTarget>
    const wrapper = getComposableWrapper(
      () => {
        const el = ref<HTMLElement>()
        const excluded = ref<HTMLElement>()
        state = useDragDropTarget({ drop: () => drop, element: el, exclude: excluded })
        return { el, excluded, dropListeners: state.dropListeners }
      },
      { template: '<div ref="el" v-on="dropListeners"><span ref="excluded" /></div>' }
    )
    const excluded = wrapper.find('span').element
    const dragover = createDragEvent('dragover')
    excluded.dispatchEvent(dragover)
    excluded.dispatchEvent(createDragEvent('drop'))

    expect(dragover.defaultPrevented).toBe(false)
    expect(state.isDropTargetActive.value).toBe(false)
    expect(drop.handler).not.toHaveBeenCalled()
  })
  it('is no drop target without a hook', () => {
    const { element } = getWrapper(undefined)
    const event = createDragEvent('dragover')
    element().dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
  })
})

function getWrapper(drop: DragDropTarget | undefined, context?: DragDropContext) {
  let state: ReturnType<typeof useDragDropTarget>
  const wrapper = getComposableWrapper(
    () => {
      const el = ref<HTMLElement>()
      state = useDragDropTarget({ drop: () => drop, element: el, context: () => context })
      return { el, dropListeners: state.dropListeners }
    },
    { template: '<div ref="el" v-on="dropListeners" />' }
  )
  return { element: () => wrapper.element as HTMLElement, state }
}
