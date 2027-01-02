import { computed, toValue, unref, watch } from 'vue'
import type { MaybeRefOrGetter, Ref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { call } from '@opencloud-eu/web-client'
import type { Resource } from '@opencloud-eu/web-client'
import {
  EXTERNAL_UPDATE_ETAG_GRACE_MS,
  useExternalFileUpdates,
  useMessages,
  useYjsSession,
  YjsStatus
} from '../../composables'
import type {
  AppFileHandlingResult,
  ExternalFileEvent,
  FileContentOptions,
  FileContext
} from '../../composables'
import type { YjsOptions } from './types'

export interface AppWrapperYjsOptions {
  /** Null when the app did not opt into collaborative editing. */
  yjs: YjsOptions | null
  applicationId: string
  resource: Ref<Resource>
  isReadOnly: Ref<boolean>
  /** The content could not be decoded without loss and must stay out of the shared room. */
  isLossyContent: Ref<boolean>
  /** The file is being processed, the content is that of an earlier version or empty. */
  isProcessing: Ref<boolean>
  /** Whether the wrapper holds edits that are not on disk yet. */
  isDirty: Ref<boolean>
  loading: Ref<boolean>
  loadingError: Ref<Error>
  contentResourceId: Ref<string | undefined>
  currentContent: Ref<unknown>
  serverContent: Ref<unknown>
  currentETag: Ref<string>
  currentFileContext: Ref<FileContext>
  fileContentOptions: FileContentOptions | null
  getFileContents: AppFileHandlingResult['getFileContents']
  putFileContents: AppFileHandlingResult['putFileContents']
  /** AppWrapper's landing point for a successful write. */
  applySavedResource: (etag: string, saved?: Resource | null) => void
  /** Hands content that landed on disk to the wrapped app. */
  runSaveCallback: (content: unknown) => Promise<void>
  /** The file changed outside this window and the session gave up the room. */
  onConflict: () => void
  /** Whether a PUT of this wrapper is in flight. External events wait for it. */
  isSaving: MaybeRefOrGetter<boolean>
  /** The file changed outside this window and the editor now shows that version. */
  onExternalUpdateApplied: () => void
}

/**
 * Everything Yjs-specific that AppWrapper owns on behalf of collaborative
 * apps: the session with its wiring into the wrapper's save state, the
 * collaboration error toast, and the save-conflict reconciliation.
 */
export function useAppWrapperYjs(options: AppWrapperYjsOptions) {
  const {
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
    getFileContents,
    putFileContents,
    applySavedResource,
    runSaveCallback,
    onConflict,
    isSaving,
    onExternalUpdateApplied
  } = options

  const { $gettext } = useGettext()
  const { showErrorMessage } = useMessages()

  const session = yjs
    ? useYjsSession({
        resource,
        currentContent: () => (unref(currentContent) as string) ?? '',
        // Hydration seeds the Y.Doc from `currentContent`, so hold the
        // session back until the body was fetched for this very resource.
        enabled: () =>
          !unref(loading) &&
          !unref(loadingError) &&
          unref(contentResourceId) === unref(resource)?.id,
        isReadOnly,
        // Every client decodes it the same way and opens it read-only, so
        // there is nobody to collaborate with. A read-only client would still
        // join the room, but a file being processed shows an outdated version,
        // so the session only joins once the current one is loaded.
        forceLocal: () => unref(isLossyContent) || unref(isProcessing),
        adapter: yjs.makeAdapter({ resource }),
        documentPrefix: yjs.documentPrefix ?? applicationId,
        onContentChange: (value) => {
          currentContent.value = value
        },
        // A peer saved: this content is what's on disk now, so `isDirty`
        // drops back to false without a WebDAV round-trip. The session only
        // reports saves that cover our own edits, so the wrapped app has to
        // hear about it too - it will never run its own save for them.
        onServerContentChange: (value) => {
          serverContent.value = value
          runSaveCallback(value)
        },
        // A peer saved: its fresh etag keeps our next PUT's `If-Match`
        // correct.
        onEtagChange: (value) => {
          if (unref(currentETag) === value) return
          currentETag.value = value
          // Mirror into `resource.etag` too: the session compares it against
          // the room's etag to detect external writes, and a peer that never
          // saves itself would otherwise read the next reconnect as one and
          // wipe the room to "recover" it.
          resource.value = { ...unref(resource), etag: value }
        },
        hasUnsavedChanges: () => unref(isDirty),
        onConflict,
        onExternalUpdate: onExternalUpdateApplied
      })
    : null

  if (session) {
    watch(session.error, (error) => {
      if (!error) return
      showErrorMessage({ title: $gettext('Collaboration error'), desc: error.message })
    })
  }

  /** True once the session is synced and hydrated; always true without one. */
  const isSessionReady = computed(() => !session || unref(session.isReady))

  // A Yjs session can force read-only on top of the WebDAV permissions.
  const effectiveReadOnly = computed(
    () => unref(isReadOnly) || Boolean(unref(session?.isLockedForReload))
  )

  /**
   * Tries to resolve a 409/412 save conflict without user interaction: the
   * most likely cause inside a connected session is a peer's save, which our
   * Y.Doc has already merged. Returns true when reconciled (and the save
   * state updated), false when the caller must surface the conflict.
   */
  // TNext must be `any`: the delegated `call()` generators expect different
  // resume types, which would otherwise intersect to `never`.
  function* reconcileConflict(newContent: unknown): Generator<unknown, boolean, any> {
    if (!session) return false
    // Not connected: nothing in the room can account for the write, so this is
    // an external change like any other.
    if (unref(session.status) !== YjsStatus.Connected) return false
    try {
      const fresh = yield* call(getFileContents(currentFileContext, { ...fileContentOptions }))
      const freshEtag = fresh.headers['OC-ETag']

      if (fresh.body === newContent) {
        // Same content, only our etag tracking was stale: reconcile silently.
        serverContent.value = newContent
        applySavedResource(freshEtag)
        return true
      }

      // Someone wrote the file. Only this room's own writes may be
      // republished over: a write from outside the room never reached this
      // document, and retrying would destroy it unseen.
      const writtenByRoom = yield* call(session.wasWrittenByRoom(freshEtag))
      if (!writtenByRoom) {
        session.markConflicted(false)
        return false
      }

      // Retry with the merged state, not `newContent`: that snapshot predates
      // the peer save that caused this conflict, so writing it again would
      // drop exactly the edits the peer just committed.
      const mergedContent = session.serializeMerged()
      const retryContent = mergedContent ?? newContent
      const retry = yield* call(
        putFileContents(currentFileContext, {
          content: retryContent as string | ArrayBuffer,
          previousEntityTag: freshEtag
        })
      )
      // Both sides: leaving `currentContent` on the pre-conflict snapshot
      // would read as an unsaved change and put the older body back on the
      // next autosave. A pending serialize overwrites this with an equal or
      // newer value.
      serverContent.value = currentContent.value = retryContent
      applySavedResource(retry.etag, retry)
      return true
    } catch (retryErr) {
      // Fall through to the conflict popup so the user can still recover by
      // copying out. The room stays: the cause is just as likely a failed
      // request as an external write, and a retry may well go through.
      console.error('[yjs] conflict reconciliation failed:', retryErr)
      return false
    }
  }

  /** True once the session gave up the room over an external write. */
  const isConflicted = computed(() => Boolean(unref(session?.isConflicted)))

  /** Whether an SSE event may be acted on right now. */
  const canHandleExternalEvents = computed(() => {
    if (!session) return false
    if (unref(loading) || unref(loadingError) || !unref(session.isReady)) return false
    if (unref(session.isConflicted) || unref(session.isLockedForReload)) return false
    if (unref(isReadOnly) || toValue(isSaving)) return false
    const status = unref(session.status)
    return status === YjsStatus.Connected || status === YjsStatus.Local
  })

  /**
   * The server announced a write to this file by someone else. Most of these
   * are peer saves the room already knows about, so the cheap checks come
   * first.
   */
  async function handleExternalFileEvent({ etag }: ExternalFileEvent) {
    if (!session) return
    if (etag === unref(currentETag)) return
    // A peer's stamp may still be on the way; resolves as soon as it lands.
    if (await session.wasWrittenByRoom(etag, EXTERNAL_UPDATE_ETAG_GRACE_MS)) return
    if (!unref(canHandleExternalEvents)) return

    let fresh: Awaited<ReturnType<AppFileHandlingResult['getFileContents']>>
    try {
      fresh = await getFileContents(currentFileContext, { ...fileContentOptions })
    } catch (e) {
      console.error('[yjs] fetching an externally updated file failed:', e)
      return
    }
    // A save or a conflict may have started while we waited. Same after
    // every await below; the save's own 412 handling covers a write we skip.
    if (!unref(canHandleExternalEvents)) return
    const freshEtag = fresh.headers['OC-ETag']
    const body = fresh.body
    if (typeof body !== 'string') return
    if (!freshEtag || freshEtag === unref(currentETag)) return
    if (session.isRoomWrite(freshEtag)) return

    // Same body we last saw on disk: only the etag moved (a rename, a
    // re-upload of the same bytes). Not a save, so peers keep their dirty state.
    if (body === unref(serverContent)) {
      session.adoptEtag(freshEtag)
      return
    }

    // The room's own state is what landed: a peer saved and left before its
    // stamp reached us. Land it like the conflict retry does.
    const merged = session.serializeMerged()
    if (merged !== null && body === merged) {
      serverContent.value = currentContent.value = body
      applySavedResource(freshEtag)
      await runSaveCallback(body)
      return
    }

    await session.applyExternalUpdate({ content: body, etag: freshEtag })
  }

  if (session) {
    useExternalFileUpdates({
      resource,
      currentETag,
      isActive: canHandleExternalEvents,
      onExternalEvent: handleExternalFileEvent
    })
  }

  return { session, isSessionReady, effectiveReadOnly, isConflicted, reconcileConflict }
}
