import { dirname, SpaceResource } from '@opencloud-eu/web-client'
import {
  eventBus,
  getSucceededTransfers,
  ResourcesChangedEvent,
  resourcesChangedEventTopic,
  TransferFinishedEvent,
  transferFinishedEventTopic,
  TransferType
} from '@opencloud-eu/web-pkg'
import { useSidebarNavTreeStore } from '../piniaStores'
import { getNavTreeAncestorPaths, getNavTreeNodeKey } from '../../helpers/sidebarNavTree'
import { useNavTreeLoader } from './useNavTreeLoader'
import { useNavTreeExpand } from './useNavTreeExpand'

/**
 * Keeps the sidebar folder trees up to date with what the user does outside of the folder open in
 * the main view, only folders matter for the trees:
 * - own changes, e.g. renaming the open folder via the breadcrumb or deleting a folder out of
 *   search results
 * - moved or copied resources, wherever that happened (tree drop, files view drop, location
 *   picker, clipboard): every transfer reports when it finished
 */
export function useNavTreeSync() {
  const navTreeStore = useSidebarNavTreeStore()
  const { refreshFolder } = useNavTreeLoader()
  const { expandFolder } = useNavTreeExpand()

  function syncChange(event: ResourcesChangedEvent) {
    const { space } = event
    switch (event.kind) {
      case 'renamed':
        if (event.resource.isFolder) {
          navTreeStore.renameFolder(space, event.oldPath, event.resource)
        }
        break
      case 'deleted':
        event.resources
          .filter(({ isFolder }) => isFolder)
          .forEach(({ path }) => navTreeStore.removeFolder(space.id, path))
        break
      case 'locked':
        // its clear-text names must not stay, it gets unlocked by opening it
        navTreeStore.forgetFolder(space.id, event.vaultRoot)
        navTreeStore.setLocked(getNavTreeNodeKey(space.id, event.vaultRoot))
        break
      case 'restored': {
        const folderPaths = event.resources
          .filter(({ isFolder }) => isFolder)
          .map(({ path }) => path)
        // a restored folder might have replaced an existing one
        folderPaths.forEach((path) => navTreeStore.forgetFolder(space.id, path))
        const parentPaths = new Set([
          ...folderPaths.map(dirname),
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
      if (!resource.isFolder) {
        continue
      }
      // the replaced folder stays in the list of the target, which gets reloaded
      if (overwrite) {
        navTreeStore.forgetFolder(targetSpace.id, path)
      }
      if (transferType === TransferType.MOVE) {
        navTreeStore.removeFolder(sourceSpace.id, resource.path)
      }
    }
  }

  function syncTransfer(event: TransferFinishedEvent) {
    // the expand requests of tree drops get taken first, a failing update must not leave them for
    // the next transfer
    const targets = new Map<string, { space: SpaceResource; path: string; expand: boolean }>()
    for (const { targetSpace, targetFolder } of event.transferData) {
      const key = getNavTreeNodeKey(targetSpace.id, targetFolder.path)
      if (!targets.has(key)) {
        const expand = navTreeStore.takeExpandAfterTransfer(key)
        targets.set(key, { space: targetSpace, path: targetFolder.path, expand })
      }
    }

    forgetGoneFolders(event)

    // the targets got new subfolders, loaded ones get reloaded. a collapsed target of a tree drop
    // gets expanded like by a click, with nothing left of the moved folders' old paths to load.
    // the folder open in the main view syncs via the resources store.
    for (const [key, { space, path, expand }] of targets) {
      if (expand && !navTreeStore.isExpanded(key)) {
        expandFolder(space, path)
        continue
      }
      refreshFolder(space, path)
    }
  }

  /** follows the changes and transfers, for the lifetime of the app. returns how to stop that */
  function subscribe() {
    const changesToken = eventBus.subscribe(resourcesChangedEventTopic, syncChange)
    const transfersToken = eventBus.subscribe(transferFinishedEventTopic, syncTransfer)
    return () => {
      eventBus.unsubscribe(resourcesChangedEventTopic, changesToken)
      eventBus.unsubscribe(transferFinishedEventTopic, transfersToken)
    }
  }

  return { syncChange, syncTransfer, subscribe }
}
