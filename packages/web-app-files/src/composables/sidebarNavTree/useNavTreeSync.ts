import { computed, unref, watch } from 'vue'
import { dirname, SpaceResource, urlJoin } from '@opencloud-eu/web-client'
import {
  eventBus,
  getSucceededTransfers,
  locationSpacesGeneric,
  OcUppyFile,
  ResourcesChangedEvent,
  resourcesChangedEventTopic,
  TransferFinishedEvent,
  transferFinishedEventTopic,
  TransferType,
  UppyService,
  useExtensionRegistry,
  useResourcesStore,
  useRouteName,
  useService,
  useSpacesStore
} from '@opencloud-eu/web-pkg'
import {
  getNavTreeAncestorPaths,
  getNavTreeNodeKey,
  isNavTreeVaultPath
} from '../../helpers/sidebarNavTree'
import { useSidebarNavTreeStore } from '../piniaStores'
import { normalizePath } from '../../helpers/path'
import { useNavTreeLoader } from './useNavTreeLoader'

interface FolderRef {
  space: SpaceResource
  path: string
}

/**
 * Keeps the sidebar folder trees up to date: after a change, the folders the trees know whose
 * subfolders changed get loaded again. Only folders matter for the trees:
 * - own changes, e.g. renaming the open folder via the breadcrumb or deleting a folder out of
 *   search results
 * - moved or copied resources, wherever that happened (tree drop, files view drop, location
 *   picker, clipboard): every transfer reports when it finished
 * - uploaded folders
 * - the folders of the folder open in the main view, e.g. one created there
 */
export function useNavTreeSync() {
  const spacesStore = useSpacesStore()
  const resourcesStore = useResourcesStore()
  const routeName = useRouteName()
  const extensionRegistry = useExtensionRegistry()
  const uppyService = useService<UppyService>('$uppyService')
  const navTreeStore = useSidebarNavTreeStore()
  const { refreshFolder } = useNavTreeLoader()

  function refreshFolders(folders: FolderRef[]) {
    folders.forEach(({ space, path }) => refreshFolder(space, path))
  }

  function syncChange(event: ResourcesChangedEvent) {
    const { space } = event
    switch (event.kind) {
      case 'renamed':
        if (event.resource.isFolder) {
          refreshFolder(space, dirname(event.oldPath))
        }
        break
      case 'deleted':
        refreshFolders(
          event.resources
            .filter(({ isFolder }) => isFolder)
            .map(({ path }) => ({ space, path: dirname(path) }))
        )
        break
      case 'restored': {
        // a restored folder might have replaced one at its path
        const restoredFolders = event.resources.filter(({ isFolder }) => isFolder)
        const paths = [
          ...restoredFolders.map(({ path }) => path),
          ...event.resources.map(({ path }) => dirname(path)),
          // the folders above a created one might have been missing and created as well
          ...event.createdFolderPaths.flatMap(getNavTreeAncestorPaths)
        ]
        refreshFolders(paths.map((path) => ({ space, path })))
        break
      }
    }
  }

  // whether the loaded subfolders of the parent of a folder list it
  function isListed(space: SpaceResource, path: string) {
    const folders = navTreeStore.getLoadedFolders(getNavTreeNodeKey(space.id, dirname(path)))
    return !!folders?.some((folder) => normalizePath(folder.path) === normalizePath(path))
  }

  // the targets, the parents of targets created on the way (e.g. in the location picker), the old
  // parents of moved folders and folders that got replaced
  function syncTransfer({ transferData, successful }: TransferFinishedEvent) {
    const folders = transferData.flatMap(({ targetSpace, targetFolder }) => {
      const target = { space: targetSpace, path: targetFolder.path }
      if (isListed(targetSpace, targetFolder.path)) {
        return [target]
      }
      return [target, { space: targetSpace, path: dirname(targetFolder.path) }]
    })
    for (const transfer of getSucceededTransfers(transferData, successful)) {
      const { resource, sourceSpace, targetSpace, path, overwrite, transferType } = transfer
      if (!resource.isFolder) {
        continue
      }
      if (overwrite) {
        folders.push({ space: targetSpace, path })
      }
      if (transferType === TransferType.MOVE) {
        folders.push({ space: sourceSpace, path: dirname(resource.path) })
      }
    }
    refreshFolders(folders)
  }

  // an upload created a folder, its parent lists it from now on
  function syncCreatedFolder({ meta }: OcUppyFile) {
    if (!meta?.isFolder) {
      return
    }
    const space = spacesStore.getSpace(meta.spaceId)
    if (space) {
      // the path of the parent below the upload target
      refreshFolder(space, urlJoin(meta.currentFolder, meta.relativeFolder))
    }
  }

  // the folder open in the main view and its folders, once they finished loading. folders of a
  // received share carry the storage id and path of the owner's space, they stay out like vaults.
  const openFolder = computed(() => {
    const { currentFolder, resources, resourcesLoading } = resourcesStore
    if (unref(routeName) !== locationSpacesGeneric.name || resourcesLoading) {
      return null
    }
    if (!currentFolder?.storageId || currentFolder.remoteItemId) {
      return null
    }
    const space = spacesStore.getSpace(currentFolder.storageId)
    if (!space || isNavTreeVaultPath(extensionRegistry, space, currentFolder.path)) {
      return null
    }
    const folders = resources
      .filter(({ isFolder }) => isFolder)
      .map(({ id, path }) => `${id}:${path}`)
      .sort()
      .join('\n')
    return { space, path: currentFolder.path, folders }
  })

  // the folders of the folder open in the main view changed, e.g. one got created via "New
  // folder", which reports no change. opening a folder changes nothing.
  function watchOpenFolder() {
    let last: { space: SpaceResource; path: string; folders: string } | null = null
    return watch(
      openFolder,
      (current) => {
        if (!current) {
          return
        }
        const previous = last
        last = current
        const isSameFolder =
          previous?.space.id === current.space.id && previous.path === current.path
        if (isSameFolder && previous.folders !== current.folders) {
          refreshFolder(current.space, current.path)
        }
      },
      { immediate: true }
    )
  }

  /**
   * follows the changes, transfers and uploads, for the lifetime of the app. returns how to stop
   * that
   */
  function subscribe() {
    const changesToken = eventBus.subscribe(resourcesChangedEventTopic, syncChange)
    const transfersToken = eventBus.subscribe(transferFinishedEventTopic, syncTransfer)
    const createdFoldersToken = uppyService.subscribe('uploadSuccess', syncCreatedFolder)
    const stopWatchingOpenFolder = watchOpenFolder()
    return () => {
      eventBus.unsubscribe(resourcesChangedEventTopic, changesToken)
      eventBus.unsubscribe(transferFinishedEventTopic, transfersToken)
      uppyService.unsubscribe('uploadSuccess', createdFoldersToken)
      stopWatchingOpenFolder()
    }
  }

  return { subscribe }
}
