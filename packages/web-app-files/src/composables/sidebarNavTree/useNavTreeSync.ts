import uniqBy from 'lodash-es/uniqBy'
import { dirname, SpaceResource, urlJoin } from '@opencloud-eu/web-client'
import {
  eventBus,
  getSucceededTransfers,
  ResourcesChangedEvent,
  resourcesChangedEventTopic,
  TransferFinishedEvent,
  transferFinishedEventTopic,
  TransferType,
  UploadResult,
  UppyService,
  useService,
  useSpacesStore
} from '@opencloud-eu/web-pkg'
import { useSidebarNavTreeStore } from '../piniaStores'
import { isPathAtOrBelow, normalizePath } from '../../helpers/path'
import { getNavTreeAncestorPaths, getNavTreeNodeKey } from '../../helpers/sidebarNavTree'
import { useNavTreeLoader } from './useNavTreeLoader'

/**
 * Keeps the sidebar folder trees up to date with what the user does outside of the folder open in
 * the main view, only folders matter for the trees:
 * - own changes, e.g. renaming the open folder via the breadcrumb or deleting a folder out of
 *   search results
 * - moved or copied resources, wherever that happened (tree drop, files view drop, location
 *   picker, clipboard): every transfer reports when it finished
 * - uploaded folders
 */
export function useNavTreeSync() {
  const navTreeStore = useSidebarNavTreeStore()
  const spacesStore = useSpacesStore()
  const uppyService = useService<UppyService>('$uppyService')
  const { refreshFolder } = useNavTreeLoader()

  function syncChange(event: ResourcesChangedEvent) {
    const { space } = event
    switch (event.kind) {
      case 'renamed':
        if (!event.resource.isFolder) {
          break
        }
        navTreeStore.renameFolder(space, event.oldPath, event.resource)
        break
      case 'deleted':
        event.resources
          .filter(({ isFolder }) => isFolder)
          .forEach(({ path }) => navTreeStore.removeFolder(space.id, path))
        break
      case 'restored': {
        // a restored resource might have replaced a folder at its path, also a restored file
        const paths = event.resources.map(({ path }) => path)
        paths.forEach((path) => navTreeStore.forgetFolder(space.id, path))
        const parentPaths = new Set([
          ...paths.map(dirname),
          // the folders above a created one might have been missing and created as well
          ...event.createdFolderPaths.flatMap(getNavTreeAncestorPaths)
        ])
        parentPaths.forEach((path) => refreshFolder(space, path))
        break
      }
    }
  }

  // what's known about moved folders at their old paths and about replaced folders is gone
  function forgetGoneFolders({ transferData, successful }: TransferFinishedEvent) {
    for (const transfer of getSucceededTransfers(transferData, successful)) {
      const { resource, sourceSpace, targetSpace, path, overwrite, transferType } = transfer
      // a folder might have been replaced, also by a file. it stays in the list of the target, which
      // gets reloaded
      if (overwrite) {
        navTreeStore.forgetFolder(targetSpace.id, path)
      }
      if (resource.isFolder && transferType === TransferType.MOVE) {
        navTreeStore.removeFolder(sourceSpace.id, resource.path)
      }
    }
  }

  // a target the tree doesn't list got created on the way, e.g. in the location picker. the
  // closest loaded folder above it lists what's new.
  function refreshAboveNewFolder(space: SpaceResource, path: string) {
    let childPath = normalizePath(path)
    for (const ancestorPath of getNavTreeAncestorPaths(path).reverse()) {
      const folders = navTreeStore.getNode(getNavTreeNodeKey(space.id, ancestorPath))?.folders
      if (!folders) {
        childPath = ancestorPath
        continue
      }
      if (!folders.some((folder) => normalizePath(folder.path) === childPath)) {
        refreshFolder(space, ancestorPath)
      }
      return
    }
  }

  function syncTransfer(event: TransferFinishedEvent) {
    forgetGoneFolders(event)

    // the targets got new subfolders, loaded ones get reloaded. the folder open in the main view
    // syncs via the resources store.
    const targets = uniqBy(event.transferData, ({ targetSpace, targetFolder }) => {
      return getNavTreeNodeKey(targetSpace.id, targetFolder.path)
    })
    for (const { targetSpace, targetFolder } of targets) {
      refreshFolder(targetSpace, targetFolder.path)
      refreshAboveNewFolder(targetSpace, targetFolder.path)
    }
  }

  // an uploaded folder got created in the folder that was open, with everything below it. loaded
  // folders on the way get reloaded, also when files failed, their folders exist. the folder open
  // in the main view syncs via the resources store.
  function syncUpload({ successful = [], failed = [] }: UploadResult) {
    const refreshed = new Set<string>()
    for (const { meta } of [...successful, ...failed]) {
      const space = spacesStore.spaces.find(({ id }) => id === meta.spaceId)
      if (!space || !meta.relativeFolder) {
        continue
      }
      const folderPath = urlJoin(meta.currentFolder, meta.relativeFolder)
      for (const path of getNavTreeAncestorPaths(folderPath)) {
        const key = getNavTreeNodeKey(space.id, path)
        if (refreshed.has(key) || !isPathAtOrBelow(path, meta.currentFolder)) {
          continue
        }
        refreshed.add(key)
        refreshFolder(space, path)
      }
    }
  }

  /**
   * follows the changes, transfers and uploads, for the lifetime of the app. returns how to stop
   * that
   */
  function subscribe() {
    const changesToken = eventBus.subscribe(resourcesChangedEventTopic, syncChange)
    const transfersToken = eventBus.subscribe(transferFinishedEventTopic, syncTransfer)
    const uploadsToken = uppyService.subscribe('uploadCompleted', syncUpload)
    return () => {
      eventBus.unsubscribe(resourcesChangedEventTopic, changesToken)
      eventBus.unsubscribe(transferFinishedEventTopic, transfersToken)
      uppyService.unsubscribe('uploadCompleted', uploadsToken)
    }
  }

  return { syncChange, syncTransfer, syncUpload, subscribe }
}
