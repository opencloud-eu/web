import { defaultPlugins, PartialComponentProps, shallowMount } from '@opencloud-eu/web-test-helpers'
import { nextTick } from 'vue'
import Breadcrumb from './OcBreadcrumb.vue'
import OcBreadcrumbItem from './OcBreadcrumbItem.vue'
import OcBreadcrumbContextMenu from './OcBreadcrumbContextMenu.vue'

const items = [
  { text: 'First folder', to: { path: 'folder' } },
  { text: 'Subfolder', onClick: () => alert('Breadcrumb clicked!') },
  { text: 'Deep', to: { path: 'folder' } },
  { text: 'Deeper ellipsize in responsive mode' }
]

describe('OcBreadcrumb', () => {
  it('sets correct variation', () => {
    const { wrapper } = getWrapper({ variation: 'lead' })
    expect(wrapper.find('.oc-breadcrumb').attributes('class')).toContain('oc-breadcrumb-lead')
    expect(wrapper.html()).toMatchSnapshot()
  })
  it('displays all items', () => {
    const { wrapper } = getWrapper()
    expect(wrapper.findAll('.oc-breadcrumb-list-item:not(.sr-only)').length).toBe(items.length)
    expect(wrapper.html()).toMatchSnapshot()
  })
  it('marks only the last list item as current', () => {
    const { wrapper } = getWrapper()
    const listItems = wrapper.findAll('.oc-breadcrumb-list oc-breadcrumb-item-stub')
    expect(listItems.map((item) => item.attributes('current'))).toEqual([
      'false',
      'false',
      'false',
      'true'
    ])
  })
  describe('context menu', () => {
    it('is rendered for the last list item if enabled via property', () => {
      const { wrapper } = getWrapper({ showContextActions: true })
      const lastItem = wrapper.findAll('.oc-breadcrumb-list-item').at(-1)
      expect(
        wrapper.find('.oc-breadcrumb-list').findAllComponents(OcBreadcrumbContextMenu).length
      ).toBe(1)
      expect(lastItem.findComponent(OcBreadcrumbContextMenu).exists()).toBe(true)
    })
    it('is rendered for the mobile current item if enabled via property', () => {
      const { wrapper } = getWrapper({ showContextActions: true })
      const current = wrapper.find('.oc-breadcrumb-mobile-current')
      expect(current.findComponent(OcBreadcrumbContextMenu).exists()).toBe(true)
    })
    it('uses the current folder name as title', () => {
      const { wrapper } = getWrapper({ showContextActions: true })
      const menus = wrapper.findAllComponents(OcBreadcrumbContextMenu)
      expect(menus.map((menu) => menu.props('title'))).toEqual([items[3].text, items[3].text])
    })
    it('is not rendered if not enabled via property', () => {
      const { wrapper } = getWrapper({ showContextActions: false })
      expect(wrapper.findComponent(OcBreadcrumbContextMenu).exists()).toBe(false)
    })
  })
  describe('collapsed items', () => {
    it('shows the full name as title on the truncated item text', async () => {
      const longName = 'A very long folder name that does not fit into the drop'
      const { wrapper } = getWrapper({
        maxWidth: 50,
        items: [
          { id: '1', text: 'Root', to: { path: '/root' } },
          { id: '2', text: longName, to: { path: '/root/long' } },
          { id: '3', text: 'Parent', to: { path: '/root/long/parent' } },
          { id: '4', text: 'Current', to: { path: '/root/long/parent/current' } }
        ]
      })
      await nextTick()
      const texts = wrapper.findAll('.oc-breadcrumb-truncation-item-text')
      expect(texts.map((text) => text.attributes('title'))).toEqual([longName, 'Parent'])
    })
  })
  describe('mobile navigation', () => {
    it.each([
      { items: [], shows: false },
      { items: [items[0]], shows: false },
      { items: [items[0], items[1]], shows: true }
    ])('shows if more than 1 breadcrumb item is given', ({ items, shows }) => {
      const { wrapper } = getWrapper({ items })
      expect(wrapper.find('.oc-breadcrumb-mobile-navigation').exists()).toBe(shows)
    })
  })
  describe('mobile current folder', () => {
    it.each([
      { items: [], shows: false },
      { items: [items[0], items[1]], shows: true }
    ])('shows if more than 1 breadcrumb item is given', ({ items, shows }) => {
      const { wrapper } = getWrapper({ items })
      expect(wrapper.find('.oc-breadcrumb-mobile-current').exists()).toBe(shows)
    })
    it('renders the last item as current item', () => {
      const { wrapper } = getWrapper()
      const current = wrapper.find('.oc-breadcrumb-mobile-current').findComponent(OcBreadcrumbItem)
      expect(current.props('item')).toEqual(items[3])
      expect(current.props('current')).toBe(true)
    })
  })
  describe('drop', () => {
    const dropItems = [
      { id: '1', text: 'First folder', to: { path: '/folder' } },
      { id: '2', text: 'Current folder', to: { path: '/folder/current' } }
    ]
    it.each([
      { types: ['application/x-opencloud-resources'], emits: true },
      { types: ['application/x-opencloud-resources', 'Files'], emits: true },
      { types: ['text/plain'], emits: false },
      { types: ['Files'], emits: false }
    ])('emits the drop target only for drags inside the app ($types)', async ({ types, emits }) => {
      const { wrapper } = getWrapper({ items: dropItems })
      await wrapper.find('.oc-breadcrumb-list-item').trigger('drop', { dataTransfer: { types } })
      expect(!!wrapper.emitted('itemDroppedBreadcrumb')).toBe(emits)
    })
    it.each([
      { type: 'dragenter', types: ['Files'], item: 0, accepts: false },
      { type: 'dragover', types: ['Files'], item: 0, accepts: false },
      { type: 'dragenter', types: ['text/plain', 'text/uri-list'], item: 0, accepts: false },
      { type: 'dragover', types: ['text/plain', 'text/uri-list'], item: 0, accepts: false },
      { type: 'dragenter', types: ['application/x-opencloud-resources'], item: 0, accepts: true },
      {
        type: 'dragover',
        types: ['application/x-opencloud-resources', 'Files'],
        item: 0,
        accepts: true
      },
      { type: 'dragenter', types: ['application/x-opencloud-resources'], item: 1, accepts: false },
      { type: 'dragover', types: ['application/x-opencloud-resources'], item: 1, accepts: false }
    ])(
      'accepts only drags inside the app on $type onto drop targets, no drags from outside ($types, item $item)',
      ({ type, types, item, accepts }) => {
        // the drop styling looks the item up in the document
        const { wrapper } = getWrapper({ items: dropItems }, { attachTo: document.body })
        const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent
        Object.defineProperty(event, 'dataTransfer', { value: { types } })
        wrapper.findAll('.oc-breadcrumb-list-item').at(item).element.dispatchEvent(event)
        expect(event.defaultPrevented).toBe(accepts)
        wrapper.unmount()
      }
    )
    it.each([
      { types: ['application/x-accepted'], emits: true },
      { types: ['text/plain'], emits: false }
    ])(
      'emits the drop target only for drags its owner accepts ($types)',
      async ({ types, emits }) => {
        const { wrapper } = getWrapper({
          items: dropItems,
          isDropAccepted: (event: DragEvent) =>
            event.dataTransfer.types.includes('application/x-accepted')
        })
        await wrapper.find('.oc-breadcrumb-list-item').trigger('drop', { dataTransfer: { types } })
        expect(!!wrapper.emitted('itemDroppedBreadcrumb')).toBe(emits)
      }
    )
    it.each(['dragenter', 'dragover'])(
      'accepts no drags inside the app on %s that its owner does not accept',
      (type) => {
        const { wrapper } = getWrapper(
          {
            items: dropItems,
            isDropAccepted: (event: DragEvent) =>
              event.dataTransfer.types.includes('application/x-opencloud-resources')
          },
          { attachTo: document.body }
        )
        const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent
        Object.defineProperty(event, 'dataTransfer', {
          value: { types: ['application/x-opencloud-other'] }
        })
        wrapper.find('.oc-breadcrumb-list-item').element.dispatchEvent(event)
        expect(event.defaultPrevented).toBe(false)
        wrapper.unmount()
      }
    )
  })
  describe('mobile breakpoint', () => {
    it.each<{ breakpoint: 'sm' | 'md' | 'lg'; listClass: string }>([
      { breakpoint: 'sm', listClass: 'sm:flex' },
      { breakpoint: 'md', listClass: 'md:flex' },
      { breakpoint: 'lg', listClass: 'lg:flex' }
    ])('sets the correct tailwind class on the breadcrumb list', ({ breakpoint, listClass }) => {
      const { wrapper } = getWrapper({ items, mobileBreakpoint: breakpoint })
      expect(wrapper.find('.oc-breadcrumb-list').classes()).toContain(listClass)
    })
    it.each<{ breakpoint: 'sm' | 'md' | 'lg'; listClass: string }>([
      { breakpoint: 'sm', listClass: 'sm:hidden' },
      { breakpoint: 'md', listClass: 'md:hidden' },
      { breakpoint: 'lg', listClass: 'lg:hidden' }
    ])('sets the correct tailwind class on the mobile breadcrumbs', ({ breakpoint, listClass }) => {
      const { wrapper } = getWrapper({ items, mobileBreakpoint: breakpoint })
      expect(wrapper.find('.oc-breadcrumb-mobile-navigation').classes()).toContain(listClass)
      expect(wrapper.find('.oc-breadcrumb-mobile-current').classes()).toContain(listClass)
    })
  })
})

const getWrapper = (
  props: PartialComponentProps<typeof Breadcrumb> = {},
  { attachTo }: { attachTo?: HTMLElement } = {}
) => {
  return {
    wrapper: shallowMount(Breadcrumb, {
      props: {
        items,
        ...props
      },
      attachTo,
      global: { renderStubDefaultSlot: true, plugins: [...defaultPlugins()] }
    })
  }
}
