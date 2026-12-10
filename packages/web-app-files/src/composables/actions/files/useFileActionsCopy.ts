import {
  Resource,
  SpaceResource,
  isOutgoingShareResource,
  isProjectSpaceResource,
  isPublicSpaceResource,
  isShareSpaceResource,
  isSpaceResource,
  isTrashResource
} from '@opencloud-eu/web-client'
import { computed, markRaw, ref, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { storeToRefs } from 'pinia'
import {
  FileAction,
  FileActionOptions,
  LocationPickerModal,
  ResourceTransfer,
  TransferType,
  useClientService,
  useFolderLink,
  useGetMatchingSpace,
  useModals,
  usePasteWorker,
  useResourcesStore
} from '@opencloud-eu/web-pkg'
import { groupResourcesBySpace } from '../../../helpers/resource'
import { useGetTransferSourceSpace } from '../../spaces'

export const useFileActionsCopy = () => {
  const clientService = useClientService()
  const { getMatchingSpace } = useGetMatchingSpace()
  const { getTransferSourceSpace } = useGetTransferSourceSpace()
  const { getParentFolderLink } = useFolderLink()
  const { dispatchModal } = useModals()
  const { startWorker } = usePasteWorker()
  const { $gettext, $ngettext } = useGettext()
  const { resetSelection } = useResourcesStore()

  const resourcesStore = useResourcesStore()
  const { currentFolder } = storeToRefs(resourcesStore)

  const copySelectedFiles = async ({
    targetSpace,
    targetFolder,
    sourceSpace,
    resources
  }: {
    targetSpace: SpaceResource
    targetFolder: Resource
    sourceSpace: SpaceResource
    resources: Resource[]
  }) => {
    const targetFolderRef = ref(targetFolder)
    const resourceTransfer = new ResourceTransfer(
      sourceSpace,
      resources,
      targetSpace,
      targetFolder,
      targetFolderRef,
      clientService,
      $gettext,
      $ngettext
    )

    const transferData = await resourceTransfer.getTransferData(TransferType.COPY)
    if (!transferData.length) {
      return
    }

    const originalCurrentFolderId = unref(currentFolder)?.id

    startWorker(transferData, async ({ successful, failed }) => {
      resourceTransfer.showResultMessage(failed, successful, TransferType.COPY)

      if (!successful.length) {
        return
      }

      if (unref(currentFolder) && originalCurrentFolderId !== unref(currentFolder).id) {
        return
      }

      if (unref(currentFolder)?.id !== targetFolder.id) {
        return
      }

      // SSE file events wait for running loads, the responses may predate them
      resourcesStore.startResourcesLoading()
      try {
        const loadingResources: Promise<void>[] = []
        const fetchedResources: Resource[] = []

        for (const resource of successful) {
          loadingResources.push(
            (async () => {
              const copiedResource = await clientService.webdav.getFileInfo(targetSpace, resource)
              fetchedResources.push(copiedResource)
            })()
          )
        }

        await Promise.allSettled(loadingResources)

        if (isShareSpaceResource(targetSpace)) {
          fetchedResources.forEach((resource) => {
            resource.remoteItemId = targetSpace.id
          })
        }

        resourcesStore.upsertResources(fetchedResources)
      } finally {
        resourcesStore.finishResourcesLoading()
      }
    })
  }

  const onLocationPicked = async ({
    sourceResources,
    targetResources
  }: {
    sourceResources: Resource[]
    targetResources: Resource[]
  }) => {
    const targetFolder = targetResources[0]

    if (!targetFolder) {
      return
    }

    const targetSpace = isProjectSpaceResource(targetFolder)
      ? targetFolder
      : getMatchingSpace(targetFolder)

    const resourceSpaceMapping = groupResourcesBySpace(sourceResources, getTransferSourceSpace)

    resetSelection()

    const promises = resourceSpaceMapping.map(({ space: sourceSpace, resources }) =>
      copySelectedFiles({ targetSpace, targetFolder, sourceSpace, resources })
    )
    await Promise.all(promises)
  }

  const handler = ({ resources }: FileActionOptions) => {
    resourcesStore.setSelection(resources.map(({ id }) => id))
    const parentFolderLink = getParentFolderLink(resources[0])

    dispatchModal({
      elementClass: 'location-picker-modal',
      title: $gettext('Copy to'),
      customComponent: markRaw(LocationPickerModal),
      hideActions: true,
      customComponentAttrs: () => ({
        submitButtonTitle: $gettext('Copy here'),
        parentFolderLink,
        callbackFn: (targetResources: Resource[]) =>
          onLocationPicked({ sourceResources: resources, targetResources })
      }),
      focusTrapInitial: false
    })
  }

  const actions = computed((): FileAction[] => {
    return [
      {
        name: 'copy',
        icon: 'file-copy-2',
        handler,
        label: () => $gettext('Copy to'),
        isVisible: ({ space, resources }) => {
          if (resources.length === 0) {
            return false
          }

          if (resources.some((r) => isSpaceResource(r) || isTrashResource(r))) {
            return false
          }

          if (!unref(currentFolder) && resources.some(isOutgoingShareResource)) {
            return false
          }

          if (isPublicSpaceResource(space)) {
            return unref(currentFolder)?.canCreate()
          }

          // Copying a vault entry would either drop the ciphertext into
          // an unencrypted location (no key to read it later) or land it
          // in another vault under the wrong path-derived encryption.
          // Hide the action.
          if (resources.some((r) => r.isInVault)) {
            return false
          }

          if (resources.some((r) => !r.canDownload())) {
            return false
          }
          // not bound to the current folder: users can copy to their home,
          // guests possibly to another writable share
          return true
        },
        class: 'oc-files-actions-copy-trigger'
      }
    ]
  })

  return {
    actions
  }
}
