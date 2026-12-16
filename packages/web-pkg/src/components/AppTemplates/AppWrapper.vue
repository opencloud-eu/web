<template>
  <main :id="applicationId" class="app-wrapper h-full rounded-xl" @keydown.esc.stop="closeApp">
    <h1 class="sr-only" v-text="pageTitle" />
    <oc-hidden-announcer ref="savingAnnouncer" />
    <app-loading-spinner v-if="isLoading" />
    <no-content-message
      v-else-if="isNotFoundError"
      id="app-wrapper-not-found-message"
      img-src="images/illustrations/404.svg"
    >
      <template #message>
        <span v-text="$gettext('Resource not found')" />
      </template>
      <template #callToAction>
        <p
          class="mt-0"
          v-text="
            $gettext('We went looking everywhere, but were unable to find the selected resource.')
          "
        />
      </template>
    </no-content-message>
    <error-screen v-else-if="error" :message="error.message" />
    <div v-else class="flex size-full flex-col">
      <div class="flex min-h-0 flex-1">
        <slot
          class="app-wrapper-content size-full"
          :class="{ 'w-[calc(100%-360px)]': isSideBarOpen && !isMobile }"
          v-bind="slotAttrs"
        />
        <file-side-bar :space="space" />
      </div>
      <p
        v-if="isProcessing"
        class="app-wrapper-processing-notice flex items-center gap-2 m-0 px-4 py-2 text-sm bg-role-surface-container text-role-on-surface-variant border-t border-role-outline-variant"
        role="status"
      >
        <oc-icon name="information" fill-type="line" size-class="size-4" class="shrink-0" />
        <span v-text="processingNotice" />
      </p>
    </div>
  </main>
</template>

<script setup lang="ts">
import {
  Ref,
  defineComponent,
  onBeforeUnmount,
  ref,
  unref,
  watch,
  computed,
  onMounted,
  markRaw,
  useTemplateRef
} from 'vue'
import { DateTime, Duration } from 'luxon'
import { useTask } from 'vue-concurrency'
import { useGettext } from 'vue3-gettext'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRouter } from 'vue-router'
import { useEventListener, useIntervalFn } from '@vueuse/core'

import AppTopBar from '../AppTopBar.vue'
import ErrorScreen from './PartialViews/ErrorScreen.vue'
import NoContentMessage from '../NoContentMessage.vue'
import AppLoadingSpinner from '../AppLoadingSpinner.vue'
import FileSideBar from '../SideBar/FileSideBar.vue'
import {
  UrlForResourceOptions,
  queryItemAsString,
  useAppDefaults,
  useClientService,
  useRoute,
  useRouteParam,
  useRouteQuery,
  useSelectedResources,
  useSideBar,
  useModals,
  useMessages,
  useSpacesStore,
  useAppsStore,
  useConfigStore,
  useResourcesStore,
  FileContentOptions,
  FileActionOptions,
  useLoadingService,
  useFileActionsSave,
  useSharesStore,
  useEventBus,
  Action,
  FileAction,
  Modifier,
  Key,
  useAppMeta,
  useGetResourceContext,
  useAuthStore,
  useAuthService,
  useKeyboardActions,
  useExtensionRegistry,
  CustomComponentExtension,
  useFileActions
} from '../../composables'
import { AppWrapperSlotHandlers, AppWrapperSlotProps, YjsOptions } from './types'
import { isResourceSupportedByFileExtension } from '../../apps'
import { useAppWrapperYjs } from './useAppWrapperYjs'
import { isWritable, useAppWrapperProcessing } from './useAppWrapperProcessing'
import {
  Resource,
  SpaceResource,
  buildIncomingShareResource,
  call,
  isPersonalSpaceResource,
  isProjectSpaceResource,
  isPublicSpaceResource,
  isShareSpaceResource,
  PublicSpaceResource,
  urlJoin,
  basename,
  dirname
} from '@opencloud-eu/web-client'
import { HttpError } from '@opencloud-eu/web-client'
import { useFileActionsOpenWithApp } from '../../composables'
import { ResourceNotFoundError } from '../../errors'
import { UnsavedChangesModal } from '../Modals'
import {
  decodeTextContent,
  formatFileSize,
  getLocaleFromLanguage,
  getSharedDriveItem,
  renameResource,
  type ResourcesChangedEvent,
  resourcesChangedEventTopic,
  setCurrentUserShareSpacePermissions
} from '../../helpers'
import toNumber from 'lodash-es/toNumber'
import { useIsMobile } from '@opencloud-eu/design-system/composables'
import { storeToRefs } from 'pinia'
import { DriveItem } from '@opencloud-eu/web-client/graph/generated'

/** Keeps the progress bar of a fast save from flickering. */
const MIN_SAVING_PROGRESS_DURATION = 1000

const {
  applicationId,
  urlForResourceOptions = null,
  fileContentOptions = null,
  wrappedComponent = null,
  importResourceWithExtension = () => null,
  disableAutoSave = false,
  yjs = null
} = defineProps<{
  applicationId: string
  urlForResourceOptions?: UrlForResourceOptions
  fileContentOptions?: FileContentOptions
  wrappedComponent?: ReturnType<typeof defineComponent>
  importResourceWithExtension?: (resource: Resource) => string
  disableAutoSave?: boolean
  /**
   * Opt the app into collaborative editing. When set, the wrapper owns the
   * Yjs session and hands `ydoc` / `awareness` to the wrapped component.
   */
  yjs?: YjsOptions
}>()

const { $gettext, current: currentLanguage } = useGettext()
const appsStore = useAppsStore()
const { showMessage, showErrorMessage } = useMessages()
const router = useRouter()
const currentRoute = useRoute()
const clientService = useClientService()
const loadingService = useLoadingService()
const { getResourceContext } = useGetResourceContext()
const { selectedResources } = useSelectedResources()
const { dispatchModal } = useModals()
const spacesStore = useSpacesStore()
const authStore = useAuthStore()
const authService = useAuthService()
const configStore = useConfigStore()
const resourcesStore = useResourcesStore()
const sharesStore = useSharesStore()
const eventBus = useEventBus()
const { isMobile } = useIsMobile()
const sidebarStore = useSideBar()
const { isSideBarOpen } = storeToRefs(sidebarStore)
const { getExtensionActions } = useFileActions()

const { actions: openWithAppActions } = useFileActionsOpenWithApp({
  appId: applicationId
})

const noResourceLoading = computed(() => {
  // component has its own way to load the resource(s)
  return Boolean(wrappedComponent.emits?.includes('update:resource'))
})

const resource: Ref<Resource> = ref()
const space: Ref<SpaceResource> = ref()
const currentETag = ref('')
const url = ref('')
const loading = ref(!unref(noResourceLoading))
const loadingError: Ref<Error> = ref()
// apps that load their files themselves (e.g. the preview) report errors via the folder loading
const error = computed(() => unref(loadingError) || unref(folderLoadingError))
const isNotFoundError = computed(() => {
  const e = unref(error)
  return e instanceof ResourceNotFoundError || (e as HttpError)?.statusCode === 404
})
const isReadOnly = ref(false)
const savingAnnouncer = useTemplateRef('savingAnnouncer')
/** The loaded text is not valid UTF-8, see `getFileContentsAsText`. */
const isLossyContent = ref(false)
const serverContent = ref<unknown>()
const currentContent = ref<unknown>()
/**
 * Id of the resource `currentContent` was fetched for. `resource` is swapped
 * ahead of the body; the Yjs session's `enabled` gate compares the two.
 */
const contentResourceId = ref<string>()
/**
 * Id of the resource all slot data (content, url) was loaded for. Keys the wrapped component, so
 * it remounts on a file switch but stays mounted on a save, which only replaces `resource`.
 */
const loadedResourceId = ref<string>()
let resourcesChangedEventToken = ''
/**
 * The open file was moved to the trash, so it can't be saved anymore: the PUT would fail or even
 * recreate it. Reset on file change: apps like the preview stay mounted and move on to the next
 * file, which an undo may bring back.
 */
let isResourceDeleted = false
let appOnDeleteResourceCallback: (() => void) | null = null
let appOnSaveCallback: ((content: unknown) => void | Promise<void>) | null = null
let appOnFlushContentCallback: (() => void | Promise<void>) | null = null

const extensionRegistry = useExtensionRegistry()
const topBarExtensionId = 'app.app-wrapper.app-top-bar'
const appBarExtension = computed<CustomComponentExtension[]>(() => {
  if (unref(loading) || unref(loadingError) || !unref(resource)) {
    return []
  }
  return [
    {
      id: topBarExtensionId,
      type: 'customComponent',
      extensionPointIds: ['app.runtime.header.left'],
      content: markRaw(AppTopBar),
      componentProps: () => ({
        resource: unref(resource),
        mainActions: [unref(topBarSaveAction)],
        dropDownMenuSections: unref(dropDownMenuSections),
        dropDownActionOptions: unref(actionOptions),
        onClose: () => {
          closeApp()
        }
      })
    }
  ]
})

const unregisterAppBarExtension = extensionRegistry.registerExtensions(appBarExtension)

const isEditor = computed(() => {
  // A collaborative app drives its content through the Yjs session instead
  // of `update:currentContent`, so opting in makes it an editor.
  return Boolean(yjs) || Boolean(wrappedComponent.emits?.includes('update:currentContent'))
})

const hasProp = (name: string) => {
  return Boolean(Object.keys(wrappedComponent.props).includes(name))
}

const preventUnload = (e: Event) => {
  e.preventDefault()
}

const {
  applicationConfig,
  closeApp,
  currentFileContext,
  getFileContents,
  getFileInfo,
  getUrlForResource,
  putFileContents,
  replaceInvalidFileRoute,
  revokeUrl,
  activeFiles,
  loadFolderForFileContext,
  isFolderLoading,
  folderLoadingError
} = useAppDefaults({
  applicationId
})

// Escape within <main> is handled there. The top bar lives in the runtime header outside of it,
// and a click on non focusable content (e.g. a preview) leaves the focus on the body.
function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented) {
    return
  }
  if (document.querySelector("[aria-modal='true']")) {
    return
  }
  const target = event.target as Element
  if (target !== document.body && !target.closest?.('.oc-app-top-bar')) {
    return
  }
  closeApp()
}

useEventListener(document, 'keydown', onDocumentKeydown)

/**
 * Loads text as raw bytes and decodes it here: the browser would replace bytes that are not valid
 * UTF-8 (e.g. in a Latin-1 file) with U+FFFD, and a save would write those back.
 */
async function getFileContentsAsText(
  fileContext: Parameters<typeof getFileContents>[0],
  options: FileContentOptions = {}
) {
  if (options.responseType && options.responseType !== 'text') {
    return getFileContents(fileContext, options)
  }
  const response = await getFileContents(fileContext, { ...options, responseType: 'arraybuffer' })
  const { text, isLossless } = decodeTextContent(response.body)
  return { ...response, body: text, isLossless }
}

/** The loaded file as the resources store knows it. Renames from this or other tabs land there. */
const storedResource = computed(() =>
  resourcesStore.resources.find(({ id }) => id === unref(loadedResourceId))
)

const { isProcessing, processingNotice, getContents } = useAppWrapperProcessing({
  resource,
  space,
  storedResource,
  isLoading: loading,
  isEnabled: !unref(noResourceLoading),
  hasContent: unref(hasProp('currentContent')),
  fileContentOptions,
  getUrlForResource,
  revokeUrl,
  onFinished: onProcessingFinished,
  onFailed: (error) => {
    loadingError.value = error
    loading.value = false
  }
})

const isDirty = computed(() => {
  if (unref(isReadOnly)) {
    return false
  }
  return unref(currentContent) !== unref(serverContent)
})

const {
  session: yjsSession,
  isSessionReady,
  effectiveReadOnly,
  isConflicted,
  reconcileConflict
} = useAppWrapperYjs({
  yjs,
  applicationId,
  resource,
  isReadOnly,
  isLossyContent,
  isProcessing,
  isDirty,
  loading,
  loadingError,
  contentResourceId,
  currentContent,
  serverContent,
  currentETag,
  currentFileContext,
  fileContentOptions,
  getFileContents: getFileContentsAsText,
  putFileContents,
  applySavedResource,
  runSaveCallback,
  onConflict: showExternalUpdateConflict,
  isSaving: () => saveFileTask.isRunning,
  onExternalUpdateApplied: () => {
    showMessage({
      title: $gettext('File updated'),
      desc: $gettext(
        'This file was updated outside this window. The editor now shows the latest version.'
      )
    })
  }
})

// Keep the loading screen up until the Yjs session is synced and hydrated,
// so the wrapped component always mounts against a ready Y.Doc. A load
// failure short-circuits: it leaves the session disabled, so waiting on it
// would keep the error screen from ever showing.
const isLoading = computed(() => {
  if (unref(error)) return false
  return unref(loading) || !unref(isSessionReady)
})

/**
 * The Yjs session reports doc changes debounced, so `isDirty` and `currentContent` lag behind
 * the last keystrokes. Let it catch up before deciding about unsaved work.
 */
function flushPendingContent() {
  yjsSession?.flushContent()
}

/**
 * Brings `currentContent` and `isDirty` up to date: the app emits the edits it turns into content
 * only on demand, then the session catches up. Resolves to false when the app failed and may hold
 * back edits. A save would report them as saved, so callers drop it, and the user is told unless
 * `reportFailure` is false.
 */
async function flushContent({ reportFailure = true } = {}) {
  try {
    await appOnFlushContentCallback?.()
  } catch (e) {
    console.error('Error running the app flush content callback', e)
    if (reportFailure) {
      showErrorMessage({
        title: $gettext('Failed to save »%{resource}«', { resource: unref(resource).name }),
        desc: $gettext('The app could not provide your latest changes.')
      })
    }
    return false
  }
  flushPendingContent()
  return true
}

// `beforeunload` can't wait for a flush, so a pending change counts as unsaved there.
// Remote edits leave changes pending for read-only users too, which they can't save anyway.
const hasUnsavedWork = computed(
  () => unref(isDirty) || (!unref(isReadOnly) && unref(yjsSession?.hasPendingContent))
)

// Prevent reload if there are changes
useEventListener(() => (unref(hasUnsavedWork) ? window : null), 'beforeunload', preventUnload)

const { applicationMeta } = useAppMeta({ applicationId, appsStore })

const fileSizeLimit = computed(() => {
  return unref(applicationMeta).meta?.fileSizeLimit
})

const pageTitle = computed(() => {
  const { name: appName } = unref(applicationMeta)

  return $gettext(`%{appName} for %{fileName}`, {
    appName: $gettext(appName),
    fileName: unref(unref(currentFileContext).fileName)
  })
})

const driveAliasAndItem = useRouteParam('driveAliasAndItem')
const fileIdQueryItem = useRouteQuery('fileId')
const fileId = computed(() => {
  return queryItemAsString(unref(fileIdQueryItem))
})

const addMissingDriveAliasAndItem = async () => {
  const id = unref(fileId)
  const { space, path } = await getResourceContext(id)
  const driveAliasAndItem = space.getDriveAliasAndItem({ path } as Resource)

  if (isPersonalSpaceResource(space)) {
    return router.replace({
      params: {
        ...unref(currentRoute).params,
        driveAliasAndItem
      },
      query: {
        ...unref(currentRoute).query,
        fileId: id,
        contextRouteName: 'files-spaces-generic',
        contextRouteParams: { driveAliasAndItem: dirname(driveAliasAndItem) } as any
      }
    })
  }

  // user context routes would end the guest session
  let contextRouteName = path === '/' ? 'files-shares-with-me' : 'files-spaces-generic'
  if (authStore.isGuestContext) {
    contextRouteName = path === '/' ? 'files-guest-shares' : 'files-guest-link'
  }

  return router.replace({
    params: {
      ...unref(currentRoute).params,
      driveAliasAndItem
    },
    query: {
      ...unref(currentRoute).query,
      fileId: id,
      contextRouteName,
      ...(isShareSpaceResource(space) && { shareId: space.id }),
      contextRouteParams: {
        driveAliasAndItem: dirname(driveAliasAndItem)
      } as any,
      contextRouteQuery: {
        ...(isShareSpaceResource(space) && { shareId: space.id })
      } as any
    }
  })
}

function isPublicLinkRoot(resource: Resource) {
  return isPublicSpaceResource(unref(space)) && resource.isFolder && resource.path === '/'
}

function isResourceSupportedByApp(resource: Resource) {
  return appsStore.fileExtensions.some((fileExtension) => {
    if (fileExtension.app !== applicationId) {
      return false
    }
    // The root of a public folder link is named after the link token, so its extension is unknown.
    // Folder contents are never embedded, so the folder registration is enough.
    if (isPublicLinkRoot(resource)) {
      return fileExtension.type === 'folder' && fileExtension.canOpen?.(resource) !== false
    }
    return isResourceSupportedByFileExtension(resource, fileExtension)
  })
}

/** Resolves to whether the resource got loaded, i.e. no error and no redirect to authenticate. */
const loadResourceTask = useTask(function* (signal) {
  try {
    yield* loadResource(signal)
    return true
  } catch (e) {
    let error = e
    // e.g. a changed public link password, for which the auth service asks again
    if ((e as HttpError)?.statusCode === 401) {
      const { fullPath } = unref(currentRoute)
      let renewed = false
      try {
        renewed = yield* call(authService.handleAuthError(unref(currentRoute), e))
      } catch (authError) {
        console.error(authError)
      }
      // resolves false both after a redirect and when giving up, only the route tells them apart
      if (unref(currentRoute).fullPath !== fullPath) {
        return false
      }
      if (renewed) {
        try {
          yield* loadResource(signal)
          return true
        } catch (retryError) {
          error = retryError
        }
      }
    }
    console.error(error)
    loadingError.value = error
    loading.value = false
    return false
  }
}).restartable()

function* loadResource(signal: AbortSignal) {
  if (!unref(driveAliasAndItem)) {
    if (!unref(fileId)) {
      throw new ResourceNotFoundError('No file given')
    }
    yield addMissingDriveAliasAndItem()
  }
  space.value = unref(unref(currentFileContext).space)
  if (!unref(space)) {
    // the space is unknown or not accessible, like the server answers for such resources
    throw new ResourceNotFoundError('Space not found')
  }
  const currentSpace = unref(space)
  if (isPublicSpaceResource(currentSpace) && currentSpace.publicLinkPermission === undefined) {
    // the link permission and file id are only known if the link got resolved beforehand,
    // which isn't the case when the app is opened directly (e.g. on page reload)
    const { fileId, publicLinkPermission } = (yield* call(
      clientService.webdav.getFileInfo(currentSpace, {}, { signal })
    )) as PublicSpaceResource
    Object.assign(currentSpace, { fileId, publicLinkPermission })
  }
  const fileInfo = yield* call(getFileInfo(unref(currentFileContext), { signal }))
  // The route accepts any path, but apps may embed the file contents (e.g. as blob URL),
  // which is only safe for the types they registered.
  if (!isResourceSupportedByApp(fileInfo)) {
    throw new Error(
      $gettext("»%{fileName}« can't be opened with this app.", { fileName: fileInfo.name })
    )
  }
  resource.value = fileInfo

  if (isShareSpaceResource(unref(space))) {
    // FIXME: As soon the backend exposes oc-remote-id via webdav, remove the assignment below
    unref(resource).remoteItemId = unref(space).id

    let sharedDriveItem: DriveItem
    const resourceIsShareSpaceRoot = unref(resource).id === unref(resource).remoteItemId
    if (!unref(space).graphPermissions || resourceIsShareSpaceRoot) {
      // we need to load the driveItem either for the share space permissions if not yet loaded,
      // or for building the incoming share resource if it is a share space root
      sharedDriveItem = yield* call(
        getSharedDriveItem({
          graphClient: clientService.graphAuthenticated,
          spacesStore,
          space: unref(space)
        })
      )
    }

    if (sharedDriveItem) {
      // set graph permissions on the current share space
      setCurrentUserShareSpacePermissions({
        sharesStore,
        spacesStore,
        space: unref(space),
        sharedDriveItem
      })

      if (resourceIsShareSpaceRoot) {
        resource.value = {
          ...fileInfo,
          ...buildIncomingShareResource({
            graphRoles: sharesStore.graphRoles,
            driveItem: sharedDriveItem,
            serverUrl: configStore.serverUrl
          }),
          tags: fileInfo.tags // tags are always [] in Graph API, hence take them from webdav
        }
      }
    }
  }
  if (isProjectSpaceResource(unref(space))) {
    yield spacesStore.loadGraphPermissions({
      ids: [unref(space).id],
      graphClient: clientService.graphAuthenticated
    })
  }
  // a copy, so store updates like renames don't change the loaded file in place
  resourcesStore.initResourceList({ currentFolder: null, resources: [{ ...unref(resource) }] })
  selectedResources.value = [unref(resource)]
}

const loadFileTask = useTask(function* (signal) {
  try {
    const newExtension = importResourceWithExtension(unref(resource))
    if (newExtension) {
      const timestamp = DateTime.local().toFormat('yyyyMMddHHmmss')
      const targetPath = `${unref(resource).name}_${timestamp}.${newExtension}`
      if (
        !(yield clientService.webdav.copyFiles(
          unref(space),
          unref(resource),
          unref(space),
          {
            path: targetPath
          },
          { signal }
        ))
      ) {
        throw new Error($gettext('Importing failed'))
      }

      resource.value = { path: targetPath } as Resource
    }

    if (replaceInvalidFileRoute(currentFileContext, unref(resource))) {
      return
    }

    const fileContentsResponse = unref(hasProp('currentContent'))
      ? yield* call(
          getContents(
            () =>
              getFileContentsAsText(unref(currentFileContext), { ...fileContentOptions, signal }),
            signal
          )
        )
      : null

    // applied along with the content, after processing the earlier version must not become writable
    let readOnly = unref(isProcessing) || !isWritable(unref(resource))

    if (fileContentsResponse) {
      isLossyContent.value = fileContentsResponse.isLossless === false
      if (unref(isLossyContent) && !readOnly) {
        readOnly = true
        if (unref(isEditor)) {
          showMessage({
            title: $gettext('File opened read-only'),
            desc: $gettext(
              'This file is not UTF-8 encoded. Saving it here would lose characters, so it can only be viewed. Use »Save As...« to keep a UTF-8 copy.'
            ),
            status: 'warning'
          })
        }
      }
      serverContent.value = currentContent.value = fileContentsResponse.body
      currentETag.value = fileContentsResponse.headers?.['OC-ETag']
      contentResourceId.value = unref(resource).id
    }
    isReadOnly.value = readOnly

    if (unref(hasProp('url'))) {
      url.value = yield getUrlForResource(unref(space), unref(resource), {
        ...urlForResourceOptions,
        signal
      })
    }

    loadedResourceId.value = unref(resource).id
  } catch (e) {
    console.error(e)
    loadingError.value = e
  } finally {
    loading.value = false
  }
}).restartable()

/**
 * The file got processed. Apps that got an earlier version or a URL load the current version,
 * others (e.g. office apps) switch to editing themselves.
 */
async function onProcessingFinished() {
  if (!unref(hasProp('currentContent')) && !unref(hasProp('url'))) {
    isReadOnly.value = !isWritable(unref(resource))
    announceProcessed()
    return
  }
  loading.value = true
  loadingError.value = undefined
  // the app registers it again once it is mounted with the current version
  appOnFlushContentCallback = null
  if (unref(hasProp('url'))) {
    revokeUrl(unref(url))
  }
  try {
    await loadFileTask.perform()
  } catch {
    // cancelled by a newer load, e.g. of another file
    return
  }
  // the file may be processed again already
  if (!unref(loadingError) && !unref(isProcessing)) {
    announceProcessed()
  }
}

function announceProcessed() {
  unref(savingAnnouncer)?.announce(
    unref(isReadOnly)
      ? $gettext('This file has been processed.')
      : $gettext('This file has been processed and can be edited now.')
  )
}

watch(
  () => {
    const ctx = unref(currentFileContext)
    return `${ctx.path}::${ctx.itemId ?? ''}`
  },
  async () => {
    if (pointsToLoadedResource()) {
      return
    }
    isResourceDeleted = false

    if (!unref(noResourceLoading)) {
      // Reset for the new file: `resource` swaps well before the matching
      // body arrives, and the Yjs session must not hydrate the new room from
      // the previous file's content.
      loading.value = true
      loadingError.value = undefined
      // the app registers it again once it is mounted for the new file
      appOnFlushContentCallback = null

      let loaded: boolean
      try {
        loaded = await loadResourceTask.perform()
      } catch {
        // errors end up in loadingError, so this only rejects when a newer run (e.g. after
        // adding the drive alias to the route) or the unmount cancelled the task
        return
      }
      if (!loaded) {
        return
      }

      if (unref(fileSizeLimit) && toNumber(unref(resource).size) > unref(fileSizeLimit)) {
        dispatchModal({
          title: $gettext('File exceeds %{threshold}', {
            threshold: formatFileSize(unref(fileSizeLimit), currentLanguage)
          }),
          message: $gettext(
            '%{resource} exceeds the recommended size of %{threshold} for editing, and may cause performance issues.',
            {
              resource: unref(resource).name,
              threshold: formatFileSize(unref(fileSizeLimit), currentLanguage)
            }
          ),
          confirmText: $gettext('Continue'),
          onCancel: () => {
            closeApp()
          },
          onConfirm: () => {
            loadFileTask.perform()
          }
        })
      } else {
        loadFileTask.perform()
      }
    } else {
      space.value = unref(unref(currentFileContext).space)
    }
  },
  { immediate: true }
)

/** Whether the file context points to the loaded file, e.g. after following its rename. */
function pointsToLoadedResource() {
  const { space: contextSpace, item } = unref(currentFileContext)
  const current = unref(resource)
  return (
    !unref(loading) &&
    !unref(loadingError) &&
    Boolean(unref(loadedResourceId)) &&
    current?.id === unref(loadedResourceId) &&
    unref(contextSpace)?.id === unref(space)?.id &&
    urlJoin(unref(item)) === urlJoin(current.path)
  )
}

/**
 * Follows a rename of the loaded file to its new path, which saves go to. Moves and extension
 * changes aren't followed: the new parent may not be reachable from the current space, and the app
 * would read the content in another format.
 */
watch(
  () => unref(storedResource)?.path,
  (path) => {
    if (!path || unref(loading) || unref(loadingError)) {
      return
    }
    const { space: contextSpace, item } = unref(currentFileContext)
    const newItem = urlJoin(path)
    const oldItem = urlJoin(unref(item))
    // an empty basename comes from share lookups by id, which have no real path
    if (newItem === oldItem || dirname(newItem) !== dirname(oldItem) || !basename(newItem)) {
      return
    }

    const renamed = renameResource(unref(space), { ...unref(resource) }, newItem)
    if (renamed.extension?.toLowerCase() !== unref(resource).extension?.toLowerCase()) {
      return
    }

    resource.value = renamed
    router.replace({
      params: {
        ...unref(currentRoute).params,
        driveAliasAndItem: unref(contextSpace).getDriveAliasAndItem({ path: newItem } as Resource)
      },
      query: unref(currentRoute).query
    })
  }
)

const errorPopup = (error: HttpError) => {
  console.error(error)
  showErrorMessage({
    title: $gettext('An error occurred'),
    desc: error.message,
    errors: [error]
  })
}

function showExternalUpdateConflict(response: Response = null) {
  errorPopup(
    new HttpError(
      $gettext(
        'This file was updated outside this window. Please copy your changes, save the file under a new name (»Save As...«) or reload the page to discard your changes.'
      ),
      response
    )
  )
}

/**
 * Single landing point for a successful write: updates the etag for the next
 * `If-Match`, the local `resource` ref and the store. `saved` is the PUT's
 * response, or null when only the etag is known. A function declaration, so
 * it is hoisted above the `useAppWrapperYjs` call that captures it.
 */
function applySavedResource(etag: string, saved: Resource | null = null) {
  currentETag.value = etag
  const current = unref(resource)
  if (!current) return
  const updated: Resource = { ...current, etag }
  if (saved) {
    updated.size = saved.size
    updated.mdate = saved.mdate
  }
  resource.value = updated
  if (saved) {
    resourcesStore.upsertResource(saved)
    return
  }
  // the store entry may carry newer fields than `resource`, e.g. from file actions
  resourcesStore.updateResourceField({ id: current.id, field: 'etag', value: etag })
}

/** A failed save is announced by its error message, a pending "Saving…" would come after it. */
function cancelSavingAnnouncement() {
  unref(savingAnnouncer)?.announce('')
}

/** Resolves to true once saved, to null when there was nothing to save, to false when it failed. */
const saveFileTask = useTask(function* () {
  if (isResourceDeleted) {
    return false
  }
  // inside the task, so a save counts as running while the app flushes and others wait for it
  if (!(yield flushContent())) {
    return false
  }
  if (!unref(isDirty)) {
    return null
  }
  const newContent = unref(currentContent)
  // Pin the Y.Doc state behind `newContent`; the doc usually moves on while
  // the PUT is in flight.
  yjsSession?.beginSave()
  // announced only once the file gets written, a save that only flushes stays silent
  unref(savingAnnouncer)?.announce($gettext('Saving…'))
  try {
    // shown on every save, also the fast ones, so it tells that the file was saved
    const putFileContentsResponse = yield loadingService.addTask(
      () =>
        putFileContents(currentFileContext, {
          content: newContent as string | ArrayBuffer,
          previousEntityTag: unref(currentETag)
        }),
      { debounceTime: 0, minDuration: MIN_SAVING_PROGRESS_DURATION, warnBeforeUnload: false }
    )
    serverContent.value = newContent
    applySavedResource(putFileContentsResponse.etag, putFileContentsResponse)
    return true
  } catch (e) {
    // 409 / 412: `previousEntityTag` didn't match what the server has. A
    // connected Yjs session can resolve that itself when the conflicting
    // write came from a peer in the room, because our Y.Doc already holds
    // that peer's edits.
    if (e.statusCode === 412 || e.statusCode === 409) {
      if (yield* reconcileConflict(newContent)) {
        return true
      }
      cancelSavingAnnouncement()
      showExternalUpdateConflict(e.response)
      return false
    }
    cancelSavingAnnouncement()
    switch (e.statusCode) {
      case 401:
      case 403:
        errorPopup(new HttpError($gettext("You're not authorized to save this file"), e.response))
        break
      case 423:
        errorPopup(
          new HttpError(
            $gettext(
              'This file is locked by another application and cannot be saved. Copy your changes, or save the file under a new name (»Save As...«).'
            ),
            e.response
          )
        )
        break
      case 507: {
        const space = spacesStore.spaces.find(
          (space) => space.id === unref(resource).storageId && isProjectSpaceResource(space)
        )
        if (space) {
          errorPopup(
            new HttpError(
              $gettext('Insufficient quota on »%{spaceName}« to save this file', {
                spaceName: space.name
              }),
              e.response
            )
          )
          break
        }
        errorPopup(new HttpError($gettext('Insufficient quota for saving this file'), e.response))
        break
      }
      default:
        errorPopup(new HttpError('', e.response))
    }
    return false
  }
}).drop()

async function runSaveCallback(content: unknown): Promise<void> {
  try {
    await appOnSaveCallback?.(content)
  } catch (e) {
    console.error('Error running the app save callback', e)
  }
}

/** Resolves like `saveFileTask`, once a running save finished. */
async function save() {
  // `saveFileTask` drops a save started while another one runs, and a dropped instance never
  // settles. No await between the check and `perform`, so concurrent callers can't race in.
  let runningSaveResult: boolean | null = null
  while (saveFileTask.isRunning) {
    runningSaveResult = await saveFileTask.last
  }
  // retrying right away would fail the same way and show the error again
  if (runningSaveResult === false) {
    return false
  }

  const saved = await saveFileTask.perform()
  if (saved) {
    await runSaveCallback(unref(serverContent))
  }
  return saved
}

const { saveAction, saveAsAction } = useFileActionsSave({
  content: currentContent,
  isDirty,
  isEditor,
  isReadOnly,
  isProcessing,
  onSave: async () => {
    await save()
  },
  flushContent
})

/** Seconds between autosaves, 0 when the app doesn't autosave. */
const autosaveInterval = computed(() => {
  const { autosaveEnabled, autosaveInterval: configuredInterval } = configStore.options.editor
  if (!unref(isEditor) || !autosaveEnabled || disableAutoSave) {
    return 0
  }
  return configuredInterval || 120
})

// the top bar shows the label as tooltip, so it tells about the autosave there
const topBarSaveAction = computed<FileAction>(() => {
  if (!unref(autosaveInterval)) {
    return unref(saveAction)
  }
  const duration = Duration.fromObject(
    { seconds: unref(autosaveInterval) },
    { locale: getLocaleFromLanguage(currentLanguage) }
  ).toHuman()
  return {
    ...unref(saveAction),
    label: () => $gettext('Save (autosave every %{ duration })', { duration })
  }
})

function autosave() {
  if (unref(isConflicted) || saveFileTask.isRunning) {
    return
  }
  // In a collaborative session only one writer autosaves the room.
  if (yjsSession && !unref(yjsSession.mayAutosave)) {
    return
  }
  save()
}

const { resume: startAutosave } = useIntervalFn(autosave, () => unref(autosaveInterval) * 1000, {
  immediate: false
})

onMounted(() => {
  resourcesChangedEventToken = eventBus.subscribe(resourcesChangedEventTopic, onResourcesChanged)

  if (resourcesStore.ancestorMetaData?.['/'] && unref(space)) {
    const clearAncestorData = resourcesStore.ancestorMetaData['/'].spaceId !== unref(space).id
    if (clearAncestorData) {
      // clear ancestor data in case the user switched spaces (e.g. by opening a file via search results)
      resourcesStore.setAncestorMetaData({})
    }
  }

  if (!unref(autosaveInterval)) {
    return
  }
  startAutosave()
})
onBeforeUnmount(() => {
  eventBus.unsubscribe(resourcesChangedEventTopic, resourcesChangedEventToken)
  unregisterAppBarExtension()

  if (unref(hasProp('url'))) {
    revokeUrl(url.value)
  }
})

const { bindKeyAction } = useKeyboardActions({ skipDisabledKeyBindingsCheck: true })
bindKeyAction({ modifier: Modifier.Ctrl, primary: Key.S }, () => {
  save()
})

// the store entry carries updates of file actions like favorite or hide, `resource` doesn't
const actionOptions = computed<FileActionOptions>(() => ({
  space: unref(space),
  resources: [
    resourcesStore.resources.find(({ id }) => id === unref(resource)?.id) ?? unref(resource)
  ]
}))

/**
 * Whether there are changes to save, once a running save finished and the app and the session
 * flushed. A running save may miss the latest changes, and an app that failed to flush may have
 * some.
 */
async function hasChangesToSave() {
  while (saveFileTask.isRunning) {
    await saveFileTask.last
  }
  return !(await flushContent({ reportFailure: false })) || unref(isDirty)
}

/**
 * The interceptor is used to save the file automatically when in dirty state,
 * so the downloaded file equals the current state
 */
const downloadFileActionInterceptor = async (
  args: FileActionOptions,
  originalAction: Action<FileActionOptions>['handler']
) => {
  if (await hasChangesToSave()) {
    if (unref(isConflicted)) {
      showMessage({
        title: $gettext('Unsaved changes are not included'),
        desc: $gettext(
          'This file was updated outside this window, so the download does not contain your unsaved changes.'
        ),
        status: 'warning'
      })
    } else {
      await save()
    }
  }
  originalAction(args)
}

/**
 * Saves unsaved changes before the file is moved to the trash, so the trashed file has them.
 * The file stays when they can't be saved.
 */
async function deleteFileActionInterceptor(
  args: FileActionOptions,
  originalAction: Action<FileActionOptions>['handler']
) {
  if (await hasChangesToSave()) {
    // a conflicted session can't save without overwriting the update from outside this window
    const saved = !unref(isConflicted) && (await save()) !== false
    if (!saved) {
      showErrorMessage({
        title: $gettext('Failed to delete »%{resource}«', { resource: unref(resource).name }),
        desc: $gettext('Your unsaved changes could not be saved.')
      })
      return
    }
  }
  originalAction(args)
}

function onResourcesChanged(event: ResourcesChangedEvent) {
  if (event.kind !== 'deleted') {
    return
  }
  const currentResourceDeleted = event.resources.find(
    (deletedResource) => deletedResource.id === unref(resource).id
  )

  if (!currentResourceDeleted) {
    return
  }

  isResourceDeleted = true
  if (appOnDeleteResourceCallback) {
    return appOnDeleteResourceCallback()
  }

  closeApp()
}

const menuItemsPrimary = computed(() => {
  return [...unref(openWithAppActions), unref(saveAction), unref(saveAsAction)].filter((item) =>
    item.isVisible(unref(actionOptions))
  )
})

const extensionContextActions = computed(() =>
  getExtensionActions('global.files.context-actions').filter((a) =>
    a.isVisible(unref(actionOptions))
  )
)

function interceptContextAction(
  name: string,
  interceptor: (
    args: FileActionOptions,
    originalAction: Action<FileActionOptions>['handler']
  ) => Promise<void>
) {
  const action = unref(extensionContextActions).find((action) => action.name === name)
  if (!action) {
    return undefined
  }

  return {
    ...action,
    handler: (args: FileActionOptions) => interceptor(args, action.handler)
  }
}

const deleteAction = computed(() => interceptContextAction('delete', deleteFileActionInterceptor))
const downloadAction = computed(() =>
  interceptContextAction('download-file', downloadFileActionInterceptor)
)
const menuItemsSecondary = computed(() =>
  unref(extensionContextActions).filter((action) => action.category === 'secondary')
)
const menuItemsTertiary = computed(() =>
  // only show download and delete actions to reduce clutter in the tertiary menu
  [unref(downloadAction), unref(deleteAction)].filter(Boolean)
)
const menuItemsQuaternary = computed(() =>
  unref(extensionContextActions).filter((action) => action.category === 'quaternary')
)
const dropDownMenuSections = computed(() => {
  const sections = []

  if (unref(menuItemsPrimary).length) {
    sections.push({
      name: 'primary',
      items: unref(menuItemsPrimary)
    })
  }
  if (unref(menuItemsSecondary).length) {
    sections.push({
      name: 'secondary',
      items: unref(menuItemsSecondary)
    })
  }
  if (unref(menuItemsTertiary).length) {
    sections.push({
      name: 'tertiary',
      items: unref(menuItemsTertiary)
    })
  }
  if (unref(menuItemsQuaternary).length) {
    sections.push({
      name: 'quaternary',
      items: unref(menuItemsQuaternary)
    })
  }
  return sections
})

let leaveAttempt = 0
// same-record navigations (e.g. Back) skip the leave guard but still supersede a waiting leave
onBeforeRouteUpdate(() => {
  leaveAttempt++
})
// Returns instead of calling `next`: the unsaved changes modal resolves the navigation later.
onBeforeRouteLeave(async () => {
  const attempt = ++leaveAttempt
  const hasChanges = !isResourceDeleted && (await hasChangesToSave())
  // superseded by a newer navigation while waiting, the router cancels this one itself.
  // `false` would make it revert the browser history of a Back/Forward navigation.
  if (attempt !== leaveAttempt) {
    return true
  }
  if (!hasChanges) {
    unregisterAppBarExtension()
    return true
  }

  return new Promise<boolean>((resolve) => {
    dispatchModal({
      title: $gettext('Unsaved changes'),
      customComponent: markRaw(UnsavedChangesModal),
      focusTrapInitial: '.oc-modal-body-actions-confirm',
      confirmText: $gettext('Save'),
      showCancelAction: true,
      hideCancelButton: true,
      customComponentAttrs: () => {
        return {
          closeCallback: () => {
            unregisterAppBarExtension()
            resolve(true)
          }
        }
      },
      async onConfirm() {
        if ((await save()) === false) {
          resolve(false)
          return
        }
        unregisterAppBarExtension()
        resolve(true)
      },
      onCancel() {
        resolve(false)
      }
    })
  })
})

const slotAttrs = computed<AppWrapperSlotProps & AppWrapperSlotHandlers & { key: string }>(() => ({
  key: unref(loadedResourceId),
  url: unref(url),
  space: unref(unref(currentFileContext).space),
  resource: unref(resource),
  activeFiles: unref(activeFiles),
  isDirty: unref(isDirty),
  isReadOnly: unref(effectiveReadOnly),
  isProcessing: unref(isProcessing),
  applicationConfig: unref(applicationConfig),
  currentFileContext: unref(currentFileContext),
  currentContent: unref(currentContent) as string,
  isFolderLoading: unref(isFolderLoading),

  // Non-null by the time a collaborative app renders: `isLoading` covers the
  // session being synced and hydrated. Always null for other apps.
  ydoc: unref(yjsSession?.ydoc) ?? null,
  awareness: unref(yjsSession?.awareness) ?? null,
  yjsStatus: unref(yjsSession?.status) ?? null,

  'onUpdate:resource': (value: Resource) => {
    space.value = unref(unref(currentFileContext).space)

    // FIXME: As soon the backend exposes oc-remote-id via webdav, remove the assignment below
    resource.value = {
      ...value,
      ...(isShareSpaceResource(unref(space)) && {
        remoteItemId: unref(space).id
      })
    }

    selectedResources.value = [unref(resource)]
  },
  'onUpdate:currentContent': (value: unknown) => {
    currentContent.value = value
  },

  'onRegister:onDeleteResourceCallback': (value: () => void) => {
    appOnDeleteResourceCallback = value
  },

  'onRegister:onSaveCallback': (value: (content: unknown) => void | Promise<void>) => {
    appOnSaveCallback = value
  },

  'onRegister:onFlushContentCallback': (value: () => void | Promise<void>) => {
    appOnFlushContentCallback = value
  },

  'onDelete:resource': () => {
    unref(deleteAction)?.handler(unref(actionOptions))
  },

  onSave: async () => {
    await save()
  },
  onClose: closeApp,
  loadFolderForFileContext,
  revokeUrl,
  getUrlForResource
}))
</script>
