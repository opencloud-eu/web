import { Resource, SpaceResource, dirname, isShareSpaceResource } from '@opencloud-eu/web-client'
import { storeToRefs } from 'pinia'
import { nextTick, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import {
  createFileRouteOptions,
  eventBus,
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
import { isFolderAbove, isPathAtOrBelow, normalizePath } from '../../helpers/path'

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
    const isSamePath = normalizePath(openFolder.path) === normalizePath(folder.path)
    return openFolder.id === folder.id || (openFolder.storageId === space.id && isSamePath)
  }

  // favorites and search results list resources of several folders
  function isCommonView() {
    return (
      isLocationCommonActive(router, 'files-common-favorites') ||
      isLocationCommonActive(router, 'files-common-search')
    )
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

  // the folder that took the place of the open folder or of a folder above it, e.g. one dragged in
  // a folder tree and dropped with "Replace". the open folder is gone then.
  function getReplacementOfOpenFolder(transfers: TransferData[], successful: Resource[]) {
    const openFolder = unref(currentFolder)
    if (!openFolder) {
      return null
    }
    const replacing = transfers.find(({ overwrite, targetSpace, path }) => {
      const isInSpaceOfOpenFolder = targetSpace.id === openFolder.storageId
      return overwrite && isInSpaceOfOpenFolder && isPathAtOrBelow(openFolder.path, path)
    })
    if (!replacing) {
      return null
    }
    const replacement = successful.find(({ id }) => id === replacing.resource.id)
    return { path: replacing.path, fileId: replacement?.fileId }
  }

  // where the main view goes after a move that took its open folder along: the folder got moved
  // itself or with a folder above it (e.g. one dragged in a folder tree), or it got replaced
  function getMovedOpenFolderLocation(transferData: TransferData[], successful: Resource[]) {
    const movedOpenFolder = successful.find((resource) =>
      isSameResource(resource, unref(currentFolder))
    )
    if (movedOpenFolder) {
      return { path: movedOpenFolder.path, fileId: movedOpenFolder.fileId }
    }
    const transfers = getSucceededTransfers(transferData, successful)
    const movedAbove = transfers.find(({ resource }) =>
      isFolderAbove(resource, unref(currentFolder))
    )
    if (movedAbove) {
      const { path, fileId } = unref(currentFolder)
      return { path: `${movedAbove.path}${path.slice(movedAbove.resource.path.length)}`, fileId }
    }
    return getReplacementOfOpenFolder(transfers, successful)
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
      if (isDestinationActiveFolder) {
        removeReplacedResources(resource)
      }
      if (isResourceInCurrentList || isDestinationActiveFolder) {
        resourcesStore.upsertResource(resource)
      }
    }
  }

  // the folder view loads again when its path changes. a folder that replaced the open folder is
  // at the same path, so the view gets told to load it.
  async function followOpenFolder(
    space: SpaceResource,
    location: { path: string; fileId: string }
  ) {
    const isSamePath = location.path === unref(currentFolder).path
    await router.push(createFileRouteOptions(space, location))
    if (isSamePath) {
      await nextTick()
      eventBus.publish('app.files.list.load')
    }
  }

  /**
   * a move out of a folder view removes the moved resources from it, or follows the open folder if
   * it got moved or replaced. a copy into another space, a move into the open folder or a move in
   * favorites or search results updates the listed resources instead.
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
      const location = getMovedOpenFolderLocation(transferData, successful)
      if (location) {
        return followOpenFolder(sourceSpace, location)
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

      if (!isViewToUpdate(originalCurrentFolderId)) {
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
