import { defaultComponentMocks, defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { ApplicationInformation } from '@opencloud-eu/web-pkg'
import { mock } from 'vitest-mock-extended'

import { useSidebarNavStore } from '../../../../src/composables/sidebarNav'
import SidebarNavResizeHandle from '../../../../src/components/SidebarNav/SidebarNavResizeHandle.vue'

const grip = '.oc-sidebar-nav-resize-handle'
const defaultWidth = 230
const maxWidth = 395

describe('SidebarNavResizeHandle', () => {
  it('makes the nav wider while its edge gets dragged', async () => {
    const { wrapper, store } = getWrapper()
    await wrapper.find(grip).trigger('pointerdown', { button: 0, clientX: 230 })
    await wrapper.find(grip).trigger('pointermove', { clientX: 300 })

    expect(store.width).toBe(defaultWidth + 70)
  })
  it.each([
    { name: 'not wider than the limit', clientX: 900, width: maxWidth },
    { name: 'not narrower than its default width', clientX: 100, width: defaultWidth }
  ])('gets $name', async ({ clientX, width }) => {
    const { wrapper, store } = getWrapper()
    await wrapper.find(grip).trigger('pointerdown', { button: 0, clientX: 230 })
    await wrapper.find(grip).trigger('pointermove', { clientX })
    expect(store.width).toBe(width)
  })
  it('can be dragged back to the default width', async () => {
    const { wrapper, store } = getWrapper()
    await wrapper.find(grip).trigger('pointerdown', { button: 0, clientX: 230 })
    await wrapper.find(grip).trigger('pointermove', { clientX: 380 })
    await wrapper.find(grip).trigger('pointerup')
    await wrapper.find(grip).trigger('pointerdown', { button: 0, clientX: 380 })
    await wrapper.find(grip).trigger('pointermove', { clientX: 200 })
    expect(store.width).toBe(defaultWidth)
  })
  it.each(['pointerup', 'pointercancel', 'lostpointercapture'])('stops on %s', async (type) => {
    const { wrapper, store } = getWrapper()
    await wrapper.find(grip).trigger('pointerdown', { button: 0, clientX: 230 })
    await wrapper.find(grip).trigger(type)
    await wrapper.find(grip).trigger('pointermove', { clientX: 300 })
    expect(store.width).toBe(defaultWidth)
  })
  it('only reacts to the primary button', async () => {
    const { wrapper, store } = getWrapper()
    await wrapper.find(grip).trigger('pointerdown', { button: 2, clientX: 230 })
    await wrapper.find(grip).trigger('pointermove', { clientX: 300 })
    expect(store.width).toBe(defaultWidth)
  })
  it('toggles between the default width and the limit on a double click', async () => {
    const { wrapper, store } = getWrapper()
    await wrapper.find(grip).trigger('dblclick')
    expect(store.width).toBe(maxWidth)
    await wrapper.find(grip).trigger('dblclick')
    expect(store.width).toBe(defaultWidth)

    store.setWidth(300)
    await wrapper.find(grip).trigger('dblclick')
    expect(store.width).toBe(defaultWidth)
  })
  describe('keyboard', () => {
    it('is a focusable separator that tells its width', async () => {
      const { wrapper, store } = getWrapper()
      const handle = wrapper.find(grip)
      expect(handle.attributes()).toMatchObject({
        role: 'separator',
        tabindex: '0',
        'aria-orientation': 'vertical',
        'aria-controls': 'web-nav-sidebar',
        'aria-label': 'Resize sidebar',
        'aria-valuenow': '230',
        'aria-valuemin': '230',
        'aria-valuemax': '395'
      })

      store.setWidth(300)
      await wrapper.vm.$nextTick()
      expect(handle.attributes('aria-valuenow')).toBe('300')
    })
    it.each([
      { keys: ['ArrowRight'], width: 250 },
      { keys: ['ArrowRight', 'ArrowRight', 'ArrowLeft'], width: 250 },
      { keys: ['ArrowLeft'], width: 230 },
      { keys: ['End'], width: 395 },
      { keys: ['End', 'ArrowRight'], width: 395 },
      { keys: ['End', 'Home'], width: 230 }
    ])('sets the width to $width with $keys', async ({ keys, width }) => {
      const { wrapper, store } = getWrapper()
      for (const key of keys) {
        await wrapper.find(grip).trigger('keydown', { key })
      }
      expect(store.width).toBe(width)
    })
    it('widens with the arrow that points to the content in a right-to-left layout', async () => {
      const { wrapper, store } = getWrapper()
      document.documentElement.dir = 'rtl'
      await wrapper.find(grip).trigger('keydown', { key: 'ArrowLeft' })
      document.documentElement.dir = ''
      expect(store.width).toBe(250)
    })
    it('leaves other keys alone', () => {
      const { wrapper, store } = getWrapper()
      const event = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true })
      wrapper.find(grip).element.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
      expect(store.width).toBe(defaultWidth)
    })
  })
  describe('in an app with a default width', () => {
    const apps = {
      music: { id: 'music', name: 'Music', sidebarNav: { defaultWidth: 'max' } }
    } as Record<string, ApplicationInformation>

    it('starts from the default width of the app and keeps the new width for the app', async () => {
      const { wrapper, store } = getWrapper({ route: '/music', apps })
      expect(wrapper.find(grip).attributes('aria-valuenow')).toBe('395')

      await wrapper.find(grip).trigger('pointerdown', { button: 0, clientX: 395 })
      await wrapper.find(grip).trigger('pointermove', { clientX: 300 })

      expect(store.appWidths).toEqual({ music: 300 })
      expect(store.width).toBe(defaultWidth)
    })
  })
  it('gets wider towards the content in a right-to-left layout', async () => {
    const { wrapper, store } = getWrapper()
    document.documentElement.dir = 'rtl'
    await wrapper.find(grip).trigger('pointerdown', { button: 0, clientX: 1000 })
    await wrapper.find(grip).trigger('pointermove', { clientX: 940 })
    document.documentElement.dir = ''
    expect(store.width).toBe(defaultWidth + 60)
  })
})

function getWrapper({
  route = '/files/spaces',
  apps = {} as Record<string, ApplicationInformation>
} = {}) {
  const mocks = defaultComponentMocks({ currentRoute: mock({ path: route, matched: [] }) })
  const wrapper = mount(SidebarNavResizeHandle, {
    global: {
      plugins: [...defaultPlugins({ piniaOptions: { stubActions: false, appsState: { apps } } })],
      mocks,
      provide: mocks
    }
  })
  return { wrapper, store: useSidebarNavStore() }
}
