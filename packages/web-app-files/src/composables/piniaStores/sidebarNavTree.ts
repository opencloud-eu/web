import { defineStore } from 'pinia'
import { computed, ref, Ref, unref, watch } from 'vue'
import {
  dirname,
  isPersonalSpaceResource,
  isProjectSpaceResource,
  Resource,
  SpaceResource
} from '@opencloud-eu/web-client'
import {
  locationSpacesGeneric,
  renameResource,
  useResourcesStore,
  useRouteName,
  useSpacesStore
} from '@opencloud-eu/web-pkg'
import {
  getNavTreeNodeKey,
  getNavTreeNodeSpaceId,
  isNavTreeKeyAtOrBelow,
  sortNavTreeResources
} from '../../helpers/sidebarNavTree'

export interface SidebarNavTreeNode {
  /** the loaded subfolders, undefined until they got loaded */
  folders?: Resource[]
  isLoading: boolean
  /** identifies the latest load, older ones get dropped when they finish */
  loadId?: number
  /** the folders changed while loading, the result of the load is outdated */
  isOutdated?: boolean
  /** a locked vault, its subfolders stay unknown until it gets unlocked by opening it */
  isLocked?: boolean
}

/**
 * State of the folder trees in the sidebar nav: the loaded subfolders and the expanded nodes,
 * identified by the space id and the folder path.
 *
 * The subfolders of the folder open in the main view come from the resources store, so they stay
 * up to date when folders get created, renamed or deleted there. Its node gets filled from there
 * instead of being loaded, and keeps the latest state after navigating away.
 *
 * The state lives as long as the page: collapsing and expanding a tree keeps the expanded folders,
 * renaming a folder as well. It only holds folders that got loaded, moved folders and spaces that
 * are gone get forgotten.
 */
export const useSidebarNavTreeStore = defineStore('sidebarNavTree', () => {
  const resourcesStore = useResourcesStore()
  const spacesStore = useSpacesStore()
  const routeName = useRouteName()

  const nodes = ref<Record<string, SidebarNavTreeNode>>({}) as Ref<
    Record<string, SidebarNavTreeNode>
  >
  const expandedKeys = ref(new Set<string>())
  let lastLoadId = 0
  // targets of tree drops, they get expanded once the transfer sync forgot the moved folders
  const expandAfterTransferKeys = new Set<string>()

  const currentFolderKey = computed(() => {
    if (unref(routeName) !== locationSpacesGeneric.name) {
      return null
    }
    const currentFolder = resourcesStore.currentFolder
    if (!currentFolder?.storageId) {
      return null
    }
    // folders in a received share carry the storage id and path of the owner's space, so they
    // could collide with nodes of that space. the share's id marks them.
    if (currentFolder.remoteItemId) {
      return null
    }
    return getNavTreeNodeKey(currentFolder.storageId, currentFolder.path)
  })

  const currentFolderFolders = computed(() => {
    return resourcesStore.resources.filter(({ isFolder }) => isFolder)
  })

  // a loaded node of the folder open in the main view follows its changes, so it keeps the latest
  // state after navigating away. loading another folder clears the current folder and the
  // resources first, so they never get written into the node of the previous folder.
  watch(
    [
      currentFolderKey,
      () => resourcesStore.resourcesLoading,
      // a copy, so adding, removing and replacing resources triggers as well
      () => [...resourcesStore.resources]
    ],
    ([key]) => {
      if (!key || !getNode(key)) {
        return
      }
      syncFromResources(key)
    }
  )

  /**
   * fills the node from the resources store if it's the folder open in the main view and its
   * resources are loaded. returns whether it did, the node doesn't need to be loaded then.
   */
  function syncFromResources(key: string) {
    if (key !== unref(currentFolderKey) || resourcesStore.resourcesLoading) {
      return false
    }
    setFolders(key, unref(currentFolderFolders))
    return true
  }

  function getNode(key: string): SidebarNavTreeNode | undefined {
    return unref(nodes)[key]
  }

  /** the visible subfolders sorted by name, undefined while they are unknown */
  function getFolders(key: string): Resource[] | undefined {
    const folders =
      key === unref(currentFolderKey) ? unref(currentFolderFolders) : getNode(key)?.folders
    if (!folders) {
      return undefined
    }
    if (resourcesStore.areHiddenFilesShown) {
      return sortNavTreeResources(folders)
    }
    return sortNavTreeResources(folders.filter(({ name }) => !name.startsWith('.')))
  }

  function isLoading(key: string) {
    return !!getNode(key)?.isLoading
  }

  /** whether the subfolders are known, either loaded or from the resources store */
  function areFoldersKnown(key: string) {
    return key === unref(currentFolderKey) || !!getNode(key)?.folders
  }

  /** starts a load of the node, returns its id, which tells whether it's still the latest */
  function setLoading(key: string) {
    lastLoadId += 1
    nodes.value[key] = { folders: getNode(key)?.folders, isLoading: true, loadId: lastLoadId }
    return lastLoadId
  }

  /** whether a load is still the latest of the node, it isn't once the node got forgotten */
  function isLatestLoad(key: string, loadId: number) {
    return isLoading(key) && getNode(key).loadId === loadId
  }

  function setFolders(key: string, folders: Resource[]) {
    nodes.value[key] = { folders, isLoading: false }
  }

  /** collapses the node as well, so the next expand retries it */
  function setFailed(key: string) {
    nodes.value[key] = { folders: getNode(key)?.folders, isLoading: false }
    setExpanded(key, false)
  }

  /** the folders changed while loading, the running load loads again once it finished */
  function setOutdated(key: string) {
    if (isLoading(key)) {
      nodes.value[key] = { ...getNode(key), isOutdated: true }
    }
  }

  /** a locked vault has no subfolders to show, it's an end node */
  function setLocked(key: string) {
    nodes.value[key] = { folders: [], isLoading: false, isLocked: true }
  }

  function isExpanded(key: string) {
    return unref(expandedKeys).has(key)
  }

  function setExpanded(key: string, expanded: boolean) {
    if (!expanded) {
      expandedKeys.value.delete(key)
      return
    }
    expandedKeys.value.add(key)
  }

  function requestExpandAfterTransfer(key: string) {
    expandAfterTransferKeys.add(key)
  }

  /** whether the node should get expanded after the transfer into it, only answers yes once */
  function takeExpandAfterTransfer(key: string) {
    return expandAfterTransferKeys.delete(key)
  }

  // in place, so only what shows the removed nodes renders again
  function removeNodes(isRemoved: (key: string) => boolean) {
    for (const key of Object.keys(unref(nodes)).filter(isRemoved)) {
      delete nodes.value[key]
    }
    for (const key of [...unref(expandedKeys)].filter(isRemoved)) {
      expandedKeys.value.delete(key)
    }
  }

  // spaces can get disabled or removed, their folders are gone from the trees then
  const treeSpaceIds = computed(() => {
    return new Set(
      spacesStore.spaces
        .filter((space) => isPersonalSpaceResource(space) || isProjectSpaceResource(space))
        .filter(({ disabled }) => !disabled)
        .map(({ id }) => id)
    )
  })
  watch(treeSpaceIds, (spaceIds) => {
    if (!spacesStore.spacesInitialized) {
      return
    }
    removeNodes((key) => !spaceIds.has(getNavTreeNodeSpaceId(key)))
  })

  /**
   * forgets a folder and everything below it, e.g. after it got moved. it also leaves the list of
   * its parent, which might not be the folder open in the main view (e.g. moved out of search).
   */
  function removeFolder(spaceId: string, path: string) {
    forgetFolder(spaceId, path)
    replaceInParent(spaceId, path, null)
  }

  /**
   * forgets what's known about a folder and below it, e.g. after it got replaced. it stays in the
   * list of its parent.
   */
  function forgetFolder(spaceId: string, path: string) {
    const folderKey = getNavTreeNodeKey(spaceId, path)
    removeNodes((key) => isNavTreeKeyAtOrBelow(key, folderKey))
  }

  /**
   * a folder got renamed: it gets the new name in the list of its parent, what's known about it and
   * below it moves to the new path. it stays expanded as it was, without loading anything.
   */
  function renameFolder(space: SpaceResource, oldPath: string, renamed: Resource) {
    const oldKey = getNavTreeNodeKey(space.id, oldPath)
    const newKey = getNavTreeNodeKey(space.id, renamed.path)

    function isMoved(key: string) {
      return isNavTreeKeyAtOrBelow(key, oldKey)
    }
    function moveKey(key: string) {
      return `${newKey}${key.slice(oldKey.length)}`
    }
    function moveFolder(folder: Resource) {
      const newPath = `${renamed.path}${folder.path.slice(oldPath.length)}`
      return renameResource(space, { ...folder } as Resource, newPath)
    }

    replaceInParent(space.id, oldPath, renamed)
    // nothing exists at the new path yet, what's known there is stale
    forgetFolder(space.id, renamed.path)

    const movedNodes = Object.entries(unref(nodes)).filter(([key]) => isMoved(key))
    const movedExpandedKeys = [...unref(expandedKeys)].filter(isMoved)
    removeNodes(isMoved)
    // a first load in flight belongs to the old path and gets dropped. such a node gets forgotten
    // and collapsed, like after a failed load, so the next expand loads it.
    for (const [key, { folders, isLocked }] of movedNodes) {
      if (folders) {
        nodes.value[moveKey(key)] = { folders: folders.map(moveFolder), isLoading: false, isLocked }
      }
    }
    for (const key of movedExpandedKeys.map(moveKey)) {
      if (getNode(key)) {
        expandedKeys.value.add(key)
      }
    }
  }

  function replaceInParent(spaceId: string, path: string, replacement: Resource | null) {
    const folderKey = getNavTreeNodeKey(spaceId, path)
    const parentKey = getNavTreeNodeKey(spaceId, dirname(path))
    // a load of the parent from before the change, also its first one, lists the folder as it was
    setOutdated(parentKey)
    const parent = getNode(parentKey)
    if (!parent?.folders) {
      return
    }
    // the list of the folder open in the main view renames in place, the parent then lists the
    // folder under its new path already
    const folders = parent.folders.filter((folder) => {
      const isReplaced = !!replacement && folder.id === replacement.id
      return !isReplaced && getNavTreeNodeKey(spaceId, folder.path) !== folderKey
    })
    nodes.value[parentKey] = {
      ...parent,
      folders: replacement ? [...folders, replacement] : folders
    }
  }

  return {
    nodes,
    expandedKeys,
    getNode,
    getFolders,
    syncFromResources,
    isLoading,
    areFoldersKnown,
    setLoading,
    isLatestLoad,
    setFolders,
    setFailed,
    setOutdated,
    setLocked,
    isExpanded,
    setExpanded,
    requestExpandAfterTransfer,
    takeExpandAfterTransfer,
    removeFolder,
    forgetFolder,
    renameFolder
  }
})
