import { computed, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { storeToRefs } from 'pinia'
import PQueue from 'p-queue'
import type { Action, TransferData } from '@opencloud-eu/web-pkg'
import {
  canBeMoved,
  createFileRouteOptions,
  isItemInCurrentFolder,
  isSameResource,
  publishTransferFinished,
  TransferType,
  useClientService,
  useConfigStore,
  useMessages,
  useResourcesStore,
  useRouter,
  useVaultStore
} from '@opencloud-eu/web-pkg'
import {
  dirname,
  extractNodeId,
  isShareSpaceResource,
  Resource,
  SpaceResource
} from '@opencloud-eu/web-client'
import { getUndoShortcutLabel } from '../useUndoMessage'
import { useLocationGuard } from '../useLocationGuard'
import { isFolderAbove, rebasePath } from '../../../helpers/path'

export type MovedResource = {
  /** the resource at its original location */
  original: Resource
  /** the resource at its new location */
  moved: Resource
}

export type UndoMoveActionOptions = {
  space: SpaceResource
  targetSpace: SpaceResource
  targetFolder: Resource
  movedResources: MovedResource[]
  callback?: () => void
}

function isSameNode(fileId: string, otherFileId: string) {
  if (fileId === otherFileId) {
    return true
  }
  const nodeId = extractNodeId(fileId)
  return !!nodeId && nodeId === extractNodeId(otherFileId)
}

export const useFileActionsUndoMove = () => {
  const { $gettext } = useGettext()
  const { showErrorMessage } = useMessages()
  const { webdav } = useClientService()
  const resourcesStore = useResourcesStore()
  const { currentFolder } = storeToRefs(resourcesStore)
  const router = useRouter()
  const vaultStore = useVaultStore()
  const configStore = useConfigStore()
  const { captureLocation } = useLocationGuard()

  async function updateView({ space, targetFolder, movedResources }: UndoMoveActionOptions) {
    const movedCurrentFolder = movedResources.find(({ moved }) =>
      isSameResource(moved, unref(currentFolder))
    )
    if (movedCurrentFolder) {
      const { path, fileId } = movedCurrentFolder.original
      await router.push(createFileRouteOptions(space, { path, fileId }))
      return
    }

    // the current folder got moved back with a folder above it, e.g. one dragged in a folder tree
    const movedAboveCurrentFolder = movedResources.find(({ moved }) =>
      isFolderAbove(moved, unref(currentFolder))
    )
    if (movedAboveCurrentFolder) {
      const { original, moved } = movedAboveCurrentFolder
      const { path, fileId } = unref(currentFolder)
      await router.push(
        createFileRouteOptions(space, { path: rebasePath(path, moved.path, original.path), fileId })
      )
      return
    }

    if (unref(currentFolder)?.id === targetFolder.id) {
      resourcesStore.removeResources(
        resourcesStore.resources.filter(({ id }) =>
          movedResources.some(({ moved }) => isSameNode(id, moved.id))
        )
      )
      return
    }

    const resourcesToUpdate = movedResources.filter(({ original }) => {
      return (
        resourcesStore.resources.some(({ id }) => id === original.id) ||
        isItemInCurrentFolder({ resourcesStore, parentFolderId: original.parentFolderId })
      )
    })

    const isSameLocation = captureLocation()
    const results = await Promise.allSettled(
      resourcesToUpdate.map(({ original }) => webdav.getFileInfo(space, { path: original.path }))
    )
    if (!isSameLocation()) {
      return
    }

    results
      .filter((result) => result.status === 'fulfilled')
      .forEach(({ value }) => {
        if (isShareSpaceResource(space)) {
          value.remoteItemId = space.id
        }
        resourcesStore.upsertResource(value)
      })
  }

  // moving back is a move as well, others follow it like any other one, e.g. the folder trees
  function publishMovedBack(
    space: SpaceResource,
    targetSpace: SpaceResource,
    movedResources: MovedResource[],
    movedBack: MovedResource[]
  ) {
    const transferData = movedResources.map<TransferData>(({ original, moved }) => ({
      resource: moved,
      sourceSpace: targetSpace,
      targetSpace: space,
      targetFolder: {
        id: original.parentFolderId,
        storageId: original.storageId,
        path: dirname(original.path),
        isFolder: true
      },
      path: original.path,
      overwrite: false,
      transferType: TransferType.MOVE
    }))
    publishTransferFinished({ transferData, successful: movedBack.map(({ original }) => original) })
  }

  async function undoMoveHandler({
    space,
    targetSpace,
    targetFolder,
    movedResources,
    callback
  }: UndoMoveActionOptions) {
    // remove the message and the shortcut right away, so the same move can't be undone twice
    callback?.()

    const queue = new PQueue({
      concurrency: configStore.options.concurrentRequests.resourceBatchActions
    })
    const results = await Promise.allSettled(
      movedResources.map((movedResource) =>
        queue.add(async () => {
          const { original, moved } = movedResource
          // something else may have taken the place of the moved resource meanwhile. a resource
          // moved into another space keeps its node id only.
          const { fileId } = await webdav.getFileInfo(targetSpace, { path: moved.path })
          if (!isSameNode(fileId, moved.fileId)) {
            throw new Error($gettext('»%{name}« has been replaced meanwhile', { name: moved.name }))
          }
          // no overwrite, the original location might be taken by now
          await webdav.moveFiles(targetSpace, { path: moved.path }, space, { path: original.path })
          if (targetSpace.id === space.id) {
            vaultStore.moveEngine(space.id, moved.path, original.path)
          }
          return movedResource
        })
      )
    )

    const movedBack = results.filter((r) => r.status === 'fulfilled').map(({ value }) => value)
    if (movedBack.length) {
      publishMovedBack(space, targetSpace, movedResources, movedBack)
      await updateView({ space, targetSpace, targetFolder, movedResources: movedBack })
    }

    const errors = results.filter((r) => r.status === 'rejected').map(({ reason }) => reason)
    if (errors.length) {
      errors.forEach((e) => console.error(e))
      showErrorMessage({
        title: $gettext('Failed to undo the move'),
        errors
      })
    }
  }

  const actions = computed<Action<UndoMoveActionOptions>[]>(() => {
    return [
      {
        name: 'undoMove',
        icon: 'arrow-go-back',
        shortcut: getUndoShortcutLabel($gettext),
        isVisible: ({ targetFolder, movedResources }) => {
          if (!movedResources.length) {
            return false
          }
          return movedResources.every(({ original }) => canBeMoved(original, targetFolder.path))
        },
        label: () => $gettext('Undo'),
        handler: undoMoveHandler
      }
    ]
  })

  return {
    actions
  }
}
