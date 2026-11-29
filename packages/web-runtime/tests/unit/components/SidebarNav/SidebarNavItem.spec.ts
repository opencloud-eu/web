import SidebarNavItem from '../../../../src/components/SidebarNav/SidebarNavItem.vue'
import sidebarNavItemFixtures from '../../../__fixtures__/sidebarNavItems'
import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { dragOverExpandDelay } from '@opencloud-eu/web-pkg'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'

const exampleNavItem = sidebarNavItemFixtures[0]

const propsData = {
  navItemId: exampleNavItem.id,
  name: exampleNavItem.name,
  active: false,
  target: exampleNavItem.route.path,
  icon: exampleNavItem.icon,
  index: '5',
  id: '123'
}

describe('OcSidebarNav', () => {
  it('renders navItem without toolTip if expanded', () => {
    const { wrapper } = getWrapper(false)
    expect(wrapper.html()).toMatchSnapshot()
  })

  it('renders navItem with toolTip if collapsed', () => {
    const { wrapper } = getWrapper(true)
    expect(wrapper.html()).toMatchSnapshot()
  })

  describe('icon', () => {
    it('renders a named icon in the given fill type regardless of its own fill type', () => {
      const { wrapper } = getWrapper(false, {
        icon: { name: 'folder', fillType: 'fill', color: 'red' },
        fillType: 'line'
      })
      expect(wrapper.findComponent({ name: 'OcIcon' }).props('icon')).toEqual({
        name: 'folder',
        fillType: 'line',
        color: 'red'
      })
    })
    it('renders an icon name in the given fill type', () => {
      const { wrapper } = getWrapper(false, { icon: 'folder', fillType: 'line' })
      expect(wrapper.findComponent({ name: 'OcIcon' }).props('icon')).toEqual({
        name: 'folder',
        fillType: 'line'
      })
    })
    it('renders an image icon as declared', () => {
      const { wrapper } = getWrapper(false, { icon: { src: 'logo.png' }, fillType: 'line' })
      expect(wrapper.findComponent({ name: 'OcIcon' }).props('icon')).toEqual({ src: 'logo.png' })
    })
  })

  describe('expandable content', () => {
    const ExpandableContent = defineComponent({
      render: () => h('div', { class: 'expandable-content' })
    })

    function getToggle(wrapper: ReturnType<typeof getWrapper>['wrapper']) {
      return wrapper.find('.oc-sidebar-nav-item-toggle')
    }

    it('renders no toggle without expandable content', () => {
      const { wrapper } = getWrapper(false)
      expect(getToggle(wrapper).exists()).toBe(false)
    })
    it('starts collapsed', () => {
      const { wrapper } = getWrapper(false, { expandableContent: ExpandableContent })
      expect(getToggle(wrapper).attributes('aria-expanded')).toBe('false')
      expect(getToggle(wrapper).attributes('aria-label')).toBe('Show contents of Personal')
      expect(wrapper.find('.expandable-content').exists()).toBe(false)
    })
    it('expands and collapses the content via the toggle', async () => {
      const { wrapper } = getWrapper(false, { expandableContent: ExpandableContent })

      await getToggle(wrapper).trigger('click')
      expect(getToggle(wrapper).attributes('aria-expanded')).toBe('true')
      expect(getToggle(wrapper).attributes('aria-label')).toBe('Show contents of Personal')
      const content = wrapper.find('.oc-sidebar-nav-item-content')
      expect(content.find('.expandable-content').exists()).toBe(true)
      expect(getToggle(wrapper).attributes('aria-controls')).toBe(content.attributes('id'))

      await getToggle(wrapper).trigger('click')
      expect(getToggle(wrapper).attributes('aria-expanded')).toBe('false')
      expect(wrapper.find('.expandable-content').exists()).toBe(false)
    })
    it('renders no toggle while the nav is collapsed', () => {
      const { wrapper } = getWrapper(true, { expandableContent: ExpandableContent })
      expect(getToggle(wrapper).exists()).toBe(false)
    })
  })

  describe('expand on drag over', () => {
    const ExpandableContent = defineComponent({
      render: () => h('div', { class: 'expandable-content' })
    })

    beforeEach(() => {
      vi.useFakeTimers()
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    function dragOver(wrapper: ReturnType<typeof getWrapper>['wrapper'], type = 'dragover') {
      const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent
      wrapper.find('.oc-sidebar-nav-item-link').element.dispatchEvent(event)
      return event
    }

    function isExpanded(wrapper: ReturnType<typeof getWrapper>['wrapper']) {
      return wrapper.find('.expandable-content').exists()
    }

    it('expands the content after an allowed drag rested on the item', async () => {
      const { wrapper } = getWrapper(false, {
        expandableContent: ExpandableContent,
        expandOnDragOver: () => true
      })
      const event = dragOver(wrapper)
      await wrapper.vm.$nextTick()
      vi.advanceTimersByTime(dragOverExpandDelay)
      await wrapper.vm.$nextTick()

      expect(isExpanded(wrapper)).toBe(true)
      expect(event.defaultPrevented).toBe(false)
    })
    it('does not expand when the drag leaves before the delay', async () => {
      const { wrapper } = getWrapper(false, {
        expandableContent: ExpandableContent,
        expandOnDragOver: () => true
      })
      dragOver(wrapper)
      await wrapper.vm.$nextTick()
      vi.advanceTimersByTime(dragOverExpandDelay / 2)
      dragOver(wrapper, 'dragleave')
      await wrapper.vm.$nextTick()
      vi.advanceTimersByTime(dragOverExpandDelay)
      await wrapper.vm.$nextTick()

      expect(isExpanded(wrapper)).toBe(false)
    })
    it('does not expand for drags that could not be dropped inside', async () => {
      const { wrapper } = getWrapper(false, {
        expandableContent: ExpandableContent,
        expandOnDragOver: () => false
      })
      dragOver(wrapper)
      await wrapper.vm.$nextTick()
      vi.advanceTimersByTime(dragOverExpandDelay)
      await wrapper.vm.$nextTick()

      expect(isExpanded(wrapper)).toBe(false)
    })
    it('keeps expanded content expanded', async () => {
      const expandOnDragOver = vi.fn(() => true)
      const { wrapper } = getWrapper(false, {
        expandableContent: ExpandableContent,
        expandOnDragOver
      })
      await wrapper.find('.oc-sidebar-nav-item-toggle').trigger('click')
      dragOver(wrapper)
      await wrapper.vm.$nextTick()
      vi.advanceTimersByTime(dragOverExpandDelay)
      await wrapper.vm.$nextTick()

      expect(isExpanded(wrapper)).toBe(true)
    })
    it('highlights an item that is a drop target and expands it at the same time', async () => {
      const drop = { isAllowed: vi.fn(() => true), handler: vi.fn() }
      const { wrapper } = getWrapper(false, {
        expandableContent: ExpandableContent,
        expandOnDragOver: () => true,
        drop
      })
      // Vue ignores a bubbled event in listeners attached in the same millisecond
      vi.advanceTimersByTime(1)
      const event = dragOver(wrapper)
      await wrapper.vm.$nextTick()
      expect(event.defaultPrevented).toBe(true)
      expect(wrapper.find('.oc-sidebar-nav-item-link').classes()).toContain(
        '!bg-role-secondary-container'
      )

      vi.advanceTimersByTime(dragOverExpandDelay)
      await wrapper.vm.$nextTick()

      expect(isExpanded(wrapper)).toBe(true)
      expect(wrapper.find('.oc-sidebar-nav-item-link').classes()).toContain(
        '!bg-role-secondary-container'
      )
    })
    it('lets the drop handler expand the content, e.g. to show what got moved into it', async () => {
      const drop = {
        isAllowed: vi.fn(() => true),
        handler: vi.fn((event: DragEvent, context?: { expand?: () => void }) => context?.expand())
      }
      const { wrapper } = getWrapper(false, { expandableContent: ExpandableContent, drop })
      vi.advanceTimersByTime(1)
      const link = wrapper.find('.oc-sidebar-nav-item-link').element
      link.dispatchEvent(new Event('dragover', { bubbles: true, cancelable: true }))
      link.dispatchEvent(new Event('drop', { bubbles: true, cancelable: true }))
      await wrapper.vm.$nextTick()

      expect(isExpanded(wrapper)).toBe(true)
    })
    it('leaves drags over the expanded content to the content', async () => {
      const drop = { isAllowed: vi.fn(() => true), handler: vi.fn() }
      const { wrapper } = getWrapper(false, { expandableContent: ExpandableContent, drop })
      await wrapper.find('.oc-sidebar-nav-item-toggle').trigger('click')

      const content = wrapper.find('.expandable-content').element
      const dragover = new Event('dragover', { bubbles: true, cancelable: true })
      content.dispatchEvent(dragover)
      const dropEvent = new Event('drop', { bubbles: true, cancelable: true })
      content.dispatchEvent(dropEvent)

      expect(dragover.defaultPrevented).toBe(false)
      expect(drop.handler).not.toHaveBeenCalled()
    })
    it('does not expand items without expandable content', () => {
      const expandOnDragOver = vi.fn(() => true)
      const { wrapper } = getWrapper(false, { expandOnDragOver })
      dragOver(wrapper)
      expect(expandOnDragOver).not.toHaveBeenCalled()
    })
  })

  describe('drop', () => {
    const highlightClass = '!bg-role-secondary-container'

    function getDropWrapper(isAllowed: boolean, notAllowedMessage = '') {
      const drop = {
        isAllowed: vi.fn(() => isAllowed),
        handler: vi.fn(),
        notAllowedMessage: vi.fn(() => notAllowedMessage)
      }
      const { wrapper } = getWrapper(false, { drop })
      return { wrapper, drop }
    }

    function createDragEvent(type: string) {
      return new Event(type, { bubbles: true, cancelable: true }) as DragEvent
    }

    it('accepts and highlights allowed drags', async () => {
      const { wrapper } = getDropWrapper(true)
      const event = createDragEvent('dragover')
      wrapper.find('li').element.dispatchEvent(event)
      await wrapper.vm.$nextTick()

      expect(event.defaultPrevented).toBe(true)
      expect(wrapper.find('.oc-sidebar-nav-item-link').classes()).toContain(highlightClass)
    })
    it('neither accepts nor highlights drags that are not allowed', async () => {
      const { wrapper } = getDropWrapper(false)
      const event = createDragEvent('dragover')
      wrapper.find('li').element.dispatchEvent(event)
      await wrapper.vm.$nextTick()

      expect(event.defaultPrevented).toBe(false)
      expect(wrapper.find('.oc-sidebar-nav-item-link').classes()).not.toContain(highlightClass)
    })
    it('calls the drop handler and removes the highlight on an allowed drop', async () => {
      const { wrapper, drop } = getDropWrapper(true)
      const li = wrapper.find('li').element
      li.dispatchEvent(createDragEvent('dragover'))
      const event = createDragEvent('drop')
      li.dispatchEvent(event)
      await wrapper.vm.$nextTick()

      expect(drop.handler).toHaveBeenCalledWith(event, { expand: undefined })
      expect(wrapper.find('.oc-sidebar-nav-item-link').classes()).not.toContain(highlightClass)
    })
    it('removes the highlight when the drag ends without leaving, e.g. via Escape', async () => {
      const { wrapper } = getDropWrapper(true)
      wrapper.find('li').element.dispatchEvent(createDragEvent('dragover'))
      await wrapper.vm.$nextTick()
      expect(wrapper.find('.oc-sidebar-nav-item-link').classes()).toContain(highlightClass)

      document.dispatchEvent(createDragEvent('dragend'))
      await wrapper.vm.$nextTick()
      expect(wrapper.find('.oc-sidebar-nav-item-link').classes()).not.toContain(highlightClass)
    })
    it('calls the methods of a drop hook object on the hook itself', async () => {
      class DropHook {
        allowed = true
        dropped = false
        isAllowed() {
          return this.allowed
        }
        handler() {
          this.dropped = true
        }
      }
      const drop = new DropHook()
      const { wrapper } = getWrapper(false, { drop })
      const li = wrapper.find('li').element
      li.dispatchEvent(createDragEvent('dragover'))
      li.dispatchEvent(createDragEvent('drop'))
      await wrapper.vm.$nextTick()

      expect(drop.dropped).toBe(true)
    })
    it('does not call the drop handler on a drop that is not allowed', () => {
      const { wrapper, drop } = getDropWrapper(false)
      wrapper.find('li').element.dispatchEvent(createDragEvent('drop'))
      expect(drop.handler).not.toHaveBeenCalled()
    })
    describe('hint for drags that are not allowed', () => {
      const message = "One or more items can't be deleted"

      function getTooltip() {
        return document.querySelector('[role="tooltip"]')
      }

      async function dragOver(wrapper: ReturnType<typeof getDropWrapper>['wrapper']) {
        wrapper.find('li').element.dispatchEvent(createDragEvent('dragover'))
        await flushPromises()
      }

      afterEach(() => {
        vi.useRealTimers()
        document.querySelectorAll('[role="tooltip"]').forEach((el) => el.remove())
      })

      it('shows the hint as tooltip and announces it', async () => {
        vi.useFakeTimers()
        const { wrapper } = getDropWrapper(false, message)
        await dragOver(wrapper)
        vi.runAllTimers()
        await wrapper.vm.$nextTick()

        expect(getTooltip().textContent).toBe(message)
        expect(wrapper.find('.oc-hidden-announcer').text()).toBe(message)
        wrapper.unmount()
      })
      it('switches from highlight to hint when the hook refuses a drag it allowed before', async () => {
        const { wrapper, drop } = getDropWrapper(false, message)
        drop.isAllowed.mockReturnValueOnce(true)
        await dragOver(wrapper)
        expect(wrapper.find('.oc-sidebar-nav-item-link').classes()).toContain(highlightClass)
        expect(getTooltip()).toBeNull()

        await dragOver(wrapper)
        expect(wrapper.find('.oc-sidebar-nav-item-link').classes()).not.toContain(highlightClass)
        expect(getTooltip().textContent).toBe(message)
        wrapper.unmount()
      })
      it('switches from hint to highlight when the hook allows a drag it refused before', async () => {
        const { wrapper, drop } = getDropWrapper(true, message)
        drop.isAllowed.mockReturnValueOnce(false)
        await dragOver(wrapper)
        expect(getTooltip().textContent).toBe(message)

        await dragOver(wrapper)
        expect(getTooltip()).toBeNull()
        expect(wrapper.find('.oc-sidebar-nav-item-link').classes()).toContain(highlightClass)
        wrapper.unmount()
      })
      it('shows no hint for allowed drags', async () => {
        const { wrapper } = getDropWrapper(true, message)
        await dragOver(wrapper)
        expect(getTooltip()).toBeNull()
        wrapper.unmount()
      })
      it('shows no hint without a message, e.g. for external drags', async () => {
        const { wrapper } = getDropWrapper(false)
        await dragOver(wrapper)
        expect(getTooltip()).toBeNull()
        wrapper.unmount()
      })
      it.each([
        {
          name: 'dragleave',
          dispatch: (li: HTMLElement) => li.dispatchEvent(createDragEvent('dragleave'))
        },
        { name: 'drop', dispatch: (li: HTMLElement) => li.dispatchEvent(createDragEvent('drop')) },
        { name: 'dragend', dispatch: () => document.dispatchEvent(createDragEvent('dragend')) },
        {
          name: 'a new dragstart',
          dispatch: () => document.dispatchEvent(createDragEvent('dragstart'))
        }
      ])('hides the hint on $name', async ({ dispatch }) => {
        const { wrapper } = getDropWrapper(false, message)
        await dragOver(wrapper)
        expect(getTooltip()).not.toBeNull()

        dispatch(wrapper.find('li').element)
        await flushPromises()
        expect(getTooltip()).toBeNull()
        wrapper.unmount()
      })
    })
    it('is no drop target without a drop hook', () => {
      const { wrapper } = getWrapper(false)
      const event = createDragEvent('dragover')
      wrapper.find('li').element.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
    })
  })
})

function getWrapper(collapsed: boolean, props: Record<string, unknown> = {}) {
  return {
    wrapper: mount(SidebarNavItem, {
      props: {
        ...propsData,
        collapsed,
        ...props
      },
      global: {
        plugins: [...defaultPlugins({ piniaOptions: { stubActions: false } })],
        stubs: { 'router-link': true },
        renderStubDefaultSlot: 'icon' in props
      }
    })
  }
}
