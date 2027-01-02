import { Resource, SpaceResource, dirname, isShareSpaceResource } from '@opencloud-eu/web-client'
import { storeToRefs } from 'pinia'
import { unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import {
  createFileRouteOptions,
  getSucceededTransfers,
  ResourceTransfer,
  TransferData,
  TransferType,
  isLocationCommonActive,
  isSameResource,
  useClientService,
  useGetMatchingSpace,
  useMessages,
  usePasteWorker,
  useResourcesStore,
  useRouter
} from '@opencloud-eu/web-pkg'
import { groupResourcesBySpace } from '../../helpers/resource'
import { useMoveResultMessage } from '../actions/useMoveResultMessage'
import { isFolderAbove, normalizePath, rebasePath } from '../../helpers/path'

export interface MoveResourcesOptions {
  resources: Resource[]
  /**
   * the space all resources are in, e.g. the open space of a drop. when left out, the space of
   * each resource is resolved via getMatchingSpace and the resources are grouped by it.
   */
  sourceSpace?: SpaceResource
  targetSpace: SpaceResource
  targetFolder: Resource
  /** gets called with the moved resources once a move succeeded for at least one of them */
  onMoved?: (successful: Resource[]) => void
  /**
   * gets called with the failures of the move, after telling the user. like onMoved, once per
   * group of resources of the same space.
   */
  onFailed?: (failed: { resourceName: string; error: Error }[]) => void
}

/**
 * Moves resources into a folder: groups them by their space, moves each group and updates the
 * resource view afterwards. Moves into a space the resources can't be moved into become copies.
 * The result message offers an undo where the moved resources can be moved back.
 */
export function useResourcesMove() {
  const router = useRouter()
  const clientService = useClientService()
  const { getMatchingSpace } = useGetMatchingSpace()
  const { $gettext, $ngettext } = useGettext()
  const { showMessage } = useMessages()
  const { startWorker } = usePasteWorker()
  const resourcesStore = useResourcesStore()
  const { currentFolder } = storeToRefs(resourcesStore)
  const { createUndoOperationId, showMoveResultMessage } = useMoveResultMessage()

  // favorites and search results list resources of several folders
  function isCommonView() {
    return isLocationCommonActive(router, 'files-common-favorites', 'files-common-search')
  }

  // the root of a space can be given as the space itself, which has another id than its root folder
  function isOpenFolder(space: SpaceResource, folder: Resource) {
    const openFolder = unref(currentFolder)
    if (!openFolder) {
      return false
    }
    const isSamePath = normalizePath(openFolder.path) === normalizePath(folder.path)
    return openFolder.id === folder.id || (openFolder.storageId === space.id && isSamePath)
  }

  /**
   * whether the view lists what a move concerns and still is the one it started in: the folder
   * that was open, or favorites and search results. other views without an open folder list their
   * own kind of resources, e.g. the shares, a move within a folder tree leaves them as they are.
   */
  function isViewToUpdate(originalCurrentFolderId: string | undefined) {
    const openFolder = unref(currentFolder)
    if (!openFolder) {
      return isCommonView()
    }
    return openFolder.id === originalCurrentFolderId
  }

  // a move out of a folder view takes the resources out of it, favorites and search results stay
  function isMoveOutOfFolderView(transferType: TransferType) {
    return transferType === TransferType.MOVE && !isCommonView()
  }

  // where the main view goes after a move that took its open folder along: the folder got moved
  // itself or with a folder above it (e.g. one dragged in a folder tree). replacing it or a folder
  // above it gets refused before the move starts, see ResourceTransfer.
  function getMovedOpenFolderLocation(
    transferData: TransferData[],
    successful: Resource[],
    isMovedIntoOtherSpace: boolean
  ) {
    const movedOpenFolder = successful.find((resource) =>
      isSameResource(resource, unref(currentFolder))
    )
    if (movedOpenFolder) {
      return {
        path: movedOpenFolder.path,
        ...(!isMovedIntoOtherSpace && { fileId: movedOpenFolder.fileId })
      }
    }
    const transfers = getSucceededTransfers(transferData, successful)
    const movedAbove = transfers.find(({ resource }) =>
      isFolderAbove(resource, unref(currentFolder))
    )
    if (!movedAbove) {
      return null
    }
    const { path, fileId } = unref(currentFolder)
    return {
      path: rebasePath(path, movedAbove.resource.path, movedAbove.path),
      ...(!isMovedIntoOtherSpace && { fileId })
    }
  }

  // a resource that got replaced in the open folder is listed with another id than the one that
  // took its place
  function removeReplacedResources(resource: Resource) {
    const replaced = resourcesStore.resources.filter(
      ({ id, path }) => path === resource.path && id !== resource.id
    )
    if (replaced.length) {
      resourcesStore.removeResources(replaced)
    }
  }

  // the transferred resources show up in the view if they are listed there or went into the open
  // folder. a resource moved into another space is listed with the id it had before, which only
  // its old space knows, so it gets loaded by its path.
  async function upsertTransferredResources(
    targetSpace: SpaceResource,
    targetFolder: Resource,
    successful: Resource[],
    isMovedIntoOtherSpace: boolean
  ) {
    const loaded = await Promise.allSettled(
      successful.map((resource) => {
        const location = isMovedIntoOtherSpace ? { path: resource.path } : resource
        return clientService.webdav.getFileInfo(targetSpace, location)
      })
    )
    const isDestinationActiveFolder = isOpenFolder(targetSpace, targetFolder)
    loaded.forEach((result, index) => {
      if (result.status !== 'fulfilled') {
        return
      }
      const resource = result.value
      if (isShareSpaceResource(targetSpace)) {
        resource.remoteItemId = targetSpace.id
      }
      const previous = resourcesStore.resources.find(({ id }) => id === successful[index].id)
      if (previous && previous.id !== resource.id) {
        resourcesStore.removeResources([previous])
      }
      const isResourceInCurrentList =
        !!previous || resourcesStore.resources.some(({ id }) => id === resource.id)
      if (isDestinationActiveFolder) {
        removeReplacedResources(resource)
      }
      if (isResourceInCurrentList || isDestinationActiveFolder) {
        resourcesStore.upsertResource(resource)
      }
    })
  }

  /**
   * a move out of a folder view removes the moved resources from it, or follows the open folder if
   * it got moved. a copy into another space, a move into the open folder or a move in favorites or
   * search results updates the listed resources instead.
   */
  function updateResourceView({
    transferData,
    successful,
    sourceSpace,
    targetSpace,
    targetFolder
  }: {
    transferData: TransferData[]
    successful: Resource[]
    sourceSpace: SpaceResource
    targetSpace: SpaceResource
    targetFolder: Resource
  }) {
    const isMovedIntoOtherSpace =
      transferData[0].transferType === TransferType.MOVE && sourceSpace.id !== targetSpace.id
    // the transfer type is copy for a move into a space the resources can't be moved into
    if (isMoveOutOfFolderView(transferData[0].transferType)) {
      const location = getMovedOpenFolderLocation(transferData, successful, isMovedIntoOtherSpace)
      if (location) {
        return router.push(createFileRouteOptions(targetSpace, location))
      }

      resourcesStore.removeResources(successful)
      // moved into the open folder, e.g. by dragging a folder of a folder tree onto another one
      if (!isOpenFolder(targetSpace, targetFolder)) {
        return
      }
    }
    return upsertTransferredResources(targetSpace, targetFolder, successful, isMovedIntoOtherSpace)
  }

  async function moveSelectedFiles({
    targetSpace,
    targetFolder,
    sourceSpace,
    resources,
    operationId,
    onMoved,
    onFailed
  }: {
    targetSpace: SpaceResource
    targetFolder: Resource
    sourceSpace: SpaceResource
    resources: Resource[]
    operationId: number
    onMoved?: MoveResourcesOptions['onMoved']
    onFailed?: MoveResourcesOptions['onFailed']
  }) {
    // the open folder lets the transfer refuse replacing it or one of its ancestors with a moved folder
    const resourceTransfer = new ResourceTransfer(
      sourceSpace,
      resources,
      targetSpace,
      targetFolder,
      currentFolder,
      clientService,
      $gettext,
      $ngettext
    )

    let transferData: TransferData[]
    try {
      transferData = await resourceTransfer.getTransferData(TransferType.MOVE)
    } catch (error) {
      console.error(error)
      const failed = resources.map(({ name }) => ({ resourceName: name, error }))
      resourceTransfer.showResultMessage(failed, [], TransferType.MOVE)
      onFailed?.(failed)
      return
    }
    if (!transferData.length) {
      return
    }
    const originalCurrentFolderId = unref(currentFolder)?.id
    // the selection belongs to the listed resources, moving others (e.g. in a folder tree) keeps it
    const isMovingListedResources = resources.some(({ id }) =>
      resourcesStore.resources.some((listed) => listed.id === id)
    )

    startWorker(transferData, ({ successful, failed }) => {
      showMoveResultMessage({
        resourceTransfer,
        transferData,
        operationId,
        sourceSpace,
        targetSpace,
        targetFolder,
        originalResources: resources,
        successful,
        failed
      })
      if (failed.length) {
        onFailed?.(failed)
      }

      if (!successful.length) {
        return
      }

      onMoved?.(successful)

      if (!isViewToUpdate(originalCurrentFolderId)) {
        return
      }

      if (isMovingListedResources) {
        resourcesStore.resetSelection()
      }
      return updateResourceView({
        transferData,
        successful,
        sourceSpace,
        targetSpace,
        targetFolder
      })
    })
  }

  async function moveResources({
    resources,
    sourceSpace,
    targetSpace,
    targetFolder,
    onMoved,
    onFailed
  }: MoveResourcesOptions) {
    const getSourceSpace = sourceSpace ? () => sourceSpace : getMatchingSpace
    const movableResources = resources.filter((resource) => {
      return (
        getSourceSpace(resource).id !== targetSpace.id ||
        dirname(resource.path) !== targetFolder.path
      )
    })

    if (!movableResources.length) {
      showMessage({
        title: $gettext('You cannot move resources into the same folder.')
      })
      return
    }

    const operationId = createUndoOperationId()
    const promises = groupResourcesBySpace(movableResources, getSourceSpace).map(
      ({ space, resources: spaceResources }) =>
        moveSelectedFiles({
          targetSpace,
          targetFolder,
          sourceSpace: space,
          resources: spaceResources,
          operationId,
          onMoved,
          onFailed
        })
    )
    await Promise.all(promises)
  }

  return { moveResources }
}
