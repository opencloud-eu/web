import { computed, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { storeToRefs } from 'pinia'
import PQueue from 'p-queue'
import type { Action } from '@opencloud-eu/web-pkg'
import {
  canBeMoved,
  createFileRouteOptions,
  isItemInCurrentFolder,
  isSameResource,
  useClientService,
  useConfigStore,
  useMessages,
  useResourcesStore,
  useRouter,
  useVaultStore
} from '@opencloud-eu/web-pkg'
import { isShareSpaceResource, Resource, SpaceResource } from '@opencloud-eu/web-client'
import { getUndoShortcutLabel } from '../useUndoMessage'

export type MovedResource = {
  /** the resource at its original location */
  original: Resource
  /** the resource at its new location */
  moved: Resource
}

export type UndoMoveActionOptions = {
  space: SpaceResource
  targetFolder: Resource
  movedResources: MovedResource[]
  callback?: () => void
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

  async function updateView({ space, targetFolder, movedResources }: UndoMoveActionOptions) {
    const movedCurrentFolder = movedResources.find(({ moved }) =>
      isSameResource(moved, unref(currentFolder))
    )
    if (movedCurrentFolder) {
      const { path, fileId } = movedCurrentFolder.original
      await router.push(createFileRouteOptions(space, { path, fileId }))
      return
    }

    if (unref(currentFolder)?.id === targetFolder.id) {
      resourcesStore.removeResources(movedResources.map(({ moved }) => moved))
      return
    }

    const resourcesToUpdate = movedResources.filter(({ original }) => {
      return (
        resourcesStore.resources.some(({ id }) => id === original.id) ||
        isItemInCurrentFolder({ resourcesStore, parentFolderId: original.parentFolderId })
      )
    })

    // the user may navigate elsewhere meanwhile, the resources must not show up there
    const folderId = unref(currentFolder)?.id
    const routeName = unref(router.currentRoute).name
    const results = await Promise.allSettled(
      resourcesToUpdate.map(({ original }) => webdav.getFileInfo(space, { path: original.path }))
    )
    if (unref(currentFolder)?.id !== folderId || unref(router.currentRoute).name !== routeName) {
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

  async function undoMoveHandler({
    space,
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
          // something else may have taken the place of the moved resource meanwhile
          const { fileId } = await webdav.getFileInfo(space, { path: moved.path })
          if (fileId !== moved.fileId) {
            throw new Error($gettext('»%{name}« has been replaced meanwhile', { name: moved.name }))
          }
          // no overwrite, the original location might be taken by now
          await webdav.moveFiles(space, { path: moved.path }, space, { path: original.path })
          vaultStore.moveEngine(space.id, moved.path, original.path)
          return movedResource
        })
      )
    )

    const movedBack = results.filter((r) => r.status === 'fulfilled').map(({ value }) => value)
    if (movedBack.length) {
      await updateView({ space, targetFolder, movedResources: movedBack })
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
