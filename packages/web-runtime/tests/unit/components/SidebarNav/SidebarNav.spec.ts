import {
  ApplicationInformation,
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
    mockIsTablet.value = false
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
  describe('in an app with a default width', () => {
    const apps = {
      music: { id: 'music', name: 'Music', sidebarNav: { defaultWidth: 'max' } },
      files: { id: 'files', name: 'Files' }
    } as Record<string, ApplicationInformation>

    it('starts at the default width of the app, whatever the other apps got dragged to', () => {
      const { wrapper } = getWrapper({ route: '/music', apps })
      useSidebarNavStore().setWidth(300)
      expect(wrapper.find('#web-nav-sidebar').attributes('style')).toContain(
        'min-width: 395px; max-width: 395px'
      )
    })
    it('keeps the width the user dragged it to in the app, apart from the other apps', async () => {
      const { wrapper } = getWrapper({ route: '/music', apps })
      useSidebarNavStore().setWidth(320, 'music')
      await wrapper.vm.$nextTick()
      expect(wrapper.find('#web-nav-sidebar').attributes('style')).toContain(
        'min-width: 320px; max-width: 320px'
      )

      const { wrapper: inFiles } = getWrapper({ route: '/files/spaces', apps })
      expect(inFiles.find('#web-nav-sidebar').attributes('style')).toContain(
        'min-width: 230px; max-width: 230px'
      )
    })
  })
  it('keeps its own width in the mobile nav, whatever the user dragged on the desktop', async () => {
    mockIsTablet.value = true
    const { wrapper } = getWrapper()
    useSidebarNavStore().setWidth(395)
    await wrapper.vm.$nextTick()

    expect(wrapper.find('#web-nav-sidebar').attributes('style') || '').not.toContain('395px')
  })

  describe('dynamic extension points', () => {
    it('renders extensions for the top extension point above the floating action button and the nav items', () => {
      const { wrapper } = getWrapper({
        route: '/files/spaces',
        extensions: [createExtensionMock('test-top-extension', 'app.files.sidebar-nav.top')],
        floatingActionButton: mock<FloatingActionButtonExtension>({
          id: 'test-fab',
          type: 'floatingActionButton',
          label: () => 'New',
          mode: () => 'handler',
          isVisible: () => true,
          isDisabled: () => false,
          dropComponent: undefined
        })
      })
      const html = wrapper.html()
      expect(wrapper.find('[data-testid="extension-top"]').exists()).toBeTruthy()
      expect(html.indexOf('extension-top')).toBeLessThan(
        html.indexOf('oc-app-floating-action-button')
      )
      expect(html.indexOf('extension-top')).toBeLessThan(html.indexOf('oc-sidebar-nav'))
    })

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

  describe('app name', () => {
    const apps = { photos: { id: 'photos', name: 'Photos', icon: 'image' } }

    it('heads the navigation menu on tablets and phones', () => {
      mockIsTablet.value = true
      const { wrapper } = getWrapper({ route: '/photos/timeline', apps })
      expect(wrapper.find('.oc-sidebar-nav-app-name').text()).toBe('Photos')
    })
    it('leaves it to the top bar on the desktop', () => {
      const { wrapper } = getWrapper({ route: '/photos/timeline', apps })
      expect(wrapper.find('.oc-sidebar-nav-app-name').exists()).toBe(false)
    })
  })

  describe('expandable content', () => {
    const ExpandableContent = defineComponent({ render: () => h('div') })
    const navItems = [{ ...sidebarNavItemFixtures[0], expandableContent: ExpandableContent }]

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
  stubItems = true,
  apps = {} as Record<string, ApplicationInformation>
} = {}) {
  const mocks = defaultComponentMocks({ currentRoute: mock({ path: route, matched: [] }) })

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
      },
      appsState: { apps }
    }
  })

  const { requestExtensions } = useExtensionRegistry()
  vi.mocked(requestExtensions).mockImplementation(({ id }) => {
    if (id.endsWith('.floating-action-button')) {
      return floatingActionButton ? [floatingActionButton] : []
    }
    return extensions.filter(({ extensionPointIds }) => extensionPointIds?.includes(id))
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
  const testId = `extension-${extensionPointId.split('.').pop()}`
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
