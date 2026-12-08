import { useExtensionRegistry, CustomComponentExtension, Extension } from '@opencloud-eu/web-pkg'
import { useSidebarNavStore } from '../../../../src/composables/sidebarNav'
import SidebarNav from '../../../../src/components/SidebarNav/SidebarNav.vue'
import sidebarNavItemFixtures from '../../../__fixtures__/sidebarNavItems'
import { defaultComponentMocks, defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { mock } from 'vitest-mock-extended'
import { h, ref } from 'vue'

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
  backendStatus = { productversion: '3.5.0' }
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
  vi.mocked(requestExtensions).mockReturnValue(extensions)

  return {
    wrapper: mount(SidebarNav, {
      props: {
        navItems: sidebarNavItemFixtures,
        closed
      },
      global: {
        renderStubDefaultSlot: true,
        plugins,
        mocks,
        provide: mocks,
        stubs: { SidebarNavItem: true, SupportCard: true }
      }
    })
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
