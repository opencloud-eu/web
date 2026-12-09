import { Resource, SpaceResource, dirname, isShareSpaceResource } from '@opencloud-eu/web-client'
import { storeToRefs } from 'pinia'
import { unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import {
  createFileRouteOptions,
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
