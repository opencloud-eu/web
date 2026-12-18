import { buildApplication, loadApplication, NextApplication } from './application'
import { RouteLocationRaw, Router, RouteRecordNormalized } from 'vue-router'
import { App, computed, watch, WatchStopHandle } from 'vue'
import { loadTheme } from '../helpers/theme'
import { createGettext, GetTextOptions, Language, Translations } from 'vue3-gettext'
import {
  useModals,
  useThemeStore,
  useUserStore,
  UserStore,
  useMessages,
  useSpacesStore,
  useAuthStore,
  AuthStore,
  useCapabilityStore,
  CapabilityStore,
  useExtensionRegistry,
  ExtensionRegistry,
  useAppsStore,
  AppsStore,
  useConfigStore,
  ConfigStore,
  RawConfig,
  useSharesStore,
  useResourcesStore,
  ResourcesStore,
  SpacesStore,
  MessageStore,
  SharesStore,
  ArchiverService,
  RawConfigSchema,
  AppProviderService,
  WebWorkersStore,
  useWebWorkersStore,
  ClientService,
  PasswordPolicyService,
  PreviewService,
  UppyService,
  AppConfigObject,
  resourceIconMappingInjectionKey,
  ResourceIconMapping,
  ClassicApplicationScript,
  UpdatesStore,
  useUpdatesStore,
  Updates,
  useGroupwareConfigStore,
  GroupwareConfigStore,
  RawGroupwareConfigSchema,
  useSideBar,
  LoadingService,
  getExtensionNavItems,
  getBackendVersion,
  getWebVersion
} from '@opencloud-eu/web-pkg'
import { authService } from '../services/auth'
import { MESSAGE_TYPE } from '@opencloud-eu/web-client/sse'
import { getQueryParam } from '../helpers/url'
import PQueue from 'p-queue'
import {
  Icon,
  iconIsDarkInjectionKey,
  isImageIcon,
  toNamedIcon
} from '@opencloud-eu/design-system/helpers'
import {
  onSSEFileLockingEvent,
  onSSEItemRenamedEvent,
  onSSEProcessingFinishedEvent,
  onSSEItemRestoredEvent,
  onSSEItemTrashedEvent,
  onSSEFolderCreatedEvent,
  onSSEFileTouchedEvent,
  onSSEItemMetadataChangedEvent,
  onSSEItemMovedEvent,
  onSSEItemFavoriteAddedEvent,
  onSSEItemFavoriteRemovedEvent,
  onSSESpaceMemberAddedEvent,
  onSSESpaceMemberRemovedEvent,
  onSSESpaceShareUpdatedEvent,
  onSSEShareCreatedEvent,
  onSSEShareRemovedEvent,
  onSSEShareUpdatedEvent,
  onSSELinkCreatedEvent,
  onSSELinkRemovedEvent,
  sseEventWrapper,
  onSSELinkUpdatedEvent,
  onSSEBackchannelLogoutEvent,
  SseEventWrapperOptions,
  onSSESpaceCreatedEvent,
  onSSESpaceDisabledEvent,
  onSSESpaceDeletedEvent,
  onSSESpaceEnabledEvent
} from './sse'
import { loadTranslations, resolveInitialLanguage } from '../helpers/language'
import { bytesToHex, urlJoin } from '@opencloud-eu/web-client'
import { injectGeneratorMeta } from '../helpers/meta'

// Snapshot embed query params on first call so they survive Vue Router
// navigations (the delegated-auth callback redirects to /files/spaces/…,
// which strips the original query string before the second config load).
let cachedEmbedConfig: RawConfig['options']['embed'] | undefined
let cachedHideLogo: boolean | undefined
// the fingerprint of the server state the page was loaded with, see getLoadedFingerprint
let loadedFingerprint: string | undefined
// the ETag of the first config.json, see getLoadedEtag
let loadedEtag: string | undefined

/** Header of config.json with the fingerprint of the configuration and version of the server. */
export const FINGERPRINT_HEADER = 'X-Web-Fingerprint'

/**
 * Returns the fingerprint of the configuration and version of the server the page was loaded
 * with: the one of the first config.json. Later checks don't change it, the page keeps running
 * the code and configuration it loaded.
 */
export const getLoadedFingerprint = () => loadedFingerprint

/** Returns the ETag of the first config.json, so that the first check can get a 304. */
export const getLoadedEtag = () => loadedEtag

export const _resetEmbedConfigCache = () => {
  cachedEmbedConfig = undefined
  cachedHideLogo = undefined
  loadedFingerprint = undefined
  loadedEtag = undefined
}

const getEmbedConfigFromQuery = (
  doesEmbedEnabledOptionExists: boolean
): RawConfig['options']['embed'] => {
  if (cachedEmbedConfig) {
    return cachedEmbedConfig
  }

  const config: RawConfig['options']['embed'] = {}

  if (!doesEmbedEnabledOptionExists) {
    config.enabled = getQueryParam('embed') === 'true'
  }

  // Can enable location picker or file picker in embed mode
  const embedTarget = getQueryParam('embed-target')

  if (embedTarget) {
    config.target = embedTarget
  }

  // Can enable file name input for location picker
  const embedChooseFileName = getQueryParam('embed-choose-file-name')

  config.chooseFileName = embedChooseFileName === 'true'

  // Initial value for file name input in location picker
  const embedChooseFileNameSuggestion = getQueryParam('embed-choose-file-name-suggestion')

  if (embedChooseFileNameSuggestion) {
    config.chooseFileNameSuggestion = embedChooseFileNameSuggestion
  }

  // internal, for vault-aware callers that encrypt what they write
  if (getQueryParam('embed-allow-vault') === 'true') {
    config.allowVault = true
  }

  const embedSubmitButtonTitle = getQueryParam('embed-submit-button-title')
  if (embedSubmitButtonTitle) {
    config.submitButtonTitle = embedSubmitButtonTitle
  }

  const embedFileTypes = getQueryParam('embed-file-types')

  if (embedFileTypes) {
    config.fileTypes = embedFileTypes
      .split(',')
      .map((fileType) => fileType.trim())
      .filter(Boolean)
  }

  const delegateAuthentication = getQueryParam('embed-delegate-authentication')

  if (delegateAuthentication) {
    config.delegateAuthentication = delegateAuthentication === 'true'
  }

  const delegateAuthenticationOrigin = getQueryParam('embed-delegate-authentication-origin')

  if (delegateAuthentication) {
    config.delegateAuthenticationOrigin = delegateAuthenticationOrigin
  }

  cachedEmbedConfig = config
  return config
}

/**
 * fetches the runtime configuration and adds the options of the query string (embed mode, hide-logo)
 *
 * @param path - path to main configuration
 * @param token - access token, if any. config.json is public, so it isn't required
 */
export const fetchConfiguration = async ({
  path,
  token
}: {
  path: string
  token?: string
}): Promise<RawConfig> => {
  const request = await fetch(path, {
    headers: {
      'X-Request-ID': crypto.randomUUID(),
      ...(token && { Authorization: `Bearer ${token}` })
    }
  })
  if (request.status !== 200) {
    throw new Error(`config could not be loaded. HTTP status-code ${request.status}`)
  }
  loadedFingerprint ??= request.headers.get(FINGERPRINT_HEADER) || undefined
  loadedEtag ??= request.headers.get('ETag') || undefined
  return parseConfiguration(request)
}

/**
 * fetches the runtime configuration only if it differs from the one with the given ETag.
 * The server then answers with 304 and no body. config.json is public, so no token is sent.
 *
 * @param path - path to main configuration
 * @param etag - ETag of the configuration fetched last, if any
 * @returns the configuration, undefined if it hasn't changed, and its ETag
 */
export const fetchConfigurationIfChanged = async ({
  path,
  etag
}: {
  path: string
  etag?: string
}): Promise<{ rawConfig?: RawConfig; etag?: string; fingerprint?: string }> => {
  const request = await fetch(path, {
    headers: {
      'X-Request-ID': crypto.randomUUID(),
      ...(etag && { 'If-None-Match': etag })
    },
    // the server marks config.json as not cacheable, the ETag is handled here instead
    cache: 'no-store'
  })
  const responseEtag = request.headers.get('ETag') || undefined
  // also sent with 304: it tells whether the server runs another version or build
  const fingerprint = request.headers.get(FINGERPRINT_HEADER) || undefined
  if (request.status === 304) {
    return { etag: responseEtag || etag, fingerprint }
  }
  if (request.status !== 200) {
    throw new Error(`config could not be loaded. HTTP status-code ${request.status}`)
  }
  return { rawConfig: await parseConfiguration(request), etag: responseEtag, fingerprint }
}

const parseConfiguration = async (request: Response): Promise<RawConfig> => {
  const data = await request.json().catch((error) => {
    throw new Error(`config could not be parsed. ${error}`)
  })

  const rawConfig = RawConfigSchema.parse(data)

  const embedConfigFromQuery = getEmbedConfigFromQuery(
    rawConfig.options?.embed && Object.hasOwn(rawConfig.options.embed, 'enabled')
  )

  // read once: later loads may happen after a navigation that dropped the query string
  cachedHideLogo ??= getQueryParam('hide-logo') === 'true'
  rawConfig.options = {
    ...rawConfig.options,
    embed: { ...rawConfig.options?.embed, ...embedConfigFromQuery },
    hideLogo: cachedHideLogo
  }

  return rawConfig
}

/**
 * fetch runtime configuration, this step is optional, all later steps can use a static
 * configuration object as well
 *
 * @remarks
 * does not check if the configuration is valid, for now be careful until a schema is declared
 *
 * @param path - path to main configuration
 */
export const announceConfiguration = async ({
  path,
  configStore,
  token
}: {
  path: string
  configStore: ConfigStore
  token?: string
}) => {
  configStore.loadConfig(await fetchConfiguration({ path, token }))
}

/**
 * announce applications to the runtime, it takes care that all requirements are fulfilled and then:
 * - bulk loads all application scripts
 * - builds and registers applications one by one (for a stable order)
 * - bulk initializes all applications
 */
export const initializeApplications = async ({
  app,
  configStore,
  router,
  appProviderService,
  appProviderApps
}: {
  app: App
  configStore: ConfigStore
  router: Router
  appProviderService: AppProviderService
  appProviderApps?: boolean
}): Promise<NextApplication[]> => {
  type RawApplication = {
    id?: string
    path?: string
    config?: AppConfigObject
  }
  type ApplicationResponse = {
    appName?: string
    applicationKey: string
    applicationPath: string
    applicationConfig: AppConfigObject
    applicationScript: ClassicApplicationScript
  }

  const appsStore = useAppsStore()
  let applicationKeys: string[] = []
  let applicationResponses: PromiseSettledResult<ApplicationResponse>[] = []
  if (appProviderApps) {
    applicationKeys = appProviderService.appNames.map((appName) => `web-app-external-${appName}`)
    applicationResponses = await Promise.allSettled(
      appProviderService.appNames.map((appName) =>
        loadApplication({
          appName,
          applicationKey: `web-app-external-${appName}`,
          applicationPath: 'web-app-external',
          applicationConfig: {},
          configStore
        })
      )
    )
  } else {
    const rawApplications: RawApplication[] = [
      ...configStore.apps.map((application) => ({
        id: `web-app-${application}`,
        path: `web-app-${application}`
      })),
      ...configStore.externalApps
    ]

    applicationKeys = rawApplications.map((rawApplication) => rawApplication.id)
    applicationResponses = await Promise.allSettled(
      rawApplications.map((rawApplication) =>
        loadApplication({
          applicationKey: rawApplication.id,
          applicationPath: rawApplication.path,
          applicationConfig: rawApplication.config || {},
          configStore
        })
      )
    )
  }
  const applicationScripts = applicationResponses.reduce<ApplicationResponse[]>(
    (acc, applicationResponse, index) => {
      // we don't want to fail hard with the full system when one specific application can't get loaded. only log the error.
      if (applicationResponse.status !== 'fulfilled') {
        console.error(applicationResponse.reason)
        const error =
          applicationResponse.reason instanceof Error
            ? applicationResponse.reason
            : new Error(String(applicationResponse.reason))
        appsStore.registerAppLoadingFailure(applicationKeys[index], error)
      } else {
        acc.push(applicationResponse.value)
      }

      return acc
    },
    []
  )

  // create applications in a stable order, one by one, so that apps and extensions get registered in the same order every time.
  const applications: NextApplication[] = []
  for (const applicationKey of applicationKeys) {
    const applicationResponse = applicationScripts.find(
      (appResponse) => appResponse.applicationKey === applicationKey
    )
    if (!applicationResponse) {
      continue
    }
    try {
      applications.push(
        buildApplication({
          ...applicationResponse,
          app,
          router
        })
      )
    } catch (error) {
      console.error(error)
      appsStore.registerAppLoadingFailure(
        applicationKey,
        error instanceof Error ? error : new Error(String(error))
      )
    }
  }

  await Promise.all(applications.map((application) => application.initialize()))

  return applications
}

/**
 * Bulk activate all applications, all applications are registered, it's safe to request a application api here
 *
 * @param applications
 */
export const announceApplicationsReady = async ({
  app,
  appsStore,
  applications
}: {
  app: App
  appsStore: AppsStore
  applications: NextApplication[]
}): Promise<void> => {
  await Promise.all(applications.map((application) => application.ready()))

  const mapping: ResourceIconMapping = {
    mimeType: {},
    extension: {},
    folderExtension: {}
  }

  appsStore.fileExtensions.forEach((fileExtensions) => {
    const app = appsStore.apps[fileExtensions.app]

    const getIconDefinition = (): Icon => {
      const icon = fileExtensions.icon || app.icon
      const takesAppColor = !!app.color && !isImageIcon(icon)
      if (!takesAppColor) {
        return icon
      }

      return { color: app.color, ...toNamedIcon(icon) }
    }

    if (fileExtensions.mimeType) {
      mapping.mimeType[fileExtensions.mimeType] = getIconDefinition()
    }

    if (fileExtensions.extension) {
      if (fileExtensions.type === 'folder') {
        mapping.folderExtension[fileExtensions.extension] = getIconDefinition()
      } else {
        mapping.extension[fileExtensions.extension] = getIconDefinition()
      }
    }
  })

  app.provide(resourceIconMappingInjectionKey, mapping)
}

/**
 * announce runtime theme to the runtime, this also takes care that the store
 * and designSystem has all needed information to render the customized ui
 *
 * @param themeLocation
 * @param vue
 * @param designSystem
 */
export const announceTheme = async ({
  app,
  designSystem,
  configStore
}: {
  app: App
  designSystem: any
  configStore: ConfigStore
}): Promise<void> => {
  const themeStore = useThemeStore()
  const { initializeThemes } = themeStore

  const webTheme = await loadTheme(configStore.theme)

  initializeThemes(webTheme)

  app.provide(iconIsDarkInjectionKey, () => !!themeStore.currentTheme?.isDark)
  app.use(designSystem)
}

export const announcePiniaStores = () => {
  const appsStore = useAppsStore()
  const authStore = useAuthStore()
  const capabilityStore = useCapabilityStore()
  const extensionRegistry = useExtensionRegistry()
  const configStore = useConfigStore()
  const messagesStore = useMessages()
  const modalStore = useModals()
  const resourcesStore = useResourcesStore()
  const sharesStore = useSharesStore()
  const spacesStore = useSpacesStore()
  const userStore = useUserStore()
  const webWorkersStore = useWebWorkersStore()
  const updatesStore = useUpdatesStore()
  const groupwareConfigStore = useGroupwareConfigStore()
  const sidebarStore = useSideBar()

  return {
    appsStore,
    authStore,
    capabilityStore,
    extensionRegistry,
    configStore,
    resourcesStore,
    messagesStore,
    modalStore,
    sharesStore,
    spacesStore,
    userStore,
    webWorkersStore,
    updatesStore,
    groupwareConfigStore,
    sidebarStore
  }
}

export const announceGettext = ({
  app,
  ...options
}: {
  app: App
} & Partial<GetTextOptions>) => {
  const gettext = createGettext({
    defaultLanguage: resolveInitialLanguage({
      browserLanguage: navigator.language
    }),
    silent: true,
    ...options
  })
  app.use(gettext)
  return gettext
}

export const announceTranslations = async ({
  gettext,
  customTranslations,
  appsStore
}: {
  gettext: Language
  customTranslations?: Translations
  appsStore?: AppsStore
}) => {
  gettext.translations = customTranslations || {}

  await loadTranslations({
    apps: appsStore?.apps || {},
    gettext,
    lang: gettext.current
  })
}

/**
 * announce clientService and inject it into vue
 *
 * @param vue
 * @param configStore
 */
export const announceClientService = ({
  app,
  configStore,
  authStore
}: {
  app: App
  configStore: ConfigStore
  authStore: AuthStore
}): ClientService => {
  const clientService = new ClientService({
    configStore,
    language: app.config.globalProperties.$language,
    authStore
  })
  app.config.globalProperties.$clientService = clientService
  app.provide('$clientService', clientService)
  return clientService
}

export const announceArchiverService = ({
  app,
  configStore,
  userStore,
  authStore,
  capabilityStore
}: {
  app: App
  configStore: ConfigStore
  userStore: UserStore
  authStore: AuthStore
  capabilityStore: CapabilityStore
}): void => {
  app.config.globalProperties.$archiverService = new ArchiverService(
    app.config.globalProperties.$clientService,
    userStore,
    authStore,
    configStore.serverUrl,
    computed(
      () =>
        capabilityStore.filesArchivers || [
          {
            enabled: true,
            version: '1.0.0',
            formats: ['tar', 'zip'],
            archiver_url: urlJoin(configStore.serverUrl, 'index.php/apps/files/ajax/download.php')
          }
        ]
    )
  )

  app.provide('$archiverService', app.config.globalProperties.$archiverService)
}

/**
 * @param vue
 */
export const announceLoadingService = ({ app }: { app: App }): LoadingService => {
  const loadingService = new LoadingService()
  app.config.globalProperties.$loadingService = loadingService
  app.provide('$loadingService', loadingService)
  return loadingService
}

/**
 * announce uppyService and inject it into vue
 *
 * @param vue
 */
export const announceUppyService = ({ app }: { app: App }): void => {
  app.config.globalProperties.$uppyService = new UppyService({
    language: app.config.globalProperties.$language
  })
  app.provide('$uppyService', app.config.globalProperties.$uppyService)
}

/**
 * @param vue
 * @param store
 * @param configStore
 */
export const announcePreviewService = ({
  app,
  configStore,
  userStore,
  authStore
}: {
  app: App
  configStore: ConfigStore
  userStore: UserStore
  authStore: AuthStore
}): void => {
  const clientService = app.config.globalProperties.$clientService
  const previewService = new PreviewService({
    clientService,
    userStore,
    authStore,
    configStore
  })
  app.config.globalProperties.$previewService = previewService
  app.provide('$previewService', previewService)
}

/**
 * announce authService and inject it into vue
 *
 * @param vue
 * @param configStore
 * @param store
 * @param router
 */
export const announceAuthService = ({
  app,
  configStore,
  router,
  userStore,
  authStore,
  capabilityStore,
  webWorkersStore,
  spacesStore
}: {
  app: App
  configStore: ConfigStore
  router: Router
  userStore: UserStore
  authStore: AuthStore
  capabilityStore: CapabilityStore
  webWorkersStore: WebWorkersStore
  spacesStore: SpacesStore
}): void => {
  const ability = app.config.globalProperties.$ability
  const language = app.config.globalProperties.$language
  const clientService = app.config.globalProperties.$clientService
  authService.initialize(
    configStore,
    clientService,
    router,
    ability,
    language,
    userStore,
    authStore,
    capabilityStore,
    webWorkersStore,
    spacesStore
  )
  app.config.globalProperties.$authService = authService
  app.provide('$authService', authService)
}

/**
 * Announce the app provider service (collaborative apps)
 *
 * @param app
 * @param capabilityStore
 * @param clientService
 */
export const announceAppProviderService = ({
  app,
  serverUrl,
  clientService
}: {
  app: App
  serverUrl: string
  clientService: ClientService
}): AppProviderService => {
  const appProviderService = new AppProviderService(serverUrl, clientService)
  app.config.globalProperties.$appProviderService = appProviderService
  app.provide('$appProviderService', appProviderService)
  return appProviderService
}

/**
 * @param vue
 */
export const announcePasswordPolicyService = ({ app }: { app: App }): void => {
  const language = app.config.globalProperties.$language
  const passwordPolicyService = new PasswordPolicyService({ language })
  app.config.globalProperties.passwordPolicyService = passwordPolicyService
  app.provide('$passwordPolicyService', passwordPolicyService)
}

/**
 * announce runtime defaults, this is usual the last needed announcement before rendering the actual ui
 *
 * @param vue
 * @param router
 */
export const announceDefaults = ({
  appsStore,
  extensionRegistry,
  router,
  configStore
}: {
  appsStore: AppsStore
  router: Router
  extensionRegistry: ExtensionRegistry
  configStore: ConfigStore
}): void => {
  // set home route
  const appIds = appsStore.appIds
  let defaultAppId = configStore.options.defaultAppId
  if (!appIds.includes(defaultAppId)) {
    defaultAppId = appIds.find((appId) => appId === 'files') || appIds[0]
  }

  let route: RouteRecordNormalized | RouteLocationRaw = router.getRoutes().find((r) => {
    return r.path.startsWith(`/${defaultAppId}`) && r.meta?.entryPoint === true
  })
  if (!route) {
    route = getExtensionNavItems({ extensionRegistry, appId: defaultAppId })[0]?.route
  }
  if (route) {
    router.addRoute({
      path: '/',
      redirect: () => route
    })
  }
}

/**
 * announce some version numbers
 *
 * @param capabilityStore
 */
export const announceVersions = ({
  capabilityStore
}: {
  capabilityStore: CapabilityStore
}): void => {
  const versions = [getWebVersion(), getBackendVersion({ capabilityStore })].filter(Boolean)
  versions.forEach((version) => {
    console.log(
      `%c ${version} `,
      'background-color: #041E42; color: #FFFFFF; font-weight: bold; border: 1px solid #FFFFFF; padding: 5px;'
    )
  })
}

/**
 * announce updates
 *
 * @param updateStore
 * @param capabilityStore
 * @param configStore
 * @param clientService
 */
export const announceUpdates = async ({
  updatesStore,
  capabilityStore,
  configStore,
  clientService
}: {
  updatesStore: UpdatesStore
  capabilityStore: CapabilityStore
  configStore: ConfigStore
  clientService: ClientService
}): Promise<void> => {
  if (!capabilityStore.capabilities.core['check-for-updates']) {
    return
  }

  try {
    const serverUrlHash = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(configStore.serverUrl)
    )

    updatesStore.setIsLoading(true)
    const { data }: { data: Updates } = await clientService.httpUnAuthenticated.get(
      'https://update.opencloud.eu/server.json',
      {
        headers: {
          'Cache-Control': 'no-cache'
        },
        params: {
          server: bytesToHex(serverUrlHash),
          edition: capabilityStore.status.edition || 'rolling',
          version: capabilityStore.status.productversion
        }
      }
    )

    updatesStore.setUpdates(data)
  } catch (e) {
    console.error(e)
    updatesStore.setHasError(true)
  } finally {
    updatesStore.setIsLoading(false)
  }
}

/**
 * announceCustomScripts injects custom header scripts.
 *
 * @param configStore
 */
export const announceCustomScripts = ({ configStore }: { configStore?: ConfigStore }): void => {
  configStore.scripts.forEach(({ src = '', async = false }) => {
    if (!src) {
      return
    }

    const script = document.createElement('script')
    script.src = src
    script.async = async
    document.head.appendChild(script)
  })
}

/**
 * announceCustomStyles injects custom header styles.
 *
 * @param configStore
 */
export const announceCustomStyles = ({ configStore }: { configStore?: ConfigStore }): void => {
  configStore.styles.forEach(({ href = '' }) => {
    if (!href) {
      return
    }

    const link = document.createElement('link')
    link.href = href
    link.type = 'text/css'
    link.rel = 'stylesheet'
    document.head.appendChild(link)
  })
}

/**
 * announce Groupware.
 *
 * @param clientService
 * @param capabilityStore
 * @param configStore
 * @param groupwareConfigStore
 */
export const announceGroupware = async ({
  clientService,
  configStore,
  capabilityStore,
  groupwareConfigStore
}: {
  clientService: ClientService
  configStore: ConfigStore
  capabilityStore: CapabilityStore
  groupwareConfigStore: GroupwareConfigStore
}) => {
  if (!capabilityStore.capabilities.groupware?.enabled) {
    return
  }
  try {
    const { data } = await clientService.httpAuthenticated.get(configStore.groupwareUrl)
    groupwareConfigStore.loadGroupwareConfig(RawGroupwareConfigSchema.parse(data))
  } catch (e) {
    console.error(`Unable to load groupware config ${e}`)
  }
}

export const registerSSEEventListeners = ({
  language,
  resourcesStore,
  spacesStore,
  messageStore,
  sharesStore,
  clientService,
  previewService,
  configStore,
  userStore,
  authStore,
  router
}: {
  language: Language
  resourcesStore: ResourcesStore
  spacesStore: SpacesStore
  messageStore: MessageStore
  sharesStore: SharesStore
  clientService: ClientService
  previewService: PreviewService
  configStore: ConfigStore
  userStore: UserStore
  authStore: AuthStore
  router: Router
}): WatchStopHandle => {
  const resourceQueue = new PQueue({
    concurrency: configStore.options.concurrentRequests.sse
  })

  const stopFolderWatch = watch(
    () => resourcesStore.currentFolder,
    () => {
      resourceQueue.clear()
    }
  )

  const sseEventWrapperOptions = {
    resourcesStore,
    spacesStore,
    messageStore,
    userStore,
    sharesStore,
    configStore,
    clientService,
    previewService,
    language,
    router,
    resourceQueue,
    authStore
  } satisfies Partial<SseEventWrapperOptions>

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.ITEM_RENAMED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.ITEM_RENAMED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSEItemRenamedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.POSTPROCESSING_FINISHED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.POSTPROCESSING_FINISHED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSEProcessingFinishedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.FILE_LOCKED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.FILE_LOCKED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSEFileLockingEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.FILE_UNLOCKED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.FILE_UNLOCKED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSEFileLockingEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.ITEM_TRASHED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.ITEM_TRASHED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSEItemTrashedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.ITEM_RESTORED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.ITEM_RESTORED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSEItemRestoredEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.ITEM_MOVED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.ITEM_MOVED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSEItemMovedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.ITEM_FAVORITE_ADDED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.ITEM_FAVORITE_ADDED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSEItemFavoriteAddedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.ITEM_FAVORITE_REMOVED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.ITEM_FAVORITE_REMOVED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSEItemFavoriteRemovedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.FOLDER_CREATED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.FOLDER_CREATED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSEFolderCreatedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.FILE_TOUCHED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.FILE_TOUCHED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSEFileTouchedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.ITEM_METADATA_CHANGED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.ITEM_METADATA_CHANGED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSEItemMetadataChangedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.SPACE_CREATED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.SPACE_CREATED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSESpaceCreatedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.SPACE_ENABLED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.SPACE_ENABLED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSESpaceEnabledEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.SPACE_DISABLED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.SPACE_DISABLED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSESpaceDisabledEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.SPACE_DELETED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.SPACE_DELETED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSESpaceDeletedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.SPACE_MEMBER_ADDED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.SPACE_MEMBER_ADDED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSESpaceMemberAddedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.SPACE_MEMBER_REMOVED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.SPACE_MEMBER_REMOVED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSESpaceMemberRemovedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.SPACE_SHARE_UPDATED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.SPACE_SHARE_UPDATED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSESpaceShareUpdatedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.SHARE_CREATED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.SHARE_CREATED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSEShareCreatedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.SHARE_REMOVED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.SHARE_REMOVED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSEShareRemovedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.SHARE_UPDATED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.SHARE_UPDATED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSEShareUpdatedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.LINK_CREATED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.LINK_CREATED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSELinkCreatedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.LINK_REMOVED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.LINK_REMOVED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSELinkRemovedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.LINK_UPDATED, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.LINK_UPDATED,
      msg,
      ...sseEventWrapperOptions,
      method: onSSELinkUpdatedEvent
    })
  )

  clientService.sseAuthenticated.addEventListener(MESSAGE_TYPE.BACKCHANNEL_LOGOUT, (msg) =>
    sseEventWrapper({
      topic: MESSAGE_TYPE.BACKCHANNEL_LOGOUT,
      msg,
      ...sseEventWrapperOptions,
      method: onSSEBackchannelLogoutEvent
    })
  )

  // the listeners themselves are dropped with the SSE client reset
  return stopFolderWatch
}

/**
 * announceGuestContext loads the role definitions and registers SSE listeners
 * whenever a guest context becomes active.
 *
 * @param authStore
 * @param capabilityStore
 * @param clientService
 * @param sharesStore
 * @param spacesStore
 * @param registerSSE
 */
export const announceGuestContext = ({
  authStore,
  capabilityStore,
  clientService,
  sharesStore,
  spacesStore,
  registerSSE
}: {
  authStore: AuthStore
  capabilityStore: CapabilityStore
  clientService: ClientService
  sharesStore: SharesStore
  spacesStore: SpacesStore
  registerSSE: () => WatchStopHandle
}): WatchStopHandle => {
  let stopSSEWatch: WatchStopHandle
  return watch(
    () => authStore.isGuestContext,
    async (isGuestContext, _, onCleanup) => {
      stopSSEWatch?.()
      stopSSEWatch = undefined
      if (!isGuestContext) {
        return
      }

      let superseded = false
      onCleanup(() => {
        superseded = true
      })

      try {
        sharesStore.setGraphRoles(
          await clientService.graphAuthenticated.permissions.listRoleDefinitions()
        )
      } catch (error) {
        console.error('role definitions could not be loaded for the guest', error)
      }

      // guest context ended or restarted while loading
      if (superseded) {
        return
      }

      if (capabilityStore.supportSSE) {
        stopSSEWatch = registerSSE()
      }

      spacesStore.setSpacesInitialized(true)
    },
    {
      immediate: true
    }
  )
}

export const announceCapabilities = async ({
  capabilityStore,
  clientService
}: {
  capabilityStore: CapabilityStore
  clientService: ClientService
}) => {
  try {
    const capabilities = await clientService.ocs.getCapabilities()
    capabilityStore.setCapabilities(capabilities)
    injectGeneratorMeta(capabilityStore)
  } catch (e) {
    console.error(e)
    throw Error('Failed to load capabilities')
  }
}
