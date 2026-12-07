import { computed, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import type { Action, FileActionOptions } from '@opencloud-eu/web-pkg'
import {
  useMessages,
  useResourcesStore,
  useCapabilityStore,
  useClientService,
  isLocationCommonActive,
  isItemInCurrentFolder,
  useRouter,
  useExtensionRegistry,
  resolveVaultEngine,
  decryptVaultPath
} from '@opencloud-eu/web-pkg'
import { useFileActionsRestore } from './useFileActionsRestore'
import { getUndoShortcutLabel } from '../useUndoMessage'
import { useLocationGuard } from '../useLocationGuard'
import { storeToRefs } from 'pinia'
import {
  isPersonalSpaceResource,
  isProjectSpaceResource,
  isSearchResource,
  Resource
} from '@opencloud-eu/web-client'

type UndoActionOptions = FileActionOptions & { callback?: () => void }

export const useFileActionsUndoDelete = () => {
  const { $gettext } = useGettext()
  const { showErrorMessage } = useMessages()
  const { webdav, graphAuthenticated } = useClientService()
  const capabilityStore = useCapabilityStore()
  const resourcesStore = useResourcesStore()
  const { currentFolder } = storeToRefs(resourcesStore)
  const router = useRouter()
  const extensionRegistry = useExtensionRegistry()
  const { captureLocation } = useLocationGuard()

  const { actions: restoreActions } = useFileActionsRestore({
    showSuccessMessage: false,
    onRestoreComplete: async ({ space, resources }) => {
      const isSameLocation = captureLocation()
      const isFavoritesLocation = isLocationCommonActive(router, 'files-common-favorites')

      if (isFavoritesLocation) {
        const { resources: children } = await graphAuthenticated.search.queryResources(
          'is:favorite',
          { limit: 'all' }
        )
        if (!isSameLocation()) {
          return
        }

        resourcesStore.upsertResources(
          children.filter(({ id }) => resources.some((s) => s.id === transformToTrashId(id)))
        )
        return
      }

      if (isLocationCommonActive(router, 'files-common-search')) {
        // only resources deleted from the search results belong into them again
        const results = await Promise.allSettled(
          resources.filter(isSearchResource).map(async ({ path, highlights }) => {
            const resource = await webdav.getFileInfo(space, { path })
            return Object.assign(resource, { highlights })
          })
        )
        if (!isSameLocation()) {
          return
        }
        // upsert by id, search results can contain the same path from different spaces
        results
          .filter((r) => r.status === 'fulfilled')
          .forEach(({ value }) => resourcesStore.upsertResource(value))
        return
      }

      if (isItemInCurrentFolder({ resourcesStore, parentFolderId: resources[0].parentFolderId })) {
        // update local folder
        const { children } = await webdav.listFiles(space, { path: unref(currentFolder).path })
        if (!isSameLocation()) {
          return
        }
        resourcesStore.upsertResources(
          children.filter(({ id }) => resources.some((s) => s.id === transformToTrashId(id)))
        )
      }
    }
  })

  const transformToTrashId = (id: string) => {
    // deleted files only have the "fileId" without the "storageId$driveId!" prefix
    return id.includes('!') ? id.split('!')[1] : id
  }

  const undoDeleteHandler = async ({ space, resources, callback }: UndoActionOptions) => {
    try {
      // resources carry server (encrypted) vault paths. restore expects cleartext for unlocked
      // vaults and re-encrypts them, so only decrypt if the vault is unlocked by now.
      const resourcesToRestore = await Promise.all(
        resources.map(async (res) => {
          const resource = { ...res, id: transformToTrashId(res.id) } as Resource
          const engine = await resolveVaultEngine(extensionRegistry, space, resource.path)
          if (engine) {
            resource.path = await decryptVaultPath(engine, resource.path)
          }
          return resource
        })
      )

      const restoreAction = unref(restoreActions)[0]
      await restoreAction.handler({ space, resources: resourcesToRestore })
      callback()
    } catch (e) {
      console.error(e)
      showErrorMessage({
        title: $gettext('Failed to restore files'),
        errors: [e]
      })
    }
  }

  const actions = computed<Action<UndoActionOptions>[]>(() => {
    return [
      {
        name: 'undoDelete',
        icon: 'arrow-go-back',
        shortcut: getUndoShortcutLabel($gettext),
        isVisible: ({ space }) => {
          if (!capabilityStore.davTrashbin) {
            return false
          }
          return isProjectSpaceResource(space) || isPersonalSpaceResource(space)
        },
        label: () => $gettext('Undo'),
        handler: undoDeleteHandler
      }
    ]
  })

  return {
    actions
  }
}
