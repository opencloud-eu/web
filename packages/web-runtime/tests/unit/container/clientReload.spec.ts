import { flushPromises } from '@vue/test-utils'
import { createTestingPinia } from '@opencloud-eu/web-test-helpers'
import { _resetEmbedConfigCache } from '../../../src/container/bootstrap'
import { loadTheme } from '../../../src/helpers/theme'
import { baseConfig, mockFetch, getWrapper } from './clientReloadHelpers'

vi.mock('../../../src/helpers/theme')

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
})
