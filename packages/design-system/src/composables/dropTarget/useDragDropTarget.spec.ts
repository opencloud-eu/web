import { nextTick, ref } from 'vue'
import { getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import {
  type DragDropContext,
  type DragDropTarget,
  expandsOnDragOver,
  useDragDropTarget
} from './useDragDropTarget'

vi.mock('../../helpers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../helpers')>()),
  showElementTooltip: vi.fn(),
  hideElementTooltip: vi.fn()
}))

function createDragEvent(type: string) {
  return new Event(type, { bubbles: true, cancelable: true }) as DragEvent
}

describe('useDragDropTarget', () => {
  it('accepts and marks an allowed drag', async () => {
    const { drag, state } = getWrapper()

    const event = await drag('dragover')

    expect(event.defaultPrevented).toBe(true)
    expect(state().isDropTargetActive).toBe(true)
  })
  it('explains a drag that is not allowed, without accepting it', async () => {
    const { drag, state } = getWrapper({
      isAllowed: () => false,
      notAllowedMessage: () => 'No way'
    })

    const event = await drag('dragover')

    expect(event.defaultPrevented).toBe(false)
    expect(state().isDropTargetActive).toBe(false)
    expect(state().dropHint).toBe('No way')
  })
  it('stops explaining a refused drag that has no explanation anymore', async () => {
    let message = 'No way'
    const { drag, state } = getWrapper({ isAllowed: () => false, notAllowedMessage: () => message })
    await drag('dragover')

    message = ''
    await drag('dragover')

    expect(state().dropHint).toBe('')
  })
  it('resets when the drag leaves', async () => {
    const { drag, state } = getWrapper()
    await drag('dragover')

    await drag('dragleave')

    expect(state().isDropTargetActive).toBe(false)
  })
  it.each(['dragend', 'dragstart'])('resets on a %s anywhere', async (type) => {
    const { drag, state } = getWrapper()
    await drag('dragover')

    document.dispatchEvent(createDragEvent(type))
    await nextTick()

    expect(state().isDropTargetActive).toBe(false)
  })
  it('only listens on the document while there is something to reset', async () => {
    const addEventListener = vi.spyOn(document, 'addEventListener')
    const { drag } = getWrapper()
    expect(addEventListener).not.toHaveBeenCalled()

    await drag('dragover')

    expect(addEventListener).toHaveBeenCalledWith('dragend', expect.anything(), undefined)
  })
  it('hands an allowed drop to the handler with the context', async () => {
    const context = { expand: vi.fn() }
    const { drag, drop, state } = getWrapper({}, context)
    await drag('dragover')

    const event = await drag('drop')

    expect(drop.handler).toHaveBeenCalledWith(event, context)
    expect(state().isDropTargetActive).toBe(false)
  })
  it('does not hand over a drop that is not allowed', async () => {
    const { drag, drop } = getWrapper({ isAllowed: () => false })

    const event = await drag('drop')

    expect(event.defaultPrevented).toBe(false)
    expect(drop.handler).not.toHaveBeenCalled()
  })
  it('has no listeners without a drop target', () => {
    const wrapper = getComposableWrapper(() =>
      useDragDropTarget({ drop: undefined, element: ref(document.createElement('div')) })
    )
    expect(wrapper.vm.dropListeners).toEqual({})
  })
})

describe('expandsOnDragOver', () => {
  const event = createDragEvent('dragover')

  // the hooks get called on the drop target, which can be an instance of a class
  class Target implements DragDropTarget {
    constructor(private readonly allowed: boolean) {}
    isAllowed() {
      return this.allowed
    }
    handler = vi.fn()
  }
  class ExpandingTarget extends Target {
    constructor(private readonly expands: boolean) {
      super(!expands)
    }
    expandsOnDragOver() {
      return this.expands
    }
  }

  it.each([true, false])('asks the drop target (expands: %s)', (expands) => {
    expect(expandsOnDragOver(new ExpandingTarget(expands), event)).toBe(expands)
  })
  it.each([true, false])('defaults to whether the drop is allowed (allowed: %s)', (allowed) => {
    expect(expandsOnDragOver(new Target(allowed), event)).toBe(allowed)
  })
})

function getWrapper(target: Partial<DragDropTarget> = {}, context?: DragDropContext) {
  const drop: DragDropTarget = { isAllowed: () => true, handler: vi.fn(), ...target }
  const wrapper = getComposableWrapper(
    () => useDragDropTarget({ drop, element: ref(document.createElement('div')), context }),
    { template: '<div v-on="dropListeners" />' }
  )

  async function drag(type: string) {
    const event = createDragEvent(type)
    wrapper.element.dispatchEvent(event)
    await nextTick()
    return event
  }

  function state() {
    return { isDropTargetActive: wrapper.vm.isDropTargetActive, dropHint: wrapper.vm.dropHint }
  }

  return { drag, drop, state }
}
