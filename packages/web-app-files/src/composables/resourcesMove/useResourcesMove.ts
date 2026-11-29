import {
  HttpError,
  Resource,
  SpaceResource,
  dirname,
  isShareSpaceResource
} from '@opencloud-eu/web-client'
import { storeToRefs } from 'pinia'
import { nextTick, ref, unref } from 'vue'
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
import { isFolderAbove, isPathAtOrBelow, normalizePath } from '../../helpers/path'

export interface MoveResourcesOptions {
  resources: Resource[]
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
    failed: { resourceName: string; error: HttpError }[],
    options: { started: boolean }
  ) => void
}

/**
 * Moves resources into a folder: groups them by their space, moves each group and updates the
 * resource view afterwards. Moves into another space become copies.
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
    onMoved,
    onFailed
  }: {
    targetSpace: SpaceResource
    targetFolder: Resource
    sourceSpace: SpaceResource
    resources: Resource[]
    onMoved?: MoveResourcesOptions['onMoved']
    onFailed?: MoveResourcesOptions['onFailed']
  }) {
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
    // effectiveTransferType will be copy, when we want to move cross-space
    const effectiveTransferType = transferData[0].transferType
    const originalCurrentFolderId = unref(currentFolder)?.id

    startWorker(transferData, ({ successful, failed }) => {
      resourceTransfer.showResultMessage(failed, successful, effectiveTransferType)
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
    targetSpace,
    targetFolder,
    onMoved,
    onFailed
  }: MoveResourcesOptions) {
    const movableResources = resources.filter((resource) => {
      const sourceSpace = getMatchingSpace(resource)
      return sourceSpace.id !== targetSpace.id || dirname(resource.path) !== targetFolder.path
    })

    if (!movableResources.length) {
      showMessage({
        title: $gettext('You cannot move resources into the same folder.')
      })
      return
    }

    const resourceSpaceMapping = movableResources.reduce<
      Record<string, { space: SpaceResource; resources: Resource[] }>
    >((acc, resource) => {
      if (resource.storageId in acc) {
        acc[resource.storageId].resources.push(resource)
        return acc
      }

      const sourceSpace = getMatchingSpace(resource)

      if (!(sourceSpace.id in acc)) {
        acc[sourceSpace.id] = { space: sourceSpace, resources: [] }
      }

      acc[sourceSpace.id].resources.push(resource)
      return acc
    }, {})

    const promises = Object.values(resourceSpaceMapping).map(({ space: sourceSpace, resources }) =>
      moveSelectedFiles({ targetSpace, targetFolder, sourceSpace, resources, onMoved, onFailed })
    )
    await Promise.all(promises)
  }

  return { moveResources }
}
