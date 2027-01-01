import { mock } from 'vitest-mock-extended'
import { useIsMobile } from '@opencloud-eu/design-system/composables'
import { defaultComponentMocks, defaultPlugins, shallowMount } from '@opencloud-eu/web-test-helpers'
import {
  AppProviderService,
  RequestResult,
  useRequest,
  useRoute,
  WebThemeType
} from '@opencloud-eu/web-pkg'
import { computed } from 'vue'

import { Resource } from '@opencloud-eu/web-client'
import App from '../../src/App.vue'
import { RouteLocation } from 'vue-router'
import { flushPromises } from '@vue/test-utils'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  useRequest: vi.fn(),
  useRoute: vi.fn()
}))

vi.mock('@opencloud-eu/design-system/composables', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  useIsMobile: vi.fn()
}))

const appUrl = 'https://example.test/d12ab86/loe009157-MzBw'

const providerSuccessResponsePost = {
  app_url: appUrl,
  method: 'POST',
  form_parameters: {
    access_token: 'asdfsadfsadf',
    access_token_ttl: '123456'
  }
}

const providerSuccessResponseGet = {
  app_url: appUrl,
  method: 'GET'
}

describe('The app provider extension', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  it('should fail for unauthenticated users', async () => {
    const makeRequest = vi.fn().mockResolvedValue({
      ok: true,
      status: 401,
      message: 'Login Required'
    })
    const { wrapper } = createShallowMountWrapper({ makeRequest })
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()
    expect(wrapper.html()).toMatchSnapshot()
  })
  it('should be able to load an iFrame via get', async () => {
    const makeRequest = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      data: providerSuccessResponseGet
    })

    const { wrapper } = createShallowMountWrapper({ makeRequest })
    await flushPromises()
    expect(wrapper.html()).toMatchSnapshot()
  })
  it('should be able to load an iFrame via post', async () => {
    const makeRequest = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      data: providerSuccessResponsePost
    })
    const { wrapper } = createShallowMountWrapper({ makeRequest })
    await flushPromises()
    expect(wrapper.html()).toMatchSnapshot()
  })
  it.each([
    { method: 'GET', data: providerSuccessResponseGet },
    { method: 'POST', data: providerSuccessResponsePost }
  ])('allows camera and clipboard access in the iFrame via $method', async ({ data }) => {
    const makeRequest = vi.fn().mockResolvedValue({ ok: true, status: 200, data })
    const { wrapper } = createShallowMountWrapper({ makeRequest })
    await flushPromises()
    expect(wrapper.find('iframe').attributes('allow')).toBe(
      'camera *; clipboard-read *; clipboard-write *'
    )
  })
  describe('page overscroll', () => {
    function getRootOverscroll() {
      return document.documentElement.style.getPropertyValue('overscroll-behavior-y')
    }

    beforeEach(() => {
      document.documentElement.style.removeProperty('overscroll-behavior-y')
    })

    it('disables the vertical page overscroll while the app is open', () => {
      const { wrapper } = createShallowMountWrapper()
      expect(getRootOverscroll()).toBe('none')
      wrapper.unmount()
      expect(getRootOverscroll()).toBe('')
    })
    it('restores a previously set value when the app is closed', () => {
      document.documentElement.style.setProperty('overscroll-behavior-y', 'contain')
      const { wrapper } = createShallowMountWrapper()
      wrapper.unmount()
      expect(getRootOverscroll()).toBe('contain')
    })
  })
  describe('mobile', () => {
    it.each([
      { isMobile: true, expected: true },
      { isMobile: false, expected: false }
    ])('requests the mobile view on mobile screens', async ({ isMobile, expected }) => {
      const makeRequest = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        data: providerSuccessResponsePost
      })
      createShallowMountWrapper({ makeRequest, isMobile })
      await flushPromises()

      const url = new URL(makeRequest.mock.calls[0][1], 'https://cloud.test')
      expect(url.searchParams.get('mobile') === 'true').toBe(expected)
    })
  })
  describe('collabora', () => {
    it.each([
      { isDark: false, expected: 'light' },
      { isDark: true, expected: 'dark' }
    ])('should set the current theme as default', async ({ isDark, expected }) => {
      const makeRequest = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        data: providerSuccessResponsePost
      })
      const { wrapper } = createShallowMountWrapper({ makeRequest, appName: 'collabora', isDark })
      await flushPromises()
      const uiDefaultsInput = wrapper.find('input[name="ui_defaults"]')

      expect(uiDefaultsInput.attributes('value')).toBe(`UITheme=${expected}`)
    })
    it('should set the oc theme colors in the css_variables hidden field', async () => {
      const makeRequest = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        data: providerSuccessResponsePost
      })
      const { wrapper } = createShallowMountWrapper({ makeRequest, appName: 'collabora' })
      await flushPromises()

      const cssVariablesInput = wrapper.find('input[name="css_variables"]')
      expect(cssVariablesInput.html()).toMatchSnapshot()
    })

    it('refreshes the access token and replies to App_TokenExpiring', async () => {
      const makeRequest = vi
        .fn()
        .mockResolvedValueOnce({ status: 200, data: providerSuccessResponsePost })
        .mockResolvedValueOnce({
          status: 200,
          data: {
            app_url: appUrl,
            method: 'POST',
            form_parameters: {
              access_token: 'refreshed-token',
              access_token_ttl: '223456'
            }
          }
        })
      const { wrapper } = createShallowMountWrapper({ makeRequest, appName: 'collabora' })
      await flushPromises()

      const iframe = wrapper.find('iframe').element
      const postMessage = vi.fn()
      Object.defineProperty(iframe, 'contentWindow', { value: { postMessage } })
      const event = new MessageEvent('message', {
        data: JSON.stringify({ MessageId: 'App_TokenExpiring', Values: { Timeout: 60_000 } })
      })
      Object.defineProperty(event, 'source', { value: iframe.contentWindow })

      window.dispatchEvent(event)
      await flushPromises()

      expect(makeRequest).toHaveBeenCalledTimes(2)
      expect(makeRequest.mock.calls[1][0]).toBe('POST')
      expect(makeRequest.mock.calls[1][1]).toBe(makeRequest.mock.calls[0][1])
      const resetCalls = postMessage.mock.calls
        .map(([data]) => JSON.parse(data as string))
        .filter((message) => message.MessageId === 'Reset_Access_Token')
      expect(resetCalls).toHaveLength(1)
      expect(resetCalls[0].Values).toEqual({ token: 'refreshed-token', ttl: '223456' })

      wrapper.unmount()
    })

    it('does not reply when the refreshed app/open response has no access token', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const makeRequest = vi
        .fn()
        .mockResolvedValueOnce({ status: 200, data: providerSuccessResponsePost })
        .mockResolvedValueOnce({
          status: 200,
          data: {
            app_url: appUrl,
            method: 'POST',
            form_parameters: { access_token_ttl: '223456' }
          }
        })
      const { wrapper } = createShallowMountWrapper({ makeRequest, appName: 'collabora' })
      await flushPromises()

      const iframe = wrapper.find('iframe').element
      const postMessage = vi.fn()
      Object.defineProperty(iframe, 'contentWindow', { value: { postMessage } })
      const event = new MessageEvent('message', {
        data: JSON.stringify({ MessageId: 'App_TokenExpiring', Values: { Timeout: 60_000 } })
      })
      Object.defineProperty(event, 'source', { value: iframe.contentWindow })

      window.dispatchEvent(event)
      await flushPromises()

      expect(makeRequest).toHaveBeenCalledTimes(2)
      expect(postMessage).not.toHaveBeenCalled()
      expect(consoleError).toHaveBeenCalledWith(
        'Error refreshing Collabora access token',
        expect.any(Error)
      )

      wrapper.unmount()
    })

    it('removes the Collabora message listeners on unmount', async () => {
      const addEventListener = vi.spyOn(window, 'addEventListener')
      const removeEventListener = vi.spyOn(window, 'removeEventListener')
      const makeRequest = vi
        .fn()
        .mockResolvedValue({ status: 200, data: providerSuccessResponsePost })
      const { wrapper } = createShallowMountWrapper({ makeRequest, appName: 'collabora' })
      await flushPromises()

      const addedMessages = addEventListener.mock.calls
        .filter(([type]) => type === 'message')
        .map(([, listener]) => listener)
      expect(addedMessages.length).toBeGreaterThan(0)

      wrapper.unmount()

      for (const listener of addedMessages) {
        expect(removeEventListener).toHaveBeenCalledWith('message', listener)
      }
      addEventListener.mockRestore()
      removeEventListener.mockRestore()
    })
  })
})

function createShallowMountWrapper({
  makeRequest = vi.fn().mockResolvedValue({ status: 200 }),
  appName = 'example-app',
  isDark = false,
  isMobile = false
}: {
  makeRequest?: RequestResult['makeRequest']
  appName?: string
  isDark?: boolean
  isMobile?: boolean
} = {}) {
  vi.mocked(useIsMobile).mockReturnValue({
    isMobile: computed(() => isMobile),
    isTablet: computed(() => isMobile)
  })
  vi.mocked(useRequest).mockImplementation(() => ({
    makeRequest
  }))
  vi.mocked(useRoute).mockImplementation(() =>
    computed(() => mock<RouteLocation>({ name: `external-${appName}` }))
  )
  const mocks = {
    ...defaultComponentMocks(),
    $appProviderService: mock<AppProviderService>({ appNames: [appName] })
  }

  const capabilities = {
    files: {
      app_providers: [{ apps_url: '/app/list', enabled: true, open_url: '/app/open' }]
    }
  }

  const currentTheme = mock<WebThemeType>()
  currentTheme.isDark = isDark
  currentTheme.designTokens.roles = {
    onSurface: '#111111',
    surface: '#222222',
    onChore: '#333333',
    surfaceContainer: '#444444',
    surfaceContainerHigh: '#555555',
    surfaceContainerHighest: '#666666',
    primary: '#777777',
    onPrimary: '#888888',
    outlineVariant: '#999999'
  }

  return {
    wrapper: shallowMount(App, {
      props: {
        space: null,
        resource: mock<Resource>(),
        isReadOnly: false
      },
      global: {
        plugins: [
          ...defaultPlugins({
            piniaOptions: {
              capabilityState: { capabilities },
              configState: { options: { editor: { openAsPreview: true } } },
              themeState: { currentTheme }
            }
          })
        ],
        provide: mocks,
        mocks
      }
    })
  }
}
