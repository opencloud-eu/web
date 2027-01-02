import { computed, ref, toValue, unref } from 'vue'
import type { MaybeRefOrGetter, Ref } from 'vue'
import { useGettext } from 'vue3-gettext'
import orderBy from 'lodash-es/orderBy'
import type { HttpError, Resource, SpaceResource } from '@opencloud-eu/web-client'
import { DavPermission } from '@opencloud-eu/web-client/webdav'
import {
  useAuthService,
  useClientService,
  useProcessingFinished,
  useResourcesStore,
  useRoute
} from '../../composables'
import type { AppFileHandlingResult, FileContentOptions } from '../../composables'
import { decodeTextContent } from '../../helpers'

/** Earlier versions may be processed themselves, but not many. */
const MAX_EARLIER_VERSIONS = 3

/**
 * The server answers with 425 for a file, or a version, that is being processed. The WebDAV client
 * throws an `HttpError` then, the HTTP client the error of its response.
 */
function isTooEarly(error: { statusCode?: number; response?: { status?: number } }) {
  return error?.statusCode === 425 || error?.response?.status === 425
}

/** Whether the permissions allow to change the file. */
export function isWritable({ permissions }: Resource) {
  return [DavPermission.Updateable, DavPermission.FileUpdateable].some((p) =>
    (permissions || '').includes(p)
  )
}

export interface AppWrapperProcessingOptions {
  resource: Ref<Resource>
  space: Ref<SpaceResource>
  /** The entry of the file in the resources store, which file actions get. */
  storedResource: MaybeRefOrGetter<Resource | undefined>
  /**
   * The wrapper loads a file, e.g. another one after a route change. `resource` may still be the
   * previous file then, which must not be checked anymore.
   */
  isLoading: Ref<boolean>
  /** False for apps that load their files themselves, e.g. the preview. */
  isEnabled: boolean
  /** Whether the app gets the content of the file. */
  hasContent: boolean
  fileContentOptions: FileContentOptions | null
  getUrlForResource: AppFileHandlingResult['getUrlForResource']
  revokeUrl: AppFileHandlingResult['revokeUrl']
  /** The processing finished, `resource` holds the loaded file info already. */
  onFinished: () => void
  /**
   * The file can't be loaded anymore while it is shown read-only for being processed, e.g. it got
   * deleted as infected.
   */
  onFailed: (error: Error) => void
}

/**
 * Everything AppWrapper does for a file that is being processed (e.g. scanned for viruses after a
 * save): it is read-only until that finished, and the server holds its content back meanwhile.
 */
export function useAppWrapperProcessing({
  resource,
  space,
  storedResource,
  isLoading,
  isEnabled,
  hasContent,
  fileContentOptions,
  getUrlForResource,
  revokeUrl,
  onFinished,
  onFailed
}: AppWrapperProcessingOptions) {
  const { $gettext } = useGettext()
  const clientService = useClientService()
  const authService = useAuthService()
  const route = useRoute()
  const resourcesStore = useResourcesStore()

  const isProcessing = computed(() => isEnabled && unref(resource)?.processing === true)
  const isEarlierVersionShown = ref(false)

  async function loadVersionContents(version: Resource, signal: AbortSignal) {
    // like a version download
    const versionUrl = await getUrlForResource(unref(space), unref(resource), {
      version: version.name,
      signal
    })
    try {
      const responseType = fileContentOptions?.responseType ?? 'text'
      const { data } = await clientService.httpAuthenticated.get(versionUrl, {
        responseType: responseType === 'text' ? 'arraybuffer' : responseType,
        signal
      })
      if (responseType !== 'text') {
        return { body: data }
      }
      const { text, isLossless } = decodeTextContent(data as ArrayBuffer)
      return { body: text, isLossless }
    } finally {
      // e.g. a blob URL for a file in a vault, the content is read
      revokeUrl(versionUrl)
    }
  }

  /**
   * The server holds the content of a file back while it is being processed, but serves its
   * earlier versions. Loads the newest one that isn't being processed itself, like
   * `getFileContents`, without the headers of the file. The content stays empty if there is none
   * or it can't be loaded, e.g. in public links.
   */
  async function getEarlierVersionContents(signal: AbortSignal) {
    isEarlierVersionShown.value = false
    try {
      const versions = await clientService.webdav.listFileVersions(unref(resource).fileId, {
        signal
      })
      const newestVersions = orderBy(versions, ({ mdate }) => Date.parse(mdate), 'desc')
      for (const version of newestVersions.slice(0, MAX_EARLIER_VERSIONS)) {
        try {
          const contents = await loadVersionContents(version, signal)
          isEarlierVersionShown.value = true
          return contents
        } catch (e) {
          if (!isTooEarly(e)) {
            throw e
          }
        }
      }
    } catch (e) {
      if (signal.aborted) {
        throw e
      }
      console.error(e)
    }
    return { body: undefined }
  }

  /**
   * The content for the app: the current one, or that of an earlier version while the file is being
   * processed. The file may get processed again after its info got loaded, e.g. after someone saved
   * it, the server answers with 425 then.
   */
  async function getContents<T>(getCurrentContents: () => Promise<T>, signal: AbortSignal) {
    if (!unref(isProcessing)) {
      try {
        return await getCurrentContents()
      } catch (e) {
        if (!isTooEarly(e)) {
          throw e
        }
        resource.value = { ...unref(resource), processing: true }
        resourcesStore.updateResourceField({
          id: unref(resource).id,
          field: 'processing',
          value: true
        })
      }
    }
    return getEarlierVersionContents(signal)
  }

  /** The processing state of the store entry may differ, e.g. after an own save. */
  const watchedResource = computed(() => {
    if (unref(isLoading)) {
      return undefined
    }
    if (unref(isProcessing)) {
      return unref(resource)
    }
    const stored = toValue(storedResource)
    return stored?.processing === true ? stored : undefined
  })

  async function loadWatchedResource({ path, fileId }: Resource, signal: AbortSignal) {
    try {
      return await clientService.webdav.getFileInfo(unref(space), { path, fileId }, { signal })
    } catch (e) {
      // like for the load of the wrapper, e.g. for an expired token, else the next check retries
      if (
        (e as HttpError)?.statusCode !== 401 ||
        !(await authService.handleAuthError(unref(route), e))
      ) {
        throw e
      }
      return clientService.webdav.getFileInfo(unref(space), { path, fileId }, { signal })
    }
  }

  useProcessingFinished({
    resource: watchedResource,
    loadResource: loadWatchedResource,
    onFinished: ({ etag, size, mdate, permissions }) => {
      resourcesStore.updateResourceField({
        id: unref(resource).id,
        field: 'processing',
        value: false
      })
      if (!unref(isProcessing)) {
        return
      }
      resource.value = { ...unref(resource), etag, size, mdate, permissions, processing: false }
      onFinished()
    },
    onFailed: (error) => {
      // after an own save, the editor may hold newer edits, which a failing save would tell about
      if (unref(isProcessing)) {
        onFailed(error)
      }
    }
  })

  const processingNotice = computed(() => {
    const canEdit = isWritable(unref(resource))
    if (!hasContent) {
      return canEdit
        ? $gettext('This file is being processed. You can edit it once that is finished.')
        : $gettext('This file is being processed.')
    }
    if (unref(isEarlierVersionShown)) {
      return canEdit
        ? $gettext(
            'This file is being processed, an earlier version is shown until then. You can edit it once that is finished.'
          )
        : $gettext('This file is being processed, an earlier version is shown until then.')
    }
    return canEdit
      ? $gettext(
          'This file is being processed, its content is shown once that is finished. You can edit it then.'
        )
      : $gettext('This file is being processed, its content is shown once that is finished.')
  })

  return { isProcessing, processingNotice, getContents, getEarlierVersionContents }
}
