import { mock } from 'vitest-mock-extended'
import { flushPromises } from '@vue/test-utils'
import { Language } from 'vue3-gettext'
import { RawConfig, UppyService, useConfigStore, useMessages } from '@opencloud-eu/web-pkg'
import { MESSAGE_TYPE, SSE_CONNECTED_EVENT } from '@opencloud-eu/web-client/sse'
import { createTestingPinia } from '@opencloud-eu/web-test-helpers'
import { createClientReload, hasBootstrapConfigChanged } from '../../../src/container/clientReload'
import { _resetEmbedConfigCache } from '../../../src/container/bootstrap'
import { loadTheme } from '../../../src/helpers/theme'

vi.mock('../../../src/helpers/theme')

const baseConfig = (): RawConfig => ({
  server: 'https://opencloud.test',
  theme: 'https://opencloud.test/themes/opencloud/theme.json',
  options: {},
  apps: ['files', 'preview'],
  scripts: [],
  styles: []
})

const language = mock<Language>({
  $gettext: (msgid: string) => msgid,
  $ngettext: (msgid: string, plural: string, n: number, params: Record<string, string>) =>
    (n === 1 ? msgid : plural).replace('%{seconds}', params.seconds)
})

const configResponse = (
  config: unknown,
  {
    status = 200,
    etag = 'W/"1"',
    fingerprint
  }: { status?: number; etag?: string; fingerprint?: string } = {}
) =>
  mock<Response>({
    status,
    headers: new Headers({ ETag: etag, ...(fingerprint && { 'X-Web-Fingerprint': fingerprint }) }),
    json: () => Promise.resolve(config)
  })

const mockFetch = (
  config: unknown,
  options?: { status?: number; etag?: string; fingerprint?: string }
) => {
  return vi.spyOn(global, 'fetch').mockResolvedValue(configResponse(config, options))
}

const getWrapper = ({
  isUploadInProgress = false,
  loadedFingerprint,
  loadedEtag
}: { isUploadInProgress?: boolean; loadedFingerprint?: string; loadedEtag?: string } = {}) => {
  const configStore = useConfigStore()
  configStore.loadConfig(baseConfig())
  const messageStore = useMessages()
  const themeStore = mock<any>({ currentTheme: { name: 'OpenCloud' } })
  const uppyService = mock<UppyService>()
  uppyService.isUploadInProgress.mockReturnValue(isUploadInProgress)
  const clientReload = createClientReload({
    configurationPath: '/config.json',
    configStore,
    messageStore,
    themeStore,
    uppyService,
    loadedFingerprint,
    loadedEtag,
    language
  })
  return { clientReload, configStore, messageStore, themeStore, uppyService }
}

describe('clientReload', () => {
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

  describe('handleClientReloadEvent', () => {
    describe('page event with a fingerprint', () => {
      it('is ignored when the page was loaded with that state', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0)
        const { clientReload, messageStore } = getWrapper({ loadedFingerprint: 'new' })

        clientReload.handleClientReloadEvent({ id: '1', mode: 'page', fingerprint: 'new' })
        vi.advanceTimersByTime(60 * 1000)

        expect(messageStore.messages).toHaveLength(0)
      })

      it("doesn't force a reload when the page was loaded with that state", () => {
        vi.spyOn(Math, 'random').mockReturnValue(0)
        const { clientReload, messageStore } = getWrapper({ loadedFingerprint: 'new' })

        clientReload.handleClientReloadEvent({
          id: '1',
          mode: 'page',
          force: true,
          countdown: 3,
          fingerprint: 'new'
        })
        vi.advanceTimersByTime(10 * 1000)

        expect(messageStore.messages).toHaveLength(0)
        expect(reloadMock).not.toHaveBeenCalled()
      })

      it('asks for a reload when the page was loaded with another state', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0)
        const { clientReload, messageStore } = getWrapper({ loadedFingerprint: 'old' })

        clientReload.handleClientReloadEvent({ id: '1', mode: 'page', fingerprint: 'new' })
        vi.advanceTimersByTime(0)

        expect(messageStore.messages).toHaveLength(1)
      })

      it('asks for a reload for an event without fingerprint, e.g. from the command', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0)
        const { clientReload, messageStore } = getWrapper({ loadedFingerprint: 'new' })

        clientReload.handleClientReloadEvent({ id: '1', mode: 'page' })
        vi.advanceTimersByTime(0)

        expect(messageStore.messages).toHaveLength(1)
      })
    })

    it('loads the theme again and applies it within the spread', async () => {
      const theme = { common: { name: 'OpenCloud' } }
      vi.mocked(loadTheme).mockResolvedValue(theme as any)
      const { clientReload, configStore, themeStore } = getWrapper()

      clientReload.handleClientReloadEvent({ id: '1', mode: 'theme', spread: 10 })
      vi.advanceTimersByTime(9999)
      expect(loadTheme).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      await flushPromises()

      expect(loadTheme).toHaveBeenCalledWith(configStore.theme)
      expect(themeStore.initializeThemes).toHaveBeenCalledWith(theme)
    })

    it('keeps the current theme when the theme cannot be loaded', async () => {
      vi.mocked(loadTheme).mockResolvedValue(undefined)
      const { clientReload, themeStore } = getWrapper()

      clientReload.handleClientReloadEvent({ id: '1', mode: 'theme', spread: 0 })
      vi.advanceTimersByTime(0)
      await flushPromises()

      expect(themeStore.initializeThemes).not.toHaveBeenCalled()
    })

    it('sets the announcement without a request', () => {
      const { clientReload, configStore } = getWrapper()
      const fetchSpy = mockFetch(baseConfig())

      clientReload.handleClientReloadEvent({
        id: '1',
        mode: 'announcement',
        announcement: { bannerText: 'Maintenance', infoText: 'Tonight' }
      })

      expect(configStore.options.announcement).toEqual({
        bannerText: 'Maintenance',
        infoText: 'Tonight'
      })
      expect(fetchSpy).not.toHaveBeenCalled()
    })

    it.each([null, undefined])('removes the announcement for %s', (announcement) => {
      const { clientReload, configStore } = getWrapper()
      configStore.options.announcement = { bannerText: 'Maintenance' }

      clientReload.handleClientReloadEvent({ id: '1', mode: 'announcement', announcement })

      expect(configStore.options.announcement).toBeUndefined()
    })

    it('ignores an event it already handled', () => {
      const { clientReload, configStore } = getWrapper()
      clientReload.handleClientReloadEvent({
        id: '1',
        mode: 'announcement',
        announcement: { bannerText: 'First' }
      })

      clientReload.handleClientReloadEvent({
        id: '1',
        mode: 'announcement',
        announcement: { bannerText: 'Second' }
      })

      expect(configStore.options.announcement.bannerText).toBe('First')
    })

    it.each([{}, { id: '1', mode: 'unknown' }, { id: 1, mode: 'config' }, 'text'])(
      'ignores the malformed payload %j',
      (payload) => {
        const { clientReload, messageStore } = getWrapper()
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
        const fetchSpy = mockFetch(baseConfig())

        clientReload.handleClientReloadEvent(payload)
        vi.runAllTimers()

        expect(warnSpy).toHaveBeenCalled()
        expect(fetchSpy).not.toHaveBeenCalled()
        expect(messageStore.messages).toHaveLength(0)
      }
    )

    it('refreshes the configuration within the spread', async () => {
      const { clientReload, configStore } = getWrapper()
      const fetchSpy = mockFetch({
        ...baseConfig(),
        options: { announcement: { bannerText: 'Maintenance' } }
      })

      clientReload.handleClientReloadEvent({ id: '1', mode: 'config', spread: 10 })
      vi.advanceTimersByTime(9999)
      expect(fetchSpy).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      await vi.waitFor(() => expect(configStore.options.announcement).toBeDefined())

      expect(fetchSpy).toHaveBeenCalledTimes(1)
    })

    it('uses a default spread for the configuration', () => {
      const { clientReload } = getWrapper()
      const fetchSpy = mockFetch(baseConfig())

      clientReload.handleClientReloadEvent({ id: '1', mode: 'config' })
      vi.advanceTimersByTime(29999)
      expect(fetchSpy).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)

      expect(fetchSpy).toHaveBeenCalledTimes(1)
    })

    it('refreshes the configuration at once with a spread of 0', () => {
      const { clientReload } = getWrapper()
      const fetchSpy = mockFetch(baseConfig())

      clientReload.handleClientReloadEvent({ id: '1', mode: 'config', spread: 0 })
      vi.advanceTimersByTime(0)

      expect(fetchSpy).toHaveBeenCalledTimes(1)
    })

    it('asks for a reload within the spread, once', () => {
      const { clientReload, messageStore } = getWrapper()

      clientReload.handleClientReloadEvent({ id: '1', mode: 'page', spread: 5 })
      clientReload.handleClientReloadEvent({ id: '2', mode: 'page', spread: 5 })
      vi.advanceTimersByTime(4999)
      expect(messageStore.messages).toHaveLength(0)
      vi.advanceTimersByTime(1)

      expect(messageStore.messages).toHaveLength(1)
      expect(messageStore.messages[0].timeout).toBe(0)
      expect(messageStore.messages[0].actions[0].name).toBe('reload-page')
      expect(reloadMock).not.toHaveBeenCalled()
    })

    it('reloads the page with a forced reload after the countdown', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0)
      const { clientReload, messageStore } = getWrapper()

      clientReload.handleClientReloadEvent({ id: '1', mode: 'page', force: true, countdown: 3 })

      expect(messageStore.messages).toHaveLength(1)
      expect(messageStore.messages[0].desc).toBe('The page reloads in 3 seconds.')
      vi.advanceTimersByTime(2000)
      expect(messageStore.messages[0].desc).toBe('The page reloads in 1 second.')
      expect(reloadMock).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1000)

      expect(reloadMock).toHaveBeenCalledTimes(1)
      expect(messageStore.messages).toHaveLength(1)
    })

    it('tells the user during the countdown that a running upload delays the reload', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0)
      const { clientReload, messageStore } = getWrapper({ isUploadInProgress: true })

      clientReload.handleClientReloadEvent({ id: '1', mode: 'page', force: true, countdown: 3 })

      expect(messageStore.messages[0].desc).toBe(
        'The page reloads in 3 seconds. If an upload is still running then, the reload waits until it is complete.'
      )
    })

    it('waits with a forced reload until the running upload is complete', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0)
      const { clientReload, messageStore, uppyService } = getWrapper({ isUploadInProgress: true })

      clientReload.handleClientReloadEvent({ id: '1', mode: 'page', force: true, countdown: 3 })
      vi.advanceTimersByTime(3000)

      expect(reloadMock).not.toHaveBeenCalled()
      expect(messageStore.messages[0].desc).toBe(
        'The page reloads as soon as the running upload is complete.'
      )

      // no time limit
      vi.advanceTimersByTime(60 * 60 * 1000)
      expect(reloadMock).not.toHaveBeenCalled()

      uppyService.isUploadInProgress.mockReturnValue(false)
      vi.advanceTimersByTime(1000)

      expect(reloadMock).toHaveBeenCalledTimes(1)
    })

    it('reloads right away when an upload ends before the countdown does', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0)
      const { clientReload, messageStore, uppyService } = getWrapper({ isUploadInProgress: true })

      clientReload.handleClientReloadEvent({ id: '1', mode: 'page', force: true, countdown: 3 })
      uppyService.isUploadInProgress.mockReturnValue(false)
      vi.advanceTimersByTime(1000)

      expect(messageStore.messages[0].desc).toBe('The page reloads in 2 seconds.')
      vi.advanceTimersByTime(2000)
      expect(reloadMock).toHaveBeenCalledTimes(1)
    })

    it('limits the countdown of a forced reload to one hour', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0)
      const { clientReload, messageStore } = getWrapper()

      clientReload.handleClientReloadEvent({
        id: '1',
        mode: 'page',
        force: true,
        countdown: 10 ** 12
      })

      expect(messageStore.messages[0].desc).toBe('The page reloads in 3600 seconds.')
      vi.advanceTimersByTime(60 * 60 * 1000)
      expect(reloadMock).toHaveBeenCalledTimes(1)
    })

    it('limits the spread to 24 hours', () => {
      const { clientReload } = getWrapper()
      const fetchSpy = mockFetch(baseConfig())

      // a spread beyond the browser timer limit would make every client act at once
      clientReload.handleClientReloadEvent({ id: '1', mode: 'config', spread: 10 ** 9 })
      vi.advanceTimersByTime(24 * 60 * 60 * 1000 - 1)
      expect(fetchSpy).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)

      expect(fetchSpy).toHaveBeenCalledTimes(1)
    })

    it('lets the earlier deadline win when a second forced reload arrives', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0)
      const { clientReload } = getWrapper()

      clientReload.handleClientReloadEvent({ id: '1', mode: 'page', force: true, countdown: 600 })
      clientReload.handleClientReloadEvent({ id: '2', mode: 'page', force: true, countdown: 3 })
      vi.advanceTimersByTime(3000)

      expect(reloadMock).toHaveBeenCalledTimes(1)
    })

    it('keeps the earlier deadline when a later forced reload arrives', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0)
      const { clientReload } = getWrapper()

      clientReload.handleClientReloadEvent({ id: '1', mode: 'page', force: true, countdown: 3 })
      clientReload.handleClientReloadEvent({ id: '2', mode: 'page', force: true, countdown: 600 })
      vi.advanceTimersByTime(3000)

      expect(reloadMock).toHaveBeenCalledTimes(1)
    })

    it('uses a default countdown for a forced reload', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0)
      const { clientReload, messageStore } = getWrapper()

      clientReload.handleClientReloadEvent({ id: '1', mode: 'page', force: true, countdown: 0 })

      expect(messageStore.messages[0].desc).toBe('The page reloads in 60 seconds.')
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
