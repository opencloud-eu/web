import { mock } from 'vitest-mock-extended'
import { flushPromises } from '@vue/test-utils'
import { RawConfig, useConfigStore } from '@opencloud-eu/web-pkg'
import { MESSAGE_TYPE, SSE_CONNECTED_EVENT } from '@opencloud-eu/web-client/sse'
import { createTestingPinia } from '@opencloud-eu/web-test-helpers'
import { hasBootstrapConfigChanged } from '../../../src/container/clientReload'
import { _resetEmbedConfigCache } from '../../../src/container/bootstrap'
import { baseConfig, configResponse, mockFetch, getWrapper } from './clientReloadHelpers'

describe('clientReload checks', () => {
  let reloadMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    createTestingPinia({ stubActions: false })
    _resetEmbedConfigCache()
    vi.useFakeTimers()
    // the maximum random delay
    vi.spyOn(Math, 'random').mockReturnValue(1)
    reloadMock = vi.fn()
    Object.defineProperty(window, 'location', {
      value: { origin: 'https://opencloud.test', search: '', reload: reloadMock },
      writable: true
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  describe('hasBootstrapConfigChanged', () => {
    it('is false for the loaded configuration', () => {
      const configStore = useConfigStore()
      configStore.loadConfig(baseConfig())
      expect(hasBootstrapConfigChanged(configStore, baseConfig())).toBe(false)
    })

    it('ignores changed options', () => {
      const configStore = useConfigStore()
      configStore.loadConfig(baseConfig())
      const config = { ...baseConfig(), options: { announcement: { bannerText: 'Hi' } } }
      expect(hasBootstrapConfigChanged(configStore, config)).toBe(false)
    })

    it('ignores a trailing slash of the server', () => {
      const configStore = useConfigStore()
      configStore.loadConfig(baseConfig())
      const config = { ...baseConfig(), server: 'https://opencloud.test/' }
      expect(hasBootstrapConfigChanged(configStore, config)).toBe(false)
    })

    it.each<[string, Partial<RawConfig>]>([
      ['apps', { apps: ['files'] }],
      ['theme', { theme: 'https://opencloud.test/themes/other/theme.json' }],
      ['server', { server: 'https://other.test' }],
      ['scripts', { scripts: [{ src: 'script.js' }] }],
      ['styles', { styles: [{ href: 'style.css' }] }],
      ['customTranslations', { customTranslations: [{ url: 'translations.json' }] }],
      ['openIdConnect', { openIdConnect: { client_id: 'web' } }],
      ['external_apps', { external_apps: [{ id: 'app', path: 'app.js' }] }]
    ])('is true for changed %s', (_, change) => {
      const configStore = useConfigStore()
      configStore.loadConfig(baseConfig())
      expect(hasBootstrapConfigChanged(configStore, { ...baseConfig(), ...change })).toBe(true)
    })
  })

  describe('refreshConfiguration', () => {
    it('applies changed options', async () => {
      const { clientReload, configStore, messageStore } = getWrapper()
      mockFetch({ ...baseConfig(), options: { announcement: { bannerText: 'Maintenance' } } })

      await clientReload.refreshConfiguration()

      expect(configStore.options.announcement.bannerText).toBe('Maintenance')
      expect(messageStore.messages).toHaveLength(0)
    })

    it('fetches without a token, config.json is public', async () => {
      const { clientReload } = getWrapper()
      const fetchSpy = mockFetch(baseConfig())

      await clientReload.refreshConfiguration()

      expect(fetchSpy.mock.calls[0][1].headers).not.toHaveProperty('Authorization')
    })

    it('sends the ETag of the last check and keeps the configuration on 304', async () => {
      const { clientReload, configStore } = getWrapper()
      const fetchSpy = mockFetch(
        { ...baseConfig(), options: { announcement: { bannerText: 'First' } } },
        { etag: 'W/"first"' }
      )

      await clientReload.refreshConfiguration()
      expect(fetchSpy.mock.calls[0][1].headers).not.toHaveProperty('If-None-Match')

      fetchSpy.mockResolvedValue(configResponse(undefined, { status: 304, etag: 'W/"first"' }))
      await clientReload.refreshConfiguration()

      expect(fetchSpy.mock.calls[1][1].headers).toHaveProperty('If-None-Match', 'W/"first"')
      expect(configStore.options.announcement.bannerText).toBe('First')
    })

    it('applies a changed configuration and remembers its ETag', async () => {
      const { clientReload, configStore } = getWrapper()
      const fetchSpy = mockFetch(baseConfig(), { etag: 'W/"first"' })
      await clientReload.refreshConfiguration()

      fetchSpy.mockResolvedValue(
        configResponse(
          { ...baseConfig(), options: { announcement: { bannerText: 'Second' } } },
          { etag: 'W/"second"' }
        )
      )
      await clientReload.refreshConfiguration()
      await clientReload.refreshConfiguration()

      expect(configStore.options.announcement.bannerText).toBe('Second')
      expect(fetchSpy.mock.calls[2][1].headers).toHaveProperty('If-None-Match', 'W/"second"')
    })

    it('asks for a reload once instead of applying changes of the bootstrap configuration', async () => {
      const { clientReload, configStore, messageStore } = getWrapper()
      mockFetch({
        ...baseConfig(),
        apps: ['files'],
        options: { announcement: { bannerText: 'Maintenance' } }
      })

      await clientReload.refreshConfiguration()
      await clientReload.refreshConfiguration()

      expect(configStore.apps).toEqual(['files', 'preview'])
      expect(configStore.options.announcement).toBeUndefined()
      expect(messageStore.messages).toHaveLength(1)
      expect(messageStore.messages[0].desc).toBe('Reload the page to apply it.')
    })

    it('keeps the configuration if it can not be loaded', async () => {
      const { clientReload, configStore } = getWrapper()
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      vi.spyOn(global, 'fetch').mockResolvedValue(mock<Response>({ status: 502 }))

      await clientReload.refreshConfiguration()

      expect(configStore.apps).toEqual(['files', 'preview'])
      expect(warnSpy).toHaveBeenCalled()
    })

    it('runs once more after a refresh asked for while one was running', async () => {
      const { clientReload } = getWrapper()
      let resolveFirst: (r: Response) => void
      const fetchSpy = vi
        .spyOn(global, 'fetch')
        .mockReturnValueOnce(new Promise((resolve) => (resolveFirst = resolve)))
        .mockResolvedValue(configResponse(baseConfig()))

      const first = clientReload.refreshConfiguration()
      // e.g. a config event while a check on focus is running
      clientReload.refreshConfiguration()
      clientReload.refreshConfiguration()
      expect(fetchSpy).toHaveBeenCalledTimes(1)

      resolveFirst(configResponse(baseConfig()))
      await first
      await flushPromises()

      // one more, not one per call
      expect(fetchSpy).toHaveBeenCalledTimes(2)
    })

    it('asks for a reload when the server runs another version, even on 304', async () => {
      const { clientReload, messageStore } = getWrapper({ loadedFingerprint: 'old' })
      mockFetch(undefined, { status: 304, fingerprint: 'new' })

      await clientReload.refreshConfiguration()

      expect(messageStore.messages).toHaveLength(1)
    })

    it('stays quiet when the server runs the loaded version', async () => {
      const { clientReload, messageStore } = getWrapper({ loadedFingerprint: 'same' })
      mockFetch(undefined, { status: 304, fingerprint: 'same' })

      await clientReload.refreshConfiguration()

      expect(messageStore.messages).toHaveLength(0)
    })

    it('sends the ETag of the config.json the page was loaded with on the first check', async () => {
      const { clientReload } = getWrapper({ loadedEtag: 'W/"loaded"' })
      const fetchSpy = mockFetch(undefined, { status: 304 })

      await clientReload.refreshConfiguration()

      expect(fetchSpy.mock.calls[0][1].headers).toHaveProperty('If-None-Match', 'W/"loaded"')
    })

    it('keeps an announcement that arrived while the refresh was running', async () => {
      const { clientReload, configStore } = getWrapper()
      let resolveFetch: (r: Response) => void
      vi.spyOn(global, 'fetch').mockReturnValueOnce(
        new Promise((resolve) => (resolveFetch = resolve))
      )

      const refresh = clientReload.refreshConfiguration()
      clientReload.handleClientReloadEvent({
        id: '1',
        mode: 'announcement',
        announcement: { bannerText: 'New' }
      })
      // the response was produced before the announcement changed
      resolveFetch(
        configResponse({ ...baseConfig(), options: { announcement: { bannerText: 'Old' } } })
      )
      await refresh

      expect(configStore.options.announcement.bannerText).toBe('New')
    })
  })

  describe('registerSSE', () => {
    const createEventSource = () => {
      const listeners: Record<string, ((event: MessageEvent) => void)[]> = {}
      const eventSource = mock<EventSource>({
        addEventListener: vi.fn((type: string, listener: (event: MessageEvent) => void) => {
          listeners[type] = [...(listeners[type] || []), listener]
        }) as EventSource['addEventListener'],
        removeEventListener: vi.fn((type: string, listener: (event: MessageEvent) => void) => {
          listeners[type] = listeners[type].filter((l) => l !== listener)
        }) as EventSource['removeEventListener']
      })
      const emit = (type: string, data = '') =>
        listeners[type]?.forEach((l) => l(new MessageEvent(type, { data })))
      return { eventSource, emit }
    }

    it('handles client-reload events', () => {
      const { clientReload, configStore } = getWrapper()
      const { eventSource, emit } = createEventSource()
      clientReload.registerSSE(eventSource)

      emit(
        MESSAGE_TYPE.CLIENT_RELOAD,
        JSON.stringify({ id: '1', mode: 'announcement', announcement: { bannerText: 'Hi' } })
      )

      expect(configStore.options.announcement.bannerText).toBe('Hi')
    })

    it('ignores client-reload events that are no JSON', () => {
      const { clientReload } = getWrapper()
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { eventSource, emit } = createEventSource()
      clientReload.registerSSE(eventSource)

      emit(MESSAGE_TYPE.CLIENT_RELOAD, '{')

      expect(warnSpy).toHaveBeenCalled()
    })

    it('refreshes the configuration after a reconnect', () => {
      const { clientReload } = getWrapper()
      const fetchSpy = mockFetch(baseConfig())
      const { eventSource, emit } = createEventSource()
      clientReload.registerSSE(eventSource)

      emit(SSE_CONNECTED_EVENT)
      vi.advanceTimersByTime(10000)

      expect(fetchSpy).toHaveBeenCalledTimes(1)
    })

    it('removes its listeners', () => {
      const { clientReload } = getWrapper()
      const fetchSpy = mockFetch(baseConfig())
      const { eventSource, emit } = createEventSource()
      const stop = clientReload.registerSSE(eventSource)

      stop()
      emit(SSE_CONNECTED_EVENT)
      vi.runAllTimers()

      expect(fetchSpy).not.toHaveBeenCalled()
    })
  })

  describe('startFallbackChecks', () => {
    let stopFallbackChecks: () => void

    afterEach(() => {
      stopFallbackChecks?.()
    })

    it('refreshes the configuration on focus at most once a minute', async () => {
      const { clientReload } = getWrapper()
      const fetchSpy = mockFetch(baseConfig())
      stopFallbackChecks = clientReload.startFallbackChecks()

      window.dispatchEvent(new Event('focus'))
      expect(fetchSpy).not.toHaveBeenCalled()

      vi.advanceTimersByTime(60000)
      window.dispatchEvent(new Event('focus'))
      document.dispatchEvent(new Event('visibilitychange'))
      await flushPromises()

      expect(fetchSpy).toHaveBeenCalledTimes(1)
    })

    it('does not refresh the configuration on focus with an SSE connection', async () => {
      const { clientReload } = getWrapper()
      const fetchSpy = mockFetch(baseConfig())
      clientReload.registerSSE(mock<EventSource>())
      stopFallbackChecks = clientReload.startFallbackChecks()

      vi.advanceTimersByTime(60000)
      window.dispatchEvent(new Event('focus'))
      document.dispatchEvent(new Event('visibilitychange'))
      await flushPromises()

      expect(fetchSpy).not.toHaveBeenCalled()
    })

    it('polls the configuration without an SSE connection', () => {
      const { clientReload } = getWrapper()
      const fetchSpy = mockFetch(baseConfig())
      stopFallbackChecks = clientReload.startFallbackChecks()

      vi.advanceTimersByTime(5 * 60 * 1000)

      expect(fetchSpy).toHaveBeenCalledTimes(1)
    })

    it('does not poll the configuration with an SSE connection', () => {
      const { clientReload } = getWrapper()
      const fetchSpy = mockFetch(baseConfig())
      clientReload.registerSSE(mock<EventSource>())
      stopFallbackChecks = clientReload.startFallbackChecks()

      vi.advanceTimersByTime(5 * 60 * 1000)

      expect(fetchSpy).not.toHaveBeenCalled()
    })
  })
})
