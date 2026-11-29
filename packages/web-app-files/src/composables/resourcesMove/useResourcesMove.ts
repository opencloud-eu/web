import {
  HttpError,
  Resource,
  SpaceResource,
  dirname,
  isShareSpaceResource,
  urlJoin
} from '@opencloud-eu/web-client'
import { storeToRefs } from 'pinia'
import { ref, unref } from 'vue'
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
import { isFolderAbove } from '../../helpers/isFolderAbove'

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
    const isSamePath =
      urlJoin(openFolder.path, { leadingSlash: true }) ===
      urlJoin(folder.path, { leadingSlash: true })
    return openFolder.id === folder.id || (openFolder.storageId === space.id && isSamePath)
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

    startWorker(transferData, async ({ successful, failed }) => {
      resourceTransfer.showResultMessage(failed, successful, effectiveTransferType)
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

      const isDestinationActiveFolder = isOpenFolder(targetSpace, targetFolder)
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
