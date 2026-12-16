import { mock } from 'vitest-mock-extended'
import { useIsMobile } from '@opencloud-eu/design-system/composables'
import { defaultComponentMocks, defaultPlugins, shallowMount } from '@opencloud-eu/web-test-helpers'
import {
  AppProviderService,
  RequestResult,
  isMessageFromIframe,
  useMessages,
  useRequest,
  useRoute,
  WebThemeType
} from '@opencloud-eu/web-pkg'
import { computed } from 'vue'

import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import App from '../../src/App.vue'
import { RouteLocation } from 'vue-router'
import { flushPromises } from '@vue/test-utils'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  isMessageFromIframe: vi.fn(),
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
  })
  describe('file being processed', () => {
    function getViewModes(makeRequest: ReturnType<typeof vi.fn>) {
      return makeRequest.mock.calls.map(([, url]) =>
        new URL(url, 'https://cloud.test').searchParams.get('view_mode')
      )
    }

    function successfulRequest() {
      return vi.fn().mockResolvedValue({ ok: true, status: 200, data: providerSuccessResponseGet })
    }

    // the test DOM doesn't load the app into the iframe, which would send the message
    function sendEditMessage(wrapper: ReturnType<typeof createShallowMountWrapper>['wrapper']) {
      const iframe = wrapper.find('iframe').element
      vi.mocked(isMessageFromIframe).mockImplementation((_, from) => from === iframe)
      window.dispatchEvent(
        new MessageEvent('message', { data: JSON.stringify({ MessageId: 'UI_Edit' }) })
      )
    }

    it('tells when the app refuses it', async () => {
      const makeRequest = vi.fn().mockResolvedValue({ status: 425 })
      createShallowMountWrapper({ makeRequest, isReadOnly: true, isProcessing: true })
      await flushPromises()

      expect(useMessages().showErrorMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          desc: 'This file is currently being processed and is not yet available for use. Please try again shortly.'
        })
      )
    })

    it('opens it in read mode without an error', async () => {
      const makeRequest = successfulRequest()
      createShallowMountWrapper({ makeRequest, isReadOnly: true, isProcessing: true })
      await flushPromises()

      expect(getViewModes(makeRequest)).toEqual(['read'])
      expect(useMessages().showErrorMessage).not.toHaveBeenCalled()
    })

    it('reopens it in write mode once the processing finished', async () => {
      const makeRequest = successfulRequest()
      const { wrapper } = createShallowMountWrapper({
        makeRequest,
        isReadOnly: true,
        isProcessing: true
      })
      await flushPromises()

      await wrapper.setProps({ isReadOnly: false, isProcessing: false })
      await flushPromises()

      expect(getViewModes(makeRequest)).toEqual(['read', 'write'])
    })

    it('reloads it in read mode once the processing finished without write permissions', async () => {
      const makeRequest = successfulRequest()
      const { wrapper } = createShallowMountWrapper({
        makeRequest,
        isReadOnly: true,
        isProcessing: true
      })
      await flushPromises()

      await wrapper.setProps({ isProcessing: false })
      await flushPromises()

      expect(getViewModes(makeRequest)).toEqual(['read', 'read'])
    })

    it('reloads it in view mode once the processing finished if it opens as preview', async () => {
      const makeRequest = successfulRequest()
      const { wrapper } = createShallowMountWrapper({
        makeRequest,
        space: mock<SpaceResource>({ driveType: 'project' }),
        isReadOnly: true,
        isProcessing: true
      })
      await flushPromises()

      await wrapper.setProps({ isReadOnly: false, isProcessing: false })
      await flushPromises()

      expect(getViewModes(makeRequest)).toEqual(['view', 'view'])
    })

    it('loads the app once the processing finished after the server refused the file', async () => {
      const makeRequest = vi
        .fn()
        .mockResolvedValueOnce({ status: 425 })
        .mockResolvedValue({ ok: true, status: 200, data: providerSuccessResponseGet })
      const { wrapper } = createShallowMountWrapper({
        makeRequest,
        isReadOnly: true,
        isProcessing: true
      })
      await flushPromises()
      expect(useMessages().showErrorMessage).toHaveBeenCalledTimes(1)
      expect(wrapper.find('iframe').exists()).toBe(false)

      await wrapper.setProps({ isProcessing: false })
      await flushPromises()

      expect(getViewModes(makeRequest)).toEqual(['read', 'read'])
      expect(wrapper.find('iframe').attributes('src')).toBe(appUrl)
    })

    it('ignores the edit button of the app while processing', async () => {
      const makeRequest = successfulRequest()
      const { wrapper } = createShallowMountWrapper({
        makeRequest,
        isReadOnly: true,
        isProcessing: true
      })
      await flushPromises()

      sendEditMessage(wrapper)
      await flushPromises()

      expect(getViewModes(makeRequest)).toEqual(['read'])
      expect(useMessages().showErrorMessage).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    it('switches to write mode via the edit button of the app otherwise', async () => {
      const makeRequest = successfulRequest()
      const { wrapper } = createShallowMountWrapper({
        makeRequest,
        space: mock<SpaceResource>({ driveType: 'project' })
      })
      await flushPromises()

      sendEditMessage(wrapper)
      await flushPromises()

      expect(getViewModes(makeRequest)).toEqual(['view', 'write'])
      wrapper.unmount()
    })
  })
})

function createShallowMountWrapper({
  makeRequest = vi.fn().mockResolvedValue({ status: 200 }),
  appName = 'example-app',
  isDark = false,
  isMobile = false,
  space = null,
  isReadOnly = false,
  isProcessing = false
}: {
  makeRequest?: RequestResult['makeRequest']
  appName?: string
  isDark?: boolean
  isMobile?: boolean
  space?: SpaceResource
  isReadOnly?: boolean
  isProcessing?: boolean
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
        space,
        resource: mock<Resource>(),
        isReadOnly,
        isProcessing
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
