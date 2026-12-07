import {
  Resource,
  SpaceResource,
  isShareResource,
  isShareRoot,
  isShareSpaceResource,
  isProjectSpaceResource,
  isSpaceResource,
  isTrashResource,
  dirname
} from '@opencloud-eu/web-client'
import { storeToRefs } from 'pinia'
import { computed, markRaw, ref, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import {
  canBeMoved,
  createFileRouteOptions,
  FileAction,
  FileActionOptions,
  LocationPickerModal,
  ResourceTransfer,
  TransferType,
  type TransferData,
  isLocationCommonActive,
  isSameResource,
  useClientService,
  useFolderLink,
  useGetMatchingSpace,
  useMessages,
  useModals,
  usePasteWorker,
  useResourcesStore,
  useRouter
} from '@opencloud-eu/web-pkg'
import { groupResourcesBySpace } from '../../../helpers/resource'
import { useUndoMessage } from '../useUndoMessage'
import { UndoMoveActionOptions, useFileActionsUndoMove } from './useFileActionsUndoMove'

export const useFileActionsMove = () => {
  const router = useRouter()
  const clientService = useClientService()
  const { getMatchingSpace } = useGetMatchingSpace()
  const { $gettext, $ngettext } = useGettext()
  const { dispatchModal } = useModals()
  const { showMessage } = useMessages()
  const { startWorker } = usePasteWorker()
  const resourcesStore = useResourcesStore()
  const { currentFolder } = storeToRefs(resourcesStore)
  const { getParentFolderLink } = useFolderLink()
  const { createUndoOperationId, showUndoMessage, finishOperationWithoutUndo } = useUndoMessage()
  const { actions: undoMoveActions } = useFileActionsUndoMove()

  function showMoveResultMessage({
    resourceTransfer,
    transferData,
    operationId,
    sourceSpace,
    targetFolder,
    originalResources,
    successful,
    failed
  }: {
    resourceTransfer: ResourceTransfer
    transferData: TransferData[]
    operationId: number
    sourceSpace: SpaceResource
    targetFolder: Resource
    originalResources: Resource[]
    successful: Resource[]
    failed: { resourceName: string; error: Error }[]
  }) {
    const effectiveTransferType = transferData[0].transferType
    if (!successful.length) {
      resourceTransfer.showResultMessage(failed, successful, effectiveTransferType)
      return
    }

    const undoAction = unref(undoMoveActions)[0]
    const undoOptions: UndoMoveActionOptions = {
      space: sourceSpace,
      targetFolder,
      movedResources: successful.map((moved) => ({
        moved,
        original: originalResources.find(({ id }) => id === moved.id)
      }))
    }
    // copies and replaced resources can't be restored by moving them back
    const undoAvailable =
      effectiveTransferType === TransferType.MOVE &&
      !transferData.some(({ overwrite }) => overwrite) &&
      undoAction.isVisible(undoOptions)

    if (!undoAvailable) {
      finishOperationWithoutUndo(operationId)
      resourceTransfer.showResultMessage(failed, successful, effectiveTransferType)
      return
    }

    // the undo belongs to the success message, so a partial success shows it next to the errors
    showUndoMessage({
      operationId,
      undoAvailable: true,
      undoAction,
      actionOptions: undoOptions,
      showMessage: (undoMessageOptions) =>
        resourceTransfer.showResultMessage(
          [],
          successful,
          effectiveTransferType,
          undoMessageOptions
        )
    })
    if (failed.length) {
      resourceTransfer.showResultMessage(failed, [], effectiveTransferType)
    }
  }

  const moveSelectedFiles = async ({
    targetSpace,
    targetFolder,
    sourceSpace,
    resources,
    operationId
  }: {
    targetSpace: SpaceResource
    targetFolder: Resource
    sourceSpace: SpaceResource
    resources: Resource[]
    operationId: number
  }) => {
    // the view update after the move can change the given (store) resources, undo needs them as they are now
    const originalResources = resources.map((resource) => ({ ...resource }))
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

    const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)
    if (!transferData.length) {
      return
    }
    // effectiveTransferType will be copy, when we want to move cross-space
    const effectiveTransferType = transferData[0].transferType
    const originalCurrentFolderId = unref(currentFolder)?.id

    startWorker(transferData, async ({ successful, failed }) => {
      showMoveResultMessage({
        resourceTransfer,
        transferData,
        operationId,
        sourceSpace,
        targetFolder,
        originalResources,
        successful,
        failed
      })

      if (!successful.length) {
        return
      }

      if (unref(currentFolder) && originalCurrentFolderId !== unref(currentFolder).id) {
        return
      }

      resourcesStore.resetSelection()

      const shouldRemoveResourcesFromView =
        effectiveTransferType === TransferType.MOVE &&
        !isLocationCommonActive(router, 'files-common-favorites') &&
        !isLocationCommonActive(router, 'files-common-search')

      if (shouldRemoveResourcesFromView) {
        const movedCurrentFolder = successful.find((resource) =>
          isSameResource(resource, unref(currentFolder))
        )
        if (movedCurrentFolder) {
          return router.push(
            createFileRouteOptions(sourceSpace, {
              path: movedCurrentFolder.path,
              fileId: movedCurrentFolder.fileId
            })
          )
        }

        resourcesStore.removeResources(successful)
        return
      }

      const loadingResources: Promise<void>[] = []
      const fetchedResources: Resource[] = []

      for (const resource of successful) {
        loadingResources.push(
          (async () => {
            const movedResource = await clientService.webdav.getFileInfo(targetSpace, resource)
            fetchedResources.push(movedResource)
          })()
        )
      }

      await Promise.allSettled(loadingResources)

      if (isShareSpaceResource(targetSpace)) {
        fetchedResources.forEach((resource) => {
          resource.remoteItemId = targetSpace.id
        })
      }

      const isDestinationActiveFolder = unref(currentFolder)?.id === targetFolder.id
      fetchedResources.forEach((resource) => {
        const isResourceInCurrentList = resourcesStore.resources.some(
          (existingResource) => existingResource.id === resource.id
        )

        if (!isResourceInCurrentList && !isDestinationActiveFolder) {
          return
        }

        resourcesStore.upsertResource(resource)
      })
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

    const movableResources = sourceResources.filter((resource) => {
      const sourceSpace = getMatchingSpace(resource)
      return sourceSpace.id !== targetSpace.id || dirname(resource.path) !== targetFolder.path
    })

    if (!movableResources.length) {
      showMessage({
        title: $gettext('You cannot move resources into the same folder.')
      })
      return
    }

    const resourceSpaceMapping = groupResourcesBySpace(movableResources, getMatchingSpace)
    const operationId = createUndoOperationId()

    const promises = resourceSpaceMapping.map(({ space: sourceSpace, resources }) =>
      moveSelectedFiles({ targetSpace, targetFolder, sourceSpace, resources, operationId })
    )
    await Promise.all(promises)
  }

  const handler = ({ resources }: FileActionOptions) => {
    if (!resources.length) {
      return
    }

    resourcesStore.setSelection(resources.map(({ id }) => id))
    const parentFolderLink = getParentFolderLink(resources[0])

    dispatchModal({
      elementClass: 'location-picker-modal',
      title: $gettext('Move to'),
      customComponent: markRaw(LocationPickerModal),
      hideActions: true,
      customComponentAttrs: () => ({
        submitButtonTitle: $gettext('Move here'),
        parentFolderLink,
        callbackFn: (targetResources: Resource[]) =>
          onLocationPicked({ sourceResources: resources, targetResources })
      }),
      focusTrapInitial: false
    })
  }

  const actions = computed((): FileAction[] => [
    {
      name: 'move',
      icon: 'folder-transfer',
      handler,
      label: () => $gettext('Move to'),
      isVisible: ({ resources }) => {
        if (resources.length === 0) {
          return false
        }
        if (resources.some((r) => isSpaceResource(r) || isTrashResource(r) || isShareRoot(r))) {
          return false
        }

        if (!unref(currentFolder) && resources.some(isShareResource)) {
          return false
        }

        if (resources.length === 1 && resources[0].locked) {
          return false
        }

        // Moving a vault entry would either expose ciphertext outside the
        // vault (cross-vault move) or rename the encrypted blob in a way
        // the client can't replay against rclone-crypt's path-derived
        // encryption. Hide the action for any vault resource.
        if (resources.some((r) => r.isInVault)) {
          return false
        }

        const moveDisabled = resources.some((resource) => {
          return canBeMoved(resource, unref(currentFolder)?.path) === false
        })
        return !moveDisabled
      },
      class: 'oc-files-actions-move-trigger'
    }
  ])

  return {
    actions
  }
}
