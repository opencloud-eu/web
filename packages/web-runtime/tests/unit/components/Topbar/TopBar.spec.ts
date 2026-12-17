import { Capabilities } from '@opencloud-eu/web-client/ocs'
import {
  ApplicationInformation,
  AppMenuItemExtension,
  useExtensionRegistry,
  WebThemeType
} from '@opencloud-eu/web-pkg'
import { mock } from 'vitest-mock-extended'
import { computed, ref } from 'vue'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import TopBar from '../../../../src/components/Topbar/TopBar.vue'
import { defaultComponentMocks, defaultPlugins, shallowMount } from '@opencloud-eu/web-test-helpers'

const mockUseEmbedMode = vi.fn().mockReturnValue({ isEnabled: computed(() => false) })

const mockIsTablet = ref(false)
vi.mock('@opencloud-eu/design-system/composables', async (importOriginal) => {
  const original = await importOriginal<typeof import('@opencloud-eu/design-system/composables')>()
  return { ...original, useIsMobile: () => ({ isTablet: mockIsTablet }) }
})

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  useEmbedMode: vi.fn().mockImplementation(() => mockUseEmbedMode())
}))

describe('Top Bar component', () => {
  afterEach(() => {
    mockIsTablet.value = false
  })

  describe('app name', () => {
    const photosRoute = mock<RouteLocationNormalizedLoaded>({
      name: 'photos-timeline',
      path: '/photos/timeline',
      matched: []
    })
    const apps = { photos: { id: 'photos', name: 'Photos', icon: 'image' } }

    it('shows the name of the current app next to the logo', () => {
      const { wrapper } = getWrapper({ currentRoute: photosRoute, apps })
      expect(wrapper.find('.oc-topbar-app-name').text()).toBe('Photos')
    })
    it('shows the whole name as a title, in case it gets truncated', () => {
      const { wrapper } = getWrapper({ currentRoute: photosRoute, apps })
      expect(wrapper.find('.oc-topbar-app-name [title]').attributes('title')).toBe('Photos')
    })
    it('leaves it out on tablets and phones, where the navigation menu shows it', () => {
      mockIsTablet.value = true
      const { wrapper } = getWrapper({ currentRoute: photosRoute, apps })
      expect(wrapper.find('.oc-topbar-app-name').exists()).toBe(false)
    })
    it('leaves it out together with the logo', () => {
      const { wrapper } = getWrapper({ currentRoute: photosRoute, apps, hideLogo: true })
      expect(wrapper.find('.oc-topbar-app-name').exists()).toBe(false)
    })
  })

  it('hides the applications menu in a guest context', () => {
    const { wrapper } = getWrapper({ userContextReady: false, guestContextReady: true })
    expect(wrapper.find('applications-menu-stub').exists()).toBeFalsy()
  })
  it('links the logo of a guest to their shares', () => {
    const { wrapper } = getWrapper({ userContextReady: false, guestContextReady: true })
    expect((wrapper.vm as any).homeLink).toEqual({ name: 'files-guest-shares' })
  })
  describe('logo', () => {
    it('shows by default', () => {
      const { wrapper } = getWrapper()
      expect(wrapper.find('router-link-stub').exists()).toBeTruthy()
    })
    it('hides when an app is active', () => {
      const { wrapper } = getWrapper({
        currentRoute: getRoute({ name: 'text-editor', contextRouteName: 'files-spaces-generic' })
      })
      expect(wrapper.find('router-link-stub').exists()).toBeFalsy()
    })
    it.each(['files-public-link', 'files-guest-link'])(
      'shows on the account page with an app context (%s)',
      (contextRouteName) => {
        const { wrapper } = getWrapper({
          currentRoute: getRoute({
            name: 'account-preferences',
            parentName: 'account',
            contextRouteName
          })
        })
        expect(wrapper.find('router-link-stub').exists()).toBeTruthy()
      }
    )
    it('hides when disabled via config', () => {
      const { wrapper } = getWrapper({ hideLogo: true })
      expect(wrapper.find('router-link-stub').exists()).toBeFalsy()
    })
    it('links to the configured logo link', () => {
      const { wrapper } = getWrapper({ theme: { logoLink: 'https://example.com' } })
      expect(wrapper.find('router-link-stub').exists()).toBeFalsy()
      expect(wrapper.find('.oc-logo-wrapper a').attributes('href')).toBe('https://example.com')
    })
    it('ignores the configured logo link in embed mode', () => {
      mockUseEmbedMode.mockReturnValueOnce({ isEnabled: computed(() => true) })
      const { wrapper } = getWrapper({ theme: { logoLink: 'https://example.com' } })
      expect(wrapper.find('router-link-stub').exists()).toBeTruthy()
      expect(wrapper.find('.oc-logo-wrapper a').exists()).toBeFalsy()
    })
    it('names the logo link target in its alt text', () => {
      const { wrapper } = getWrapper({
        theme: { name: 'OpenCloud', logoLink: 'https://example.com' }
      })
      expect(wrapper.find('.oc-logo-image').attributes('alt')).toBe(
        'Navigate to https://example.com'
      )
    })
  })
  describe('sidebar toggle', () => {
    it('is enabled on a files route', () => {
      const { wrapper } = getWrapper({
        currentRoute: getRoute({ name: 'files-spaces-generic', parentName: 'files' })
      })
      expect(wrapper.find('side-bar-toggle-stub').attributes('disabled')).toBe('false')
    })
    it.each([
      { name: 'account-preferences', parentName: 'account' },
      { name: 'account-information', parentName: 'account' },
      { name: 'notFound' }
    ])('is disabled on the runtime page $name', (route) => {
      const { wrapper } = getWrapper({ currentRoute: getRoute(route) })
      expect(wrapper.find('side-bar-toggle-stub').attributes('disabled')).toBe('true')
    })
    it('is disabled on an app page that declares to have no sidebar', () => {
      const { wrapper } = getWrapper({
        currentRoute: getRoute({
          name: 'admin-settings-general',
          parentName: 'admin-settings',
          meta: { hasSideBar: false }
        })
      })
      expect(wrapper.find('side-bar-toggle-stub').attributes('disabled')).toBe('true')
    })
  })
  describe('notifications bell', () => {
    it('should display in authenticated context if announced via capabilities', () => {
      const { wrapper } = getWrapper({
        capabilities: {
          notifications: { 'ocs-endpoints': ['list', 'get', 'delete'] }
        }
      })
      expect(wrapper.find('notifications-stub').exists()).toBeTruthy()
    })
    it('should not display in an unauthenticated context', () => {
      const { wrapper } = getWrapper({
        userContextReady: false,
        capabilities: {
          notifications: { 'ocs-endpoints': ['list', 'get', 'delete'] }
        }
      })
      expect(wrapper.find('notifications-stub').exists()).toBeFalsy()
    })
    it('should not display if endpoint list is missing', () => {
      const { wrapper } = getWrapper({
        capabilities: { notifications: { 'ocs-endpoints': [] } }
      })
      expect(wrapper.find('notifications-stub').exists()).toBeFalsy()
    })
  })
  describe('universal access dropdown', () => {
    it.each([
      { easyLanguage: 'https://easy-language.url' },
      { signLanguage: 'https://sign-language.url' }
    ])('shows if a url is set (%o)', (urls) => {
      const { wrapper } = getWrapper({ theme: { urls } })
      expect(wrapper.find('universal-access-dropdown-stub').exists()).toBeTruthy()
    })
    it('hides if no url is set', () => {
      const { wrapper } = getWrapper({ theme: { urls: {} } })
      expect(wrapper.find('universal-access-dropdown-stub').exists()).toBeFalsy()
    })
  })
  it.each(['applications-menu', 'feedback-link', 'notifications', 'user-menu'])(
    'should hide %s when mode is "embed"',
    (componentName) => {
      mockUseEmbedMode.mockReturnValue({
        isEnabled: computed(() => true)
      })

      const { wrapper } = getWrapper()
      expect(wrapper.find(`${componentName}-stub`).exists()).toBeFalsy()
    }
  )
  it.each(['applications-menu', 'feedback-link', 'notifications', 'user-menu'])(
    'should not hide %s when mode is not "embed"',
    (componentName) => {
      mockUseEmbedMode.mockReturnValue({
        isEnabled: computed(() => false)
      })

      const { wrapper } = getWrapper({
        capabilities: {
          notifications: { 'ocs-endpoints': ['list', 'get', 'delete'] }
        }
      })
      expect(wrapper.find(`${componentName}-stub`).exists()).toBeTruthy()
    }
  )
})

function getRoute({
  name,
  parentName,
  contextRouteName,
  meta = {}
}: {
  name: string
  parentName?: string
  contextRouteName?: string
  meta?: RouteLocationNormalizedLoaded['meta']
}) {
  const matched = [parentName, name].filter(Boolean).map((n) => ({ name: n }))
  return mock<RouteLocationNormalizedLoaded>({
    name,
    matched,
    meta,
    query: contextRouteName ? { contextRouteName } : {}
  })
}

const getWrapper = ({
  capabilities = {},
  userContextReady = true,
  guestContextReady = false,
  hideLogo = false,
  currentRoute = mock<RouteLocationNormalizedLoaded>({ name: '', path: '', matched: [] }),
  theme,
  apps = {}
}: {
  capabilities?: Partial<Capabilities['capabilities']>
  userContextReady?: boolean
  guestContextReady?: boolean
  hideLogo?: boolean
  currentRoute?: RouteLocationNormalizedLoaded
  theme?: Partial<WebThemeType>
  apps?: Record<string, ApplicationInformation>
} = {}) => {
  const mocks = { ...defaultComponentMocks({ currentRoute }) }

  const plugins = defaultPlugins({
    piniaOptions: {
      authState: { userContextReady, guestContextReady },
      capabilityState: { capabilities },
      configState: { options: { disableFeedbackLink: false, hideLogo } },
      appsState: { apps },
      ...(theme && { themeState: { currentTheme: theme as WebThemeType } })
    }
  })

  const extensionRegistry = useExtensionRegistry()
  vi.mocked(extensionRegistry.requestExtensions).mockReturnValue([mock<AppMenuItemExtension>()])

  return {
    wrapper: shallowMount(TopBar, {
      props: {
        applicationsList: [
          mock<ApplicationInformation>({
            icon: ''
          })
        ]
      },
      global: {
        plugins,
        stubs: { 'router-link': true, notifications: true },
        mocks,
        provide: mocks
      }
    })
  }
}
