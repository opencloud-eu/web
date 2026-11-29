import {
  Resource,
  SpaceResource,
  dirname,
  isShareSpaceResource,
  urlJoin
} from '@opencloud-eu/web-client'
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
import { isFolderAbove } from '../../helpers/isFolderAbove'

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
   * group of resources of the same space. a move that failed before it started (`started` is
   * false) failed at the target, e.g. because it got deleted meanwhile.
   */
  onFailed?: (
    failed: { resourceName: string; error: Error }[],
    options: { started: boolean }
  ) => void
}

/**
 * Moves resources into a folder: groups them by their space, moves each group and updates the
 * resource view afterwards. Moves into another space become copies. The result message offers an
 * undo where the moved resources can be moved back.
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

  // the root of a space can be given as the space itself, which has another id than its root folder
  function isOpenFolder(space: SpaceResource, folder: Resource) {
    const openFolder = unref(currentFolder)
    if (!openFolder) {
      return false
    }
    const isSamePath =
      urlJoin(openFolder.path, { leadingSlash: true }) ===
      urlJoin(folder.path, { leadingSlash: true })
    return openFolder.id === folder.id || (openFolder.storageId === space.id && isSamePath)
  }

  // favorites and search results list resources of several folders
  function isCommonView() {
    return (
      isLocationCommonActive(router, 'files-common-favorites') ||
      isLocationCommonActive(router, 'files-common-search')
    )
  }

  // a move out of a folder view takes the resources out of it, favorites and search results stay
  function isMoveOutOfFolderView(transferType: TransferType) {
    return transferType === TransferType.MOVE && !isCommonView()
  }

  // the transferred resources show up in the view if they are listed there or went into the open
  // folder
  async function upsertTransferredResources(
    targetSpace: SpaceResource,
    targetFolder: Resource,
    successful: Resource[]
  ) {
    const loaded = await Promise.allSettled(
      successful.map((resource) => clientService.webdav.getFileInfo(targetSpace, resource))
    )
    const isDestinationActiveFolder = isOpenFolder(targetSpace, targetFolder)
    for (const result of loaded) {
      if (result.status !== 'fulfilled') {
        continue
      }
      const resource = result.value
      if (isShareSpaceResource(targetSpace)) {
        resource.remoteItemId = targetSpace.id
      }
      const isResourceInCurrentList = resourcesStore.resources.some(({ id }) => id === resource.id)
      if (isResourceInCurrentList || isDestinationActiveFolder) {
        resourcesStore.upsertResource(resource)
      }
    }
  }

  /**
   * a move out of a folder view removes the moved resources from it, or follows the open folder if
   * it got moved itself. a copy into another space or a move in favorites or search results
   * updates the listed resources instead.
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
    // the transfer type is copy for a move into another space
    if (isMoveOutOfFolderView(transferData[0].transferType)) {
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
      // the open folder moved along with a folder above it, e.g. one dragged in a folder tree
      const movedAbove = getSucceededTransfers(transferData, successful).find(({ resource }) =>
        isFolderAbove(resource, unref(currentFolder))
      )
      if (movedAbove) {
        const { path, fileId } = unref(currentFolder)
        const newPath = `${movedAbove.path}${path.slice(movedAbove.resource.path.length)}`
        return router.push(createFileRouteOptions(sourceSpace, { path: newPath, fileId }))
      }

      resourcesStore.removeResources(successful)
      // moved into the open folder, e.g. by dragging a folder of a folder tree onto another one
      if (!isOpenFolder(targetSpace, targetFolder)) {
        return
      }
    }
    return upsertTransferredResources(targetSpace, targetFolder, successful)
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
      onFailed?.(failed, { started: false })
      return
    }
    if (!transferData.length) {
      return
    }
    const originalCurrentFolderId = unref(currentFolder)?.id

    startWorker(transferData, ({ successful, failed }) => {
      showMoveResultMessage({
        resourceTransfer,
        transferData,
        operationId,
        sourceSpace,
        targetFolder,
        originalResources: resources,
        successful,
        failed
      })
      if (failed.length) {
        onFailed?.(failed, { started: true })
      }

      if (!successful.length) {
        return
      }

      onMoved?.(successful)

      if (unref(currentFolder) && originalCurrentFolderId !== unref(currentFolder).id) {
        return
      }

      resourcesStore.resetSelection()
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
