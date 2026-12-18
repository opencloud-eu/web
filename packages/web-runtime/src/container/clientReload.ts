import { z } from 'zod'
import isEqual from 'lodash-es/isEqual'
import { Language } from 'vue3-gettext'
import {
  Action,
  ConfigStore,
  Message,
  MessageStore,
  RawConfig,
  UppyService,
  useThemeStore
} from '@opencloud-eu/web-pkg'
import { urlJoin } from '@opencloud-eu/web-client'
import { MESSAGE_TYPE, SSE_CONNECTED_EVENT } from '@opencloud-eu/web-client/sse'
import { fetchConfigurationIfChanged } from './bootstrap'
import { loadTheme } from '../helpers/theme'

type ThemeStore = ReturnType<typeof useThemeStore>

/** Payload of the `client-reload` SSE event. */
const clientReloadEventSchema = z.object({
  id: z.string(),
  mode: z.enum(['announcement', 'config', 'theme', 'page']),
  force: z.boolean().optional(),
  countdown: z.number().nonnegative().optional(),
  spread: z.number().nonnegative().optional(),
  fingerprint: z.string().optional(),
  announcement: z
    .object({
      bannerText: z.string().optional(),
      infoText: z.string().optional()
    })
    .nullable()
    .optional()
})

type ClientReloadEvent = z.infer<typeof clientReloadEventSchema>

// all values in seconds
const defaultCountdown = 60
const defaultConfigSpread = 30
const defaultPageSpread = 60
const reconnectSpread = 10
// upper limits for values from the server: browsers fire timers above about 24.8 days at once,
// and a huge countdown would block every later forced reload of the tab
const maxSpread = 24 * 60 * 60
const maxCountdown = 60 * 60

const focusCheckThrottle = 60 * 1000
const pollInterval = 5 * 60 * 1000

/**
 * Returns a random delay in milliseconds of up to the given number of seconds, so not all
 * clients fetch the configuration or reload at the same time.
 */
function getRandomDelay(seconds: number) {
  return Math.floor(Math.random() * Math.min(seconds, maxSpread) * 1000)
}

/**
 * Checks if the parts of the configuration that only apply while the web UI starts
 * (apps, theme, scripts, styles, translations, OIDC settings, server) differ from the loaded ones.
 * Changes to them need a reload of the page.
 */
export function hasBootstrapConfigChanged(configStore: ConfigStore, rawConfig: RawConfig) {
  const current = {
    server: configStore.serverUrl,
    theme: configStore.theme,
    apps: configStore.apps,
    externalApps: configStore.externalApps,
    customTranslations: configStore.customTranslations,
    openIdConnect: configStore.openIdConnect,
    scripts: configStore.scripts,
    styles: configStore.styles
  }
  const next = {
    server: urlJoin(rawConfig.server || window.location.origin, { trailingSlash: true }),
    theme: rawConfig.theme,
    apps: rawConfig.apps || [],
    externalApps: rawConfig.external_apps || [],
    customTranslations: rawConfig.customTranslations || [],
    openIdConnect: rawConfig.openIdConnect,
    scripts: rawConfig.scripts || [],
    styles: rawConfig.styles || []
  }
  return !isEqual(current, next)
}

/**
 * Keeps the configuration of the web UI up to date while it is open:
 * - handles the `client-reload` SSE event of the server
 * - fetches the configuration again after the SSE connection was lost and is back
 * - fetches the configuration again when the page gets visible again, and periodically
 *   if there is no SSE connection
 */
export function createClientReload({
  configurationPath,
  configStore,
  messageStore,
  themeStore,
  uppyService,
  loadedFingerprint,
  loadedEtag,
  language
}: {
  configurationPath: string
  configStore: ConfigStore
  messageStore: MessageStore
  themeStore: ThemeStore
  uppyService: UppyService
  /** fingerprint of the server state the page was loaded with */
  loadedFingerprint?: string
  /** ETag of the config.json the page was loaded with, so that the first check can get a 304 */
  loadedEtag?: string
  language: Language
}) {
  const { $gettext, $ngettext } = language

  const handledEventIds = new Set<string>()
  let runningRefresh: Promise<void>
  // a refresh was asked for while one was running: run once more afterwards, so that a change
  // made after the running one started isn't missed
  let isRefreshQueued = false
  // ETag of the configuration checked last, so the server can answer an unchanged one with 304
  let lastEtag = loadedEtag
  // counts the announcement events, so that a refresh started before one can't undo it
  let announcementEvents = 0
  let lastAnnouncement: ClientReloadEvent['announcement']
  // the configuration got loaded on startup
  let lastRefresh = Date.now()
  let isBootstrapChangeNoticed = false
  let reloadNotice: Message
  let forcedReloadAt: number
  let forcedReloadTimer: ReturnType<typeof setInterval>
  let sseRegistrations = 0

  const reloadAction: Action = {
    name: 'reload-page',
    icon: 'refresh',
    label: () => $gettext('Reload'),
    isVisible: () => true,
    handler: () => window.location.reload()
  }

  function getReloadNoticeTitle() {
    return $gettext('The configuration of %{product} has changed', {
      product: themeStore.currentTheme?.name || 'OpenCloud'
    })
  }

  function getReloadNoticeDescription() {
    if (!forcedReloadAt) {
      return $gettext('Reload the page to apply it.')
    }
    const seconds = Math.max(0, Math.ceil((forcedReloadAt - Date.now()) / 1000))
    const isUploadInProgress = uppyService.isUploadInProgress()
    if (seconds === 0 && isUploadInProgress) {
      return $gettext('The page reloads as soon as the running upload is complete.')
    }
    const countdown = $ngettext(
      'The page reloads in %{seconds} second.',
      'The page reloads in %{seconds} seconds.',
      seconds,
      { seconds: seconds.toString() }
    )
    if (!isUploadInProgress) {
      return countdown
    }
    return `${countdown} ${$gettext('If an upload is still running then, the reload waits until it is complete.')}`
  }

  /**
   * Shows the notice to reload the page, or updates it if it is already shown.
   */
  function showReloadNotice() {
    const shownNotice = messageStore.messages.find(({ id }) => id === reloadNotice?.id)
    if (shownNotice) {
      shownNotice.desc = getReloadNoticeDescription()
      return
    }
    reloadNotice = messageStore.showMessage({
      title: getReloadNoticeTitle(),
      desc: getReloadNoticeDescription(),
      status: 'warning',
      timeout: 0,
      actions: [reloadAction]
    })
  }

  function updateForcedReload() {
    showReloadNotice()
    // a reload would cancel running uploads, so wait for them without a time limit,
    // checking again with every tick of the timer
    if (Date.now() < forcedReloadAt || uppyService.isUploadInProgress()) {
      return
    }
    clearInterval(forcedReloadTimer)
    forcedReloadTimer = undefined
    // beforeunload handlers (e.g. of an open office document) can still stop the reload,
    // the notice then stays with its reload button
    forcedReloadAt = undefined
    showReloadNotice()
    window.location.reload()
  }

  function scheduleForcedReload(seconds: number) {
    const reloadAt = Date.now() + seconds * 1000
    // the earliest deadline wins
    if (forcedReloadAt && forcedReloadAt <= reloadAt) {
      return
    }
    forcedReloadAt = reloadAt
    if (!forcedReloadTimer) {
      forcedReloadTimer = setInterval(updateForcedReload, 1000)
    }
    updateForcedReload()
  }

  function noticeBootstrapChange() {
    if (!isBootstrapChangeNoticed) {
      isBootstrapChangeNoticed = true
      showReloadNotice()
    }
  }

  /**
   * Fetches the configuration and applies it, if possible without a reload of the page.
   * Otherwise asks the user to reload the page. Errors keep the current configuration.
   */
  function refreshConfiguration() {
    if (runningRefresh) {
      isRefreshQueued = true
      return runningRefresh
    }
    lastRefresh = Date.now()
    const announcementEventsBefore = announcementEvents
    runningRefresh = (async () => {
      try {
        const { rawConfig, etag, fingerprint } = await fetchConfigurationIfChanged({
          path: configurationPath,
          etag: lastEtag
        })
        // another version or build, or other apps or theme: only a reload applies them. The
        // fingerprint shows it even when config.json is unchanged.
        if (fingerprint && loadedFingerprint && fingerprint !== loadedFingerprint) {
          noticeBootstrapChange()
        }
        if (!rawConfig) {
          // unchanged since the last check
          return
        }
        if (hasBootstrapConfigChanged(configStore, rawConfig)) {
          noticeBootstrapChange()
        } else {
          configStore.loadConfig(rawConfig)
          // an announcement event that arrived meanwhile is newer than this response
          if (announcementEvents !== announcementEventsBefore) {
            setAnnouncement(lastAnnouncement)
          }
        }
        lastEtag = etag
      } catch (error) {
        console.warn('The configuration could not be refreshed:', error)
      } finally {
        runningRefresh = undefined
        if (isRefreshQueued) {
          isRefreshQueued = false
          refreshConfiguration()
        }
      }
    })()
    return runningRefresh
  }

  /**
   * Loads the theme again and applies it, e.g. after a new logo was uploaded.
   * The theme chosen by the user stays selected.
   */
  async function refreshTheme() {
    const theme = await loadTheme(configStore.theme)
    if (!theme) {
      // loadTheme logs the error, the current theme stays
      return
    }
    themeStore.initializeThemes(theme)
  }

  function setAnnouncement(announcement: ClientReloadEvent['announcement']) {
    configStore.options.announcement = announcement
      ? { bannerText: announcement.bannerText, infoText: announcement.infoText }
      : undefined
  }

  function handleClientReloadEvent(data: unknown) {
    const result = clientReloadEventSchema.safeParse(data)
    if (!result.success) {
      console.warn('Ignoring a malformed client-reload event:', result.error)
      return
    }
    const event = result.data
    if (handledEventIds.has(event.id)) {
      return
    }
    handledEventIds.add(event.id)

    switch (event.mode) {
      case 'announcement':
        announcementEvents++
        lastAnnouncement = event.announcement
        setAnnouncement(event.announcement)
        return
      case 'config':
        setTimeout(refreshConfiguration, getRandomDelay(event.spread ?? defaultConfigSpread))
        return
      case 'theme':
        setTimeout(refreshTheme, getRandomDelay(event.spread ?? defaultConfigSpread))
        return
      case 'page':
        handlePageEvent(event)
        return
    }
  }

  function handlePageEvent(event: ClientReloadEvent) {
    // the page was loaded after the change: it already has this state
    if (event.fingerprint && event.fingerprint === loadedFingerprint) {
      return
    }
    const spread = event.spread ?? defaultPageSpread
    if (event.force) {
      // the notice shows right away, the spread only extends the countdown
      const delay = getRandomDelay(spread) / 1000
      scheduleForcedReload(Math.min(event.countdown || defaultCountdown, maxCountdown) + delay)
      return
    }
    setTimeout(showReloadNotice, getRandomDelay(spread))
  }

  function onClientReloadEvent(msg: MessageEvent) {
    let data: unknown
    try {
      data = JSON.parse(msg.data)
    } catch (error) {
      console.warn('Ignoring a malformed client-reload event:', error)
      return
    }
    handleClientReloadEvent(data)
  }

  // events might have been missed before the connection was open, or while it was lost
  function onConnected() {
    setTimeout(refreshConfiguration, getRandomDelay(reconnectSpread))
  }

  /**
   * Listens to the events of the given SSE connection. While at least one connection is
   * registered, the periodic check of the configuration pauses.
   */
  function registerSSE(eventSource: EventSource) {
    eventSource.addEventListener(MESSAGE_TYPE.CLIENT_RELOAD, onClientReloadEvent)
    eventSource.addEventListener(SSE_CONNECTED_EVENT, onConnected)
    sseRegistrations++

    return () => {
      eventSource.removeEventListener(MESSAGE_TYPE.CLIENT_RELOAD, onClientReloadEvent)
      eventSource.removeEventListener(SSE_CONNECTED_EVENT, onConnected)
      sseRegistrations--
    }
  }

  function isPageVisible() {
    return document.visibilityState === 'visible'
  }

  // a client without SSE gets the changes on the next visit of the page. clients with SSE don't
  // need this: after a lost connection, the check on reconnect covers what they missed
  function onPageVisible() {
    if (sseRegistrations > 0 || !isPageVisible() || Date.now() - lastRefresh < focusCheckThrottle) {
      return
    }
    refreshConfiguration()
  }

  function onPollInterval() {
    if (sseRegistrations > 0 || !isPageVisible()) {
      return
    }
    refreshConfiguration()
  }

  /**
   * Starts the checks that don't depend on SSE.
   */
  function startFallbackChecks() {
    document.addEventListener('visibilitychange', onPageVisible)
    window.addEventListener('focus', onPageVisible)
    const pollTimer = setInterval(onPollInterval, pollInterval)

    return () => {
      document.removeEventListener('visibilitychange', onPageVisible)
      window.removeEventListener('focus', onPageVisible)
      clearInterval(pollTimer)
    }
  }

  return {
    refreshConfiguration,
    handleClientReloadEvent,
    registerSSE,
    startFallbackChecks
  }
}
