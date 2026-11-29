import { ref } from 'vue'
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

// the drop target itself is covered by the specs of the components that use it, e.g. SidebarNavItem
describe('useDragDropTarget', () => {
  it('passes what the element offers to the handler, e.g. expanding it', () => {
    const drop = getDropTarget()
    const context = { expand: vi.fn() }
    const { element } = getWrapper(drop, context)
    const event = createDragEvent('drop')
    element().dispatchEvent(event)

    expect(drop.handler).toHaveBeenCalledWith(event, context)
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
