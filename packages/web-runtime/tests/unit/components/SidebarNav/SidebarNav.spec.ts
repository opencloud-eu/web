import {
  useExtensionRegistry,
  CustomComponentExtension,
  Extension,
  FloatingActionButtonExtension,
  NavItem
} from '@opencloud-eu/web-pkg'
import { useSidebarNavStore } from '../../../../src/composables/sidebarNav'
import SidebarNav from '../../../../src/components/SidebarNav/SidebarNav.vue'
import sidebarNavItemFixtures from '../../../__fixtures__/sidebarNavItems'
import { defaultComponentMocks, defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { mock } from 'vitest-mock-extended'
import { defineComponent, h, ref } from 'vue'
import SidebarNavItem from '../../../../src/components/SidebarNav/SidebarNavItem.vue'

const mockIsTablet = ref(false)
vi.mock('@opencloud-eu/design-system/composables', async (importOriginal) => {
  const original = await importOriginal<typeof import('@opencloud-eu/design-system/composables')>()
  return { ...original, useIsMobile: () => ({ isTablet: mockIsTablet }) }
})

describe('OcSidebarNav', () => {
  afterEach(() => {
    window.localStorage.clear()
  })

  it('renders navItems into a list', () => {
    const { wrapper } = getWrapper()
    expect(wrapper.html()).toMatchSnapshot()
  })

  it('is as wide as the user dragged it', async () => {
    const { wrapper } = getWrapper()
    const aside = wrapper.find('#web-nav-sidebar')
    expect(aside.attributes('style')).toContain('min-width: 230px; max-width: 230px')

    useSidebarNavStore().setWidth(320)
    await wrapper.vm.$nextTick()

    expect(aside.attributes('style')).toContain('min-width: 320px; max-width: 320px')
  })
  it('keeps its own width in the mobile nav, whatever the user dragged on the desktop', async () => {
    mockIsTablet.value = true
    const { wrapper } = getWrapper()
    useSidebarNavStore().setWidth(395)
    await wrapper.vm.$nextTick()
    mockIsTablet.value = false

    expect(wrapper.find('#web-nav-sidebar').attributes('style') || '').not.toContain('395px')
  })

  describe('dynamic extension points', () => {
    it('renders extensions for the main extension point', () => {
      const { wrapper } = getWrapper({
        route: '/files/spaces',
        extensions: [createExtensionMock('test-main-extension', 'app.files.sidebar-nav.main')]
      })
      expect(wrapper.find('[data-testid="extension-main"]').exists()).toBeTruthy()
    })

    it('renders extensions for the bottom extension point', () => {
      const { wrapper } = getWrapper({
        route: '/files/spaces',
        extensions: [createExtensionMock('test-bottom-extension', 'app.files.sidebar-nav.bottom')]
      })
      expect(wrapper.find('[data-testid="extension-bottom"]').exists()).toBeTruthy()
    })

    it('does not render extensions when no matching extensions exist', () => {
      const { wrapper } = getWrapper({
        route: '/files/spaces',
        extensions: []
      })
      expect(wrapper.find('[data-testid="extension-main"]').exists()).toBeFalsy()
      expect(wrapper.find('[data-testid="extension-bottom"]').exists()).toBeFalsy()
    })
  })

  describe('expandable content', () => {
    const ExpandableContent = defineComponent({ render: () => h('div') })
    const navItems = [{ ...sidebarNavItemFixtures[0], expandableContent: ExpandableContent }]

    afterEach(() => {
      mockIsTablet.value = false
    })

    it('passes the expandable content of an item on desktop', () => {
      const { wrapper } = getWrapper({ navItems })
      expect(wrapper.findComponent(SidebarNavItem).props('expandableContent')).toBe(
        ExpandableContent
      )
    })
    it('keeps the expanded state with its item when an item appears before it', async () => {
      const { wrapper } = getWrapper({ navItems, stubItems: false })
      await wrapper.find('.oc-sidebar-nav-item-toggle').trigger('click')

      const added = { ...sidebarNavItemFixtures[1], id: 'added' } as NavItem
      await wrapper.setProps({ navItems: [added, ...navItems] })

      const [addedItem, expandedItem] = wrapper.findAllComponents(SidebarNavItem)
      expect(addedItem.find('.oc-sidebar-nav-item-toggle').exists()).toBe(false)
      expect(expandedItem.find('.oc-sidebar-nav-item-content').exists()).toBe(true)
    })
    it('keeps an item expanded when the nav gets rendered again, e.g. after the account page', async () => {
      const { wrapper, remount } = getWrapper({ navItems, stubItems: false })
      await wrapper.find('.oc-sidebar-nav-item-toggle').trigger('click')
      wrapper.unmount()

      const renderedAgain = remount()

      expect(renderedAgain.find('.oc-sidebar-nav-item-content').exists()).toBe(true)
      await renderedAgain.find('.oc-sidebar-nav-item-toggle').trigger('click')
      expect(renderedAgain.find('.oc-sidebar-nav-item-content').exists()).toBe(false)
    })
    it('does not pass the expandable content of an item on tablets', () => {
      mockIsTablet.value = true
      const { wrapper } = getWrapper({ navItems })
      expect(wrapper.findComponent(SidebarNavItem).props('expandableContent')).toBeUndefined()
    })
  })

  describe('files of the operating system', () => {
    // Vue ignores a bubbled event in listeners attached in the same millisecond, so time passes
    // between mounting and dragging, like it does for real drags
    beforeEach(() => {
      vi.useFakeTimers()
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    function dispatchDrag(element: Element, type: string, types: string[]) {
      vi.advanceTimersByTime(1)
      const event = new Event(type, { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'dataTransfer', { value: { types, dropEffect: 'copy' } })
      element.dispatchEvent(event)
      return event as DragEvent
    }

    it.each(['dragenter', 'dragover', 'drop'])(
      'refuses them where nothing accepts them on %s, so the browser does not open them',
      (type) => {
        const { wrapper } = getWrapper()
        const event = dispatchDrag(wrapper.find('.oc-sidebar-nav').element, type, ['Files'])

        expect(event.defaultPrevented).toBe(true)
        expect(event.dataTransfer.dropEffect).toBe('none')
      }
    )
  })

  describe('floating action button', () => {
    const floatingActionButton = mock<FloatingActionButtonExtension>({
      id: 'com.github.opencloud-eu.web.files.floating-action-button',
      type: 'floatingActionButton',
      label: () => 'New',
      mode: () => 'handler',
      isVisible: () => true,
      isDisabled: () => false,
      dropComponent: undefined
    })

    it('stays above the scrolling nav content', () => {
      const { wrapper } = getWrapper({ floatingActionButton })
      const button = wrapper.find('.oc-app-floating-action-button')
      expect(button.exists()).toBe(true)
      expect(
        wrapper.find('.oc-sidebar-nav-scroll-area').find('.oc-app-floating-action-button').exists()
      ).toBe(false)
      expect(wrapper.find('.oc-sidebar-nav-scroll-area').find('.oc-sidebar-nav').exists()).toBe(
        true
      )
    })
    it('is not rendered on tablets', () => {
      mockIsTablet.value = true
      const { wrapper } = getWrapper({ floatingActionButton })
      expect(wrapper.find('.oc-app-floating-action-button').exists()).toBe(false)
      mockIsTablet.value = false
    })
  })

  describe('support card', () => {
    it('keeps rendering the support card when it was dismissed before', () => {
      window.localStorage.setItem('oc_supportCardDismissed', 'true')
      const { wrapper } = getWrapper()
      expect(wrapper.find('support-card-stub').exists()).toBeTruthy()
    })

    it('does not render the support card when the sponsor link is disabled in config', () => {
      const { wrapper } = getWrapper({
        configOptions: { disableSponsorLink: true }
      })
      expect(wrapper.find('support-card-stub').exists()).toBeFalsy()
    })
  })

  describe('footer', () => {
    const backendStatus = { productversion: '3.5.0', versionstring: '3.5.0' }

    it('renders the support card, backend version and version check by default', () => {
      const { wrapper } = getWrapper({ backendStatus })
      expect(wrapper.find('support-card-stub').exists()).toBeTruthy()
      expect(wrapper.text()).toContain('OpenCloud 3.5.0')
      expect(wrapper.findComponent({ name: 'VersionCheck' }).exists()).toBeTruthy()
    })

    it('does not render the support card, backend version and version check in embed mode', () => {
      const { wrapper } = getWrapper({
        backendStatus,
        configOptions: { embed: { enabled: true } }
      })
      expect(wrapper.find('support-card-stub').exists()).toBeFalsy()
      expect(wrapper.text()).not.toContain('OpenCloud 3.5.0')
      expect(wrapper.findComponent({ name: 'VersionCheck' }).exists()).toBeFalsy()
    })

    it('keeps the bottom extension point in embed mode', () => {
      const { wrapper } = getWrapper({
        configOptions: { embed: { enabled: true } },
        extensions: [createExtensionMock('test-bottom-extension', 'app.files.sidebar-nav.bottom')]
      })
      expect(wrapper.find('[data-testid="extension-bottom"]').exists()).toBeTruthy()
    })
  })
})

function getWrapper({
  closed = false,
  route = '/files/spaces',
  extensions = [] as Extension[],
  configOptions = {},
  backendStatus = { productversion: '3.5.0' },
  navItems = sidebarNavItemFixtures as NavItem[],
  floatingActionButton = undefined as FloatingActionButtonExtension,
  stubItems = true
} = {}) {
  const mocks = defaultComponentMocks({ currentRoute: mock({ path: route }) })

  const plugins = defaultPlugins({
    piniaOptions: {
      stubActions: false,
      capabilityState: {
        capabilities: {
          core: {
            status: backendStatus
          }
        }
      },
      configState: {
        options: configOptions
      }
    }
  })

  const { requestExtensions } = useExtensionRegistry()
  vi.mocked(requestExtensions).mockImplementation(({ id }) => {
    if (id.endsWith('.floating-action-button')) {
      return floatingActionButton ? [floatingActionButton] : []
    }
    return extensions
  })

  const options = {
    props: {
      navItems,
      closed
    },
    global: {
      renderStubDefaultSlot: true,
      plugins,
      mocks,
      provide: mocks,
      stubs: { SidebarNavItem: stubItems, SupportCard: true }
    }
  }
  return {
    wrapper: mount(SidebarNav, options),
    // like rendering the nav again, e.g. after visiting another page, with the same stores
    remount: () => mount(SidebarNav, options)
  }
}

function createExtensionMock(id: string, extensionPointId: string) {
  const testId = extensionPointId.includes('.main') ? 'extension-main' : 'extension-bottom'
  return mock<CustomComponentExtension>({
    id,
    type: 'customComponent',
    extensionPointIds: [extensionPointId],
    content: () => [
      h('div', {
        innerHTML: `Extension: ${id}`,
        'data-testid': testId
      })
    ]
  })
}
