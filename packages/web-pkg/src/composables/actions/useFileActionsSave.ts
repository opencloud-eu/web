import { computed, markRaw, ref, unref, Ref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { isPublicSpaceResource, SharePermissionBit } from '@opencloud-eu/web-client'
import { FileAction, FileActionOptions } from './types'
import { useModals } from '../piniaStores'
import SaveAsModal from '../../components/Modals/SaveAsModal.vue'
import { useFolderLink } from '../folderLink'

export function useFileActionsSave({
  content,
  isDirty,
  isEditor,
  isReadOnly,
  isProcessing = ref(false),
  onSave,
  flushContent
}: {
  content: Ref<unknown>
  isDirty: Ref<boolean>
  isEditor: Ref<boolean>
  isReadOnly: Ref<boolean>
  /**
   * The file is being processed, so `content` is that of an earlier version or empty. A copy of
   * it would not be the file the user expects.
   */
  isProcessing?: Ref<boolean>
  onSave: () => Promise<void>
  /** Brings `content` up to date before "Save as". Resolving to false cancels it. */
  flushContent?: () => Promise<boolean>
}) {
  const { $gettext } = useGettext()
  const { dispatchModal } = useModals()
  const { getParentFolderLink } = useFolderLink()

  async function saveAsHandler({ resources }: FileActionOptions) {
    if (flushContent && !(await flushContent())) {
      return
    }
    dispatchModal({
      elementClass: 'save-as-modal',
      title: $gettext('Save as'),
      customComponent: markRaw(SaveAsModal),
      hideActions: true,
      customComponentAttrs: () => ({
        content: unref(content),
        parentFolderLink: getParentFolderLink(resources[0]),
        originalResource: resources[0]
      }),
      focusTrapInitial: false
    })
  }

  const saveAction = computed<FileAction>(() => ({
    name: 'save-file',
    id: 'app-save-action',
    icon: 'save',
    label: () => $gettext('Save'),
    handler: onSave,
    isVisible: () => unref(isEditor) && !unref(isReadOnly),
    isDisabled: () => !unref(isDirty)
  }))

  const saveAsAction = computed<FileAction>(() => ({
    name: 'save-as',
    icon: 'save-2',
    label: () => $gettext('Save as'),
    handler: saveAsHandler,
    isVisible: ({ space }) => {
      if (!unref(isEditor) || unref(isProcessing)) {
        return false
      }
      if (!isPublicSpaceResource(space)) {
        return true
      }
      // a single file link has no folder the copy could be saved to
      if (!space.fileId || space.fileId === space.id) {
        return false
      }
      return !!(space.publicLinkPermission & SharePermissionBit.Create)
    },
    class: 'oc-files-actions-save-as-trigger'
  }))

  return {
    saveAction,
    saveAsAction
  }
}
