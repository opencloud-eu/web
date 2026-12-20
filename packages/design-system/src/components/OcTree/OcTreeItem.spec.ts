import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { RouterLinkStub } from '@vue/test-utils'
import { dragOverExpandDelay, type DragDropTarget } from '../../composables'
import OcTreeItem, { type Props } from './OcTreeItem.vue'

const selectors = {
  row: '.oc-tree-item-row',
  toggle: '.oc-tree-item-toggle',
  item: '[role="treeitem"]',
  group: '[role="group"]'
}

function getWrapper({
  props = {},
  attrs = {},
  children = undefined
}: { props?: Partial<Props>; attrs?: Record<string, unknown>; children?: string } = {}) {
  return mount(OcTreeItem, {
    props: { level: 0, ...props },
    attrs,
    slots: { default: 'name', ...(children && { children }) },
    global: { plugins: defaultPlugins(), stubs: { RouterLink: RouterLinkStub } }
  })
}

describe('OcTreeItem', () => {
  it('renders its content in a treeitem with its position in the tree', () => {
    const wrapper = getWrapper({ props: { level: 2, posinset: 3, setsize: 5 } })
    const item = wrapper.find(selectors.item)
    expect(item.text()).toBe('name')
    expect(item.attributes()).toMatchObject({
      'aria-level': '3',
      'aria-posinset': '3',
      'aria-setsize': '5'
    })
  })
  it('indents the row by its level', () => {
    const wrapper = getWrapper({ props: { level: 1 } })
    expect(wrapper.find(selectors.row).attributes('style')).toContain('min(28px')
  })
  it('tells its indentation to what is drawn in its row', () => {
    const wrapper = getWrapper({ props: { level: 1 } })
    const { style } = wrapper.find(selectors.row).element as HTMLElement
    expect(style.getPropertyValue('--oc-tree-item-indent')).toContain('min(28px')
    expect(style.paddingInlineStart).toBe('var(--oc-tree-item-indent)')
  })
  it('applies attributes and listeners to the row and exposes it', async () => {
    const onDragstart = vi.fn()
    const wrapper = getWrapper({ attrs: { draggable: 'true', class: 'custom', onDragstart } })
    const row = wrapper.find(selectors.row)

    await row.trigger('dragstart')

    expect(row.attributes('draggable')).toBe('true')
    expect(row.classes()).toContain('custom')
    expect(wrapper.classes()).not.toContain('custom')
    expect(onDragstart).toHaveBeenCalled()
    expect(wrapper.vm.row).toBe(row.element)
  })

  describe('expanding', () => {
    it('announces whether it is expanded, only if it can have children', async () => {
      const wrapper = getWrapper()
      expect(wrapper.find(selectors.item).attributes('aria-expanded')).toBe('false')

      await wrapper.setProps({ isExpanded: true })
      expect(wrapper.find(selectors.item).attributes('aria-expanded')).toBe('true')

      await wrapper.setProps({ isExpandable: false })
      expect(wrapper.find(selectors.item).attributes('aria-expanded')).toBeUndefined()
    })
    it('asks to be expanded or collapsed via its toggle', async () => {
      const wrapper = getWrapper()
      await wrapper.find(selectors.toggle).trigger('click')
      expect(wrapper.emitted('expand')).toHaveLength(1)

      await wrapper.setProps({ isExpanded: true })
      await wrapper.find(selectors.toggle).trigger('click')
      expect(wrapper.emitted('collapse')).toHaveLength(1)
    })
    it('shows its children in a group it owns, only while expanded', async () => {
      const wrapper = getWrapper({ children: '<li class="child" />' })
      expect(wrapper.find(selectors.group).exists()).toBe(false)
      expect(wrapper.find(selectors.item).attributes('aria-owns')).toBeUndefined()

      await wrapper.setProps({ isExpanded: true })
      const group = wrapper.find(selectors.group)
      expect(group.find('.child').exists()).toBe(true)
      expect(wrapper.find(selectors.item).attributes('aria-owns')).toBe(group.attributes('id'))
    })
    it('renders no group without children', () => {
      const wrapper = getWrapper({ props: { isExpanded: true } })
      expect(wrapper.find(selectors.group).exists()).toBe(false)
    })
    it('shows a spinner in its toggle while loading', async () => {
      const wrapper = getWrapper()
      expect(wrapper.find('.oc-spinner').exists()).toBe(false)

      await wrapper.setProps({ isLoading: true })
      expect(wrapper.find('.oc-spinner').exists()).toBe(true)
    })
    it('marks the item as busy while loading', async () => {
      const wrapper = getWrapper()
      expect(wrapper.find(selectors.item).attributes('aria-busy')).toBeUndefined()

      await wrapper.setProps({ isLoading: true })
      expect(wrapper.find(selectors.item).attributes('aria-busy')).toBe('true')
    })
    it('hides its toggle if it can not have children, keeping its space', async () => {
      const wrapper = getWrapper()
      expect(wrapper.find(selectors.toggle).classes()).not.toContain('invisible')

      await wrapper.setProps({ isExpandable: false })
      expect(wrapper.find(selectors.toggle).exists()).toBe(true)
      expect(wrapper.find(selectors.toggle).classes()).toContain('invisible')
    })
    it.each([
      { isExpandable: false, hasToggle: true, isHidden: false },
      { isExpandable: true, hasToggle: false, isHidden: true }
    ])('lets has-toggle decide about its toggle: %o', ({ isExpandable, hasToggle, isHidden }) => {
      const wrapper = getWrapper({ props: { isExpandable, hasToggle } })
      expect(wrapper.find(selectors.toggle).classes('invisible')).toBe(isHidden)
    })
  })

  describe('with a route', () => {
    const to = { path: '/a' }

    it('is a link to the route', () => {
      const wrapper = getWrapper({ props: { to } })
      expect(wrapper.findComponent(RouterLinkStub).props('to')).toEqual(to)
    })
    it('marks the current location', async () => {
      const wrapper = getWrapper({ props: { to } })
      expect(wrapper.find(selectors.item).attributes('aria-current')).toBeUndefined()
      expect(wrapper.find(selectors.row).classes()).not.toContain('active')

      await wrapper.setProps({ isCurrent: true })
      expect(wrapper.find(selectors.item).attributes('aria-current')).toBe('location')
      expect(wrapper.find(selectors.row).classes()).toContain('active')
    })
    it('can not be selected', async () => {
      const wrapper = getWrapper({ props: { to, isSelected: true } })
      const item = wrapper.find(selectors.item)

      await item.trigger('click')

      expect(item.attributes('aria-selected')).toBeUndefined()
      expect(wrapper.find(selectors.row).classes()).not.toContain('active')
      expect(wrapper.emitted('select')).toBeUndefined()
    })
  })

  describe('without a route', () => {
    it('is no link', () => {
      const wrapper = getWrapper()
      expect(wrapper.findComponent(RouterLinkStub).exists()).toBe(false)
      expect(wrapper.find(selectors.item).element.tagName).toBe('DIV')
    })
    it('asks to be selected on click', async () => {
      const wrapper = getWrapper()
      await wrapper.find(selectors.item).trigger('click')
      expect(wrapper.emitted('select')).toEqual([['only']])
    })
    it.each([
      { modifier: 'ctrlKey', mode: 'toggle' },
      { modifier: 'metaKey', mode: 'toggle' },
      { modifier: 'shiftKey', mode: 'range' }
    ])('tells that the click came with $modifier', async ({ modifier, mode }) => {
      const wrapper = getWrapper()
      await wrapper.find(selectors.item).trigger('click', { [modifier]: true })
      expect(wrapper.emitted('select')).toEqual([[mode]])
    })
    it('keeps a click with Shift from selecting text, and takes the focus itself', () => {
      const wrapper = mount(OcTreeItem, {
        props: { level: 0 },
        slots: { default: 'name' },
        attachTo: document.body,
        global: { plugins: defaultPlugins() }
      })
      const item = wrapper.find<HTMLElement>(selectors.item).element
      item.tabIndex = -1

      const press = (init: MouseEventInit) => {
        const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true, ...init })
        item.dispatchEvent(event)
        return event
      }

      expect(press({}).defaultPrevented).toBe(false)
      expect(press({ shiftKey: true }).defaultPrevented).toBe(true)
      expect(document.activeElement).toBe(item)
      wrapper.unmount()
    })
    it('leaves a click on a control within its content to that control', () => {
      const wrapper = getWrapper()
      const button = document.createElement('button')
      wrapper.find(selectors.item).element.append(button)

      button.click()

      expect(wrapper.emitted('select')).toBeUndefined()
    })
    it('marks the selected item', async () => {
      const wrapper = getWrapper()
      expect(wrapper.find(selectors.item).attributes('aria-selected')).toBe('false')

      await wrapper.setProps({ isSelected: true })
      expect(wrapper.find(selectors.item).attributes('aria-selected')).toBe('true')
      expect(wrapper.find(selectors.row).classes()).toContain('active')
    })
  })

  it('highlights the row, also the one of the current location', async () => {
    const wrapper = getWrapper({ props: { to: { path: '/a' }, isCurrent: true } })

    await wrapper.setProps({ isHighlighted: true })

    expect(wrapper.find(selectors.row).classes()).toContain('oc-tree-item-highlighted')
    expect(wrapper.find(selectors.row).classes()).not.toContain('active')
  })

  describe('as a drop target', () => {
    function getDrop(drop: Partial<DragDropTarget> = {}): DragDropTarget {
      return { isAllowed: () => true, handler: vi.fn(), ...drop }
    }

    async function drag(wrapper: ReturnType<typeof getWrapper>, type: string) {
      const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent
      wrapper.find(selectors.row).element.dispatchEvent(event)
      await wrapper.vm.$nextTick()
      return event
    }

    beforeEach(() => {
      vi.useFakeTimers()
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it('ignores drags without a drop target', async () => {
      const wrapper = getWrapper()

      const event = await drag(wrapper, 'dragover')
      vi.advanceTimersByTime(dragOverExpandDelay)

      expect(event.defaultPrevented).toBe(false)
      expect(wrapper.find(selectors.row).classes()).not.toContain('oc-tree-item-highlighted')
      expect(wrapper.emitted('expand')).toBeUndefined()
    })
    it('accepts an allowed drag and highlights the row until it leaves', async () => {
      const wrapper = getWrapper({ props: { drop: getDrop() } })

      const event = await drag(wrapper, 'dragover')
      expect(event.defaultPrevented).toBe(true)
      expect(wrapper.find(selectors.row).classes()).toContain('oc-tree-item-highlighted')

      await drag(wrapper, 'dragleave')
      expect(wrapper.find(selectors.row).classes()).not.toContain('oc-tree-item-highlighted')
    })
    it('stops highlighting the row when the drag ends without leaving it', async () => {
      const wrapper = getWrapper({ props: { drop: getDrop() } })
      await drag(wrapper, 'dragover')

      document.dispatchEvent(new Event('dragend'))
      await wrapper.vm.$nextTick()

      expect(wrapper.find(selectors.row).classes()).not.toContain('oc-tree-item-highlighted')
    })
    it('only listens for the end of a drag while one is over it', async () => {
      const addEventListener = vi.spyOn(document, 'addEventListener')
      const wrapper = getWrapper({ props: { drop: getDrop() } })
      expect(addEventListener).not.toHaveBeenCalled()

      await drag(wrapper, 'dragover')

      expect(addEventListener).toHaveBeenCalledWith('dragend', expect.anything(), undefined)
    })
    it('hands the drop to the handler, with a way to expand a collapsed item', async () => {
      const drop = getDrop()
      const wrapper = getWrapper({ props: { drop } })

      const event = await drag(wrapper, 'drop')

      expect(drop.handler).toHaveBeenCalledWith(event, { expand: expect.any(Function) })
      vi.mocked(drop.handler).mock.calls[0][1].expand()
      expect(wrapper.emitted('expand')).toHaveLength(1)
    })
    it('refuses a drag that is not allowed', async () => {
      const drop = getDrop({ isAllowed: () => false })
      const wrapper = getWrapper({ props: { drop } })

      const event = await drag(wrapper, 'dragover')
      await drag(wrapper, 'drop')

      expect(event.defaultPrevented).toBe(false)
      expect(wrapper.find(selectors.row).classes()).not.toContain('oc-tree-item-highlighted')
      expect(drop.handler).not.toHaveBeenCalled()
    })
    it('asks to be expanded once an allowed drag rested on it', async () => {
      const wrapper = getWrapper({ props: { drop: getDrop() } })

      await drag(wrapper, 'dragover')
      vi.advanceTimersByTime(dragOverExpandDelay - 1)
      expect(wrapper.emitted('expand')).toBeUndefined()
      vi.advanceTimersByTime(1)

      expect(wrapper.emitted('expand')).toHaveLength(1)
    })
    it('does not ask to be expanded on drag over if it can not have children', async () => {
      const wrapper = getWrapper({ props: { drop: getDrop(), isExpandable: false } })

      await drag(wrapper, 'dragover')
      vi.advanceTimersByTime(dragOverExpandDelay)

      expect(wrapper.emitted('expand')).toBeUndefined()
    })
    it('lets the handler expand an item that could not have children before the drop', async () => {
      const drop = getDrop()
      const wrapper = getWrapper({ props: { drop, isExpandable: false } })

      await drag(wrapper, 'drop')
      vi.mocked(drop.handler).mock.calls[0][1].expand()

      expect(wrapper.emitted('expand')).toHaveLength(1)
    })
    it('gives the handler no way to expand an expanded item', async () => {
      const drop = getDrop()
      const wrapper = getWrapper({ props: { drop, isExpanded: true } })

      const event = await drag(wrapper, 'drop')

      expect(drop.handler).toHaveBeenCalledWith(event, { expand: undefined })
    })
    it('does not ask to be expanded for a drag that is not allowed', async () => {
      const wrapper = getWrapper({ props: { drop: getDrop({ isAllowed: () => false }) } })

      await drag(wrapper, 'dragover')
      vi.advanceTimersByTime(dragOverExpandDelay)

      expect(wrapper.emitted('expand')).toBeUndefined()
    })
    it('lets the drop target decide about expanding apart from allowing the drop', async () => {
      const drop = getDrop({ isAllowed: () => false, expandsOnDragOver: () => true })
      const wrapper = getWrapper({ props: { drop } })

      await drag(wrapper, 'dragover')
      vi.advanceTimersByTime(dragOverExpandDelay)

      expect(wrapper.emitted('expand')).toHaveLength(1)
      expect(wrapper.find(selectors.row).classes()).not.toContain('oc-tree-item-highlighted')
    })
  })
})
