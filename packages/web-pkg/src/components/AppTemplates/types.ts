import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { AppConfigObject } from '../../apps/types'
import { Ref } from 'vue'
import type * as Y from 'yjs'
import type { Awareness } from 'y-protocols/awareness'
import type { YjsStatus } from '../../composables/yjs'
import type {
  AppFileHandlingResult,
  AppFolderHandlingResult,
  YjsAdapter,
  FileContext
} from '../../composables'

/**
 * Handed to {@link YjsOptions.makeAdapter}. Reactive, because the
 * adapter is built during the wrapper's setup before the file is loaded.
 */
export interface YjsAdapterContext {
  /** The file. Undefined until the wrapper has loaded it, so read it lazily. */
  resource: Ref<Resource>
}

export interface YjsOptions {
  /**
   * Builds the bridge between the native file format and the shared Y.Doc.
   * Called once during the wrapper's setup, so it may use composables.
   */
  makeAdapter: (context: YjsAdapterContext) => YjsAdapter
  /**
   * Namespace for the Yjs room. Defaults to the `applicationId`. Editors
   * with incompatible Y.Doc schemas must not share a room, so only override
   * this when two apps deliberately use the same shared-type layout.
   */
  documentPrefix?: string
}

/**
 * Every value AppWrapper passes down to the wrapped component.
 *
 * A wrapped component must declare only the subset it actually uses: AppWrapper
 * inspects the component's props to decide what to load. Use one of the presets
 * below, or `Pick` the keys you need.
 */
export interface AppWrapperSlotProps {
  applicationConfig: AppConfigObject
  space: SpaceResource
  resource: Resource
  currentFileContext: FileContext
  /** Fetching this costs a WebDAV GET of the whole file. */
  currentContent: string
  /** Building this costs a WebDAV GET of the whole file. */
  url: string
  isDirty: boolean
  isReadOnly: boolean
  /**
   * The file is being processed (e.g. scanned for viruses), so it is read-only until that is
   * finished. Apps that get `currentContent` meanwhile get the content of its newest earlier
   * version, or none.
   */
  isProcessing: boolean
  activeFiles: Resource[]
  isFolderLoading: boolean
  /** Set once the Yjs session is synced and hydrated, else null. */
  ydoc: Y.Doc | null
  /** Set once the Yjs session is synced and hydrated, else null. */
  awareness: Awareness | null
  /**
   * Current collaboration transport status. Null when the wrapped app did not
   * opt into Yjs.
   */
  yjsStatus: YjsStatus | null
}

/**
 * Callbacks AppWrapper passes down alongside {@link AppWrapperSlotProps}. The
 * `on*` keys arrive as listeners, so a wrapped component declares them via
 * `defineEmits` rather than `defineProps`.
 */
export interface AppWrapperSlotHandlers {
  loadFolderForFileContext: AppFolderHandlingResult['loadFolderForFileContext']
  getUrlForResource: AppFileHandlingResult['getUrlForResource']
  revokeUrl: AppFileHandlingResult['revokeUrl']
  onSave: () => Promise<void>
  onClose: () => void
  'onUpdate:resource': (value: Resource) => void
  'onUpdate:currentContent': (value: unknown) => void
  'onRegister:onDeleteResourceCallback': (value: () => void) => void
  'onRegister:onSaveCallback': (value: (content: unknown) => void | Promise<void>) => void
  /**
   * For apps that turn edits into content only on demand, e.g. because it is expensive. AppWrapper
   * awaits the callback before each decision about the content (save, autosave, Ctrl+S, "Save as",
   * download, delete, leaving the app). The app emits `update:currentContent` in it, and nothing
   * when nothing changed: new content counts as a change and triggers autosaves. Autosave calls it
   * on every interval, so the nothing-changed case has to be cheap.
   *
   * On each edit, the app still has to emit some value other than the saved content, e.g. a marker
   * the callback later replaces, since the Save action and a closing tab only look at `isDirty`.
   * The callback may run again before an earlier call settled, and it must settle, since saves and
   * navigation wait for it. It must not call `onSave`, which would wait for the callback. A
   * rejection drops the save and counts as unsaved changes. AppWrapper reports it to the user, so
   * the app shouldn't show an error of its own.
   */
  'onRegister:onFlushContentCallback': (value: () => void | Promise<void>) => void
  'onDelete:resource': () => void
}

/** Apps that render the file body and write it back. */
export type EditorSlotProps = Pick<
  AppWrapperSlotProps,
  'resource' | 'currentContent' | 'isReadOnly'
>

/** Editors opting into collaborative editing via {@link YjsOptions}. */
export type YjsEditorSlotProps = EditorSlotProps &
  Pick<AppWrapperSlotProps, 'space' | 'ydoc' | 'awareness' | 'yjsStatus'>

/** Apps that render the file from a URL instead of its body. */
export type ViewerSlotProps = Pick<AppWrapperSlotProps, 'resource' | 'url'>

/** Apps that browse the whole folder and build their own URLs per file. */
export type FolderViewerSlotProps = Pick<
  AppWrapperSlotProps,
  'currentFileContext' | 'activeFiles' | 'isFolderLoading'
> &
  Pick<AppWrapperSlotHandlers, 'loadFolderForFileContext' | 'getUrlForResource' | 'revokeUrl'>
