import { computed, toValue, unref, watch } from 'vue'
import type { MaybeRefOrGetter } from 'vue'
import type { HttpError, Resource } from '@opencloud-eu/web-client'
import { MESSAGE_TYPE } from '@opencloud-eu/web-client/sse'
import { useClientService } from '../clientService'
import { parseSseEventData, useIsSseEnabled } from './helpers'

/** Delay of the first poll in ms, it doubles with every further poll up to the max. */
const POLL_INTERVAL_MIN = 2000
const POLL_INTERVAL_MAX = 30000

/**
 * The resource is gone or not accessible anymore, e.g. deleted as infected. A 401 is not final,
 * e.g. for an expired token, `loadResource` may renew it.
 */
const FAILURE_STATUS_CODES = [403, 404]

export interface ProcessingFinishedOptions {
  /** The resource to watch, as long as it is being processed. */
  resource: MaybeRefOrGetter<Resource | undefined>
  /** Loads the watched resource from the server, to check whether its processing finished. */
  loadResource: (resource: Resource, signal: AbortSignal) => Promise<Resource>
  /** Gets the loaded resource once the processing finished. Called once per processing. */
  onFinished: (resource: Resource) => void
  /** Gets the error when the resource can't be loaded anymore. Checks stop then. */
  onFailed: (error: Error) => void
}

/**
 * Tells when the processing of a resource (e.g. a virus scan after a save) finished. Checks the
 * resource on the `postprocessing-finished` event, or polls it without an SSE stream, e.g. in
 * public links. Unlike other file events, this one doesn't come with a new etag.
 */
export function useProcessingFinished({
  resource,
  loadResource,
  onFinished,
  onFailed
}: ProcessingFinishedOptions) {
  const clientService = useClientService()
  const isSseEnabled = useIsSseEnabled()

  const processingResource = computed(() => {
    const current = toValue(resource)
    return current?.processing === true ? current : undefined
  })
  // the composite id all peers share, a share recipient's `id` differs
  const processingItemId = computed(
    () => unref(processingResource)?.fileId ?? unref(processingResource)?.id
  )
  // A new etag, e.g. of another save, starts another processing. Running checks may still tell
  // about the previous one, so it gets checks of its own.
  const processingEtag = computed(() => unref(processingResource)?.etag)

  watch(
    [processingItemId, processingEtag, isSseEnabled],
    ([itemId, , sseEnabled], _, onCleanup) => {
      if (!itemId) {
        return
      }

      const initialResource = unref(processingResource)
      const abortController = new AbortController()
      const stream = sseEnabled ? clientService.sseAuthenticated : null
      let pollCount = 0
      let pollTimer: number | undefined
      let hasEvent = false
      let isChecking = false
      let isCheckRequested = false

      function stop() {
        abortController.abort()
        window.clearTimeout(pollTimer)
        stream?.removeEventListener(MESSAGE_TYPE.POSTPROCESSING_FINISHED, onMessage)
      }

      function schedulePoll() {
        // with SSE the event tells the end, polling only covers a missed one
        const delay =
          stream && !hasEvent
            ? POLL_INTERVAL_MAX
            : Math.min(POLL_INTERVAL_MIN * 2 ** pollCount++, POLL_INTERVAL_MAX)
        pollTimer = window.setTimeout(check, delay)
      }

      async function check() {
        if (abortController.signal.aborted) {
          return
        }
        if (isChecking) {
          // the running check may have loaded the resource before the event
          isCheckRequested = true
          return
        }
        isChecking = true
        window.clearTimeout(pollTimer)
        let loadedResource: Resource | undefined
        let error: Error | undefined
        try {
          // the current one, a rename changes its path
          const currentResource = unref(processingResource) ?? initialResource
          loadedResource = await loadResource(currentResource, abortController.signal)
        } catch (e) {
          error = e
        } finally {
          isChecking = false
        }
        if (abortController.signal.aborted) {
          return
        }
        if (FAILURE_STATUS_CODES.includes((error as HttpError)?.statusCode)) {
          stop()
          onFailed(error)
          return
        }
        if (error) {
          console.error(error)
        }
        if (loadedResource && loadedResource.processing !== true) {
          stop()
          onFinished(loadedResource)
          return
        }
        if (isCheckRequested) {
          isCheckRequested = false
          check()
          return
        }
        schedulePoll()
      }

      function onMessage(msg: MessageEvent) {
        if (parseSseEventData(msg.data)?.itemid !== itemId) {
          return
        }
        // the server may report the resource as processed only a moment after the event
        hasEvent = true
        pollCount = 0
        check()
      }

      onCleanup(stop)

      if (stream) {
        stream.addEventListener(MESSAGE_TYPE.POSTPROCESSING_FINISHED, onMessage)
        // the processing may have finished before the listener was added
        check()
        return
      }
      schedulePoll()
    },
    { immediate: true }
  )
}
