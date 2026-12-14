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
  isHiddenResource,
  locationSpacesGeneric,
  renameResource,
  useExtensionRegistry,
  useResourcesStore,
  useRouteName,
  useRouteParam,
  useSpacesStore
} from '@opencloud-eu/web-pkg'
import { normalizePath, rebasePath } from '../../helpers/path'
import {
  getNavTreeNodeKey,
  getNavTreeNodeSpaceId,
  isNavTreeKeyAtOrBelow,
  isNavTreeVaultPath,
  sortNavTreeResources
} from '../../helpers/sidebarNavTree'

interface SidebarNavTreeNode {
  /** the loaded subfolders, undefined until they got loaded */
  folders?: Resource[]
  /** identifies the latest load while loading, older ones get dropped when they finish */
  loadId?: number
  /** the folders changed while loading, the result of the load is outdated */
  isOutdated?: boolean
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
  const driveAliasAndItem = useRouteParam('driveAliasAndItem')
  const extensionRegistry = useExtensionRegistry()

  const nodes = ref<Record<string, SidebarNavTreeNode>>({}) as Ref<
    Record<string, SidebarNavTreeNode>
  >
  const expandedKeys = ref(new Set<string>())
  let lastLoadId = 0

  // whether the folder open in the main view or one of the folders in it is a vault or in one
  function isVaultPath(path: string) {
    return isNavTreeVaultPath(extensionRegistry, spacesStore.currentSpace, path)
  }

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
    // vaults stay out of the trees
    if (isVaultPath(currentFolder.path)) {
      return null
    }
    return getNavTreeNodeKey(currentFolder.storageId, currentFolder.path)
  })

  /**
   * The location open in the main view, as far as the trees are concerned: a folder in a space,
   * outside of vaults. It's taken from the route, so it's known before the folder loaded.
   */
  const currentLocation = computed<{ spaceId: string; path: string } | null>(() => {
    if (unref(routeName) !== locationSpacesGeneric.name) {
      return null
    }

    const space = spacesStore.currentSpace
    const param = unref(driveAliasAndItem)
    if (!space || !param) {
      return null
    }
    if (param !== space.driveAlias && !param.startsWith(`${space.driveAlias}/`)) {
      return null
    }

    const path = normalizePath(param.slice(space.driveAlias.length))
    if (isVaultPath(path)) {
      return null
    }
    return { spaceId: space.id, path }
  })

  function isCurrentLocation(space: SpaceResource, path: string) {
    const location = unref(currentLocation)
    if (!location || location.spaceId !== space.id) {
      return false
    }
    return location.path === normalizePath(path)
  }

  const currentFolderFolders = computed(() => {
    return resourcesStore.resources.filter(({ isFolder, path }) => isFolder && !isVaultPath(path))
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

  function getVisibleFolders(key: string): Resource[] | undefined {
    const folders =
      key === unref(currentFolderKey) ? unref(currentFolderFolders) : getNode(key)?.folders
    if (!folders || resourcesStore.areHiddenFilesShown) {
      return folders
    }
    return folders.filter((folder) => !isHiddenResource(folder))
  }

  /** the visible subfolders sorted by name, undefined while they are unknown */
  function getFolders(key: string): Resource[] | undefined {
    const folders = getVisibleFolders(key)
    return folders && sortNavTreeResources(folders)
  }

  /** whether there are visible subfolders, without sorting them */
  function hasFolders(key: string) {
    return !!getVisibleFolders(key)?.length
  }

  function isLoading(key: string) {
    return getNode(key)?.loadId !== undefined
  }

  // folders that got loaded ahead of being shown, e.g. the ones above the current location. a tree
  // asks for the folders of a node when it shows it expanded, these are up to date then. that only
  // holds until the folder or one above it collapses, also after a failed load: what it shows next
  // time might be old.
  const keysLoadedAhead = new Set<string>()

  function forgetLoadedAheadBelow(key: string) {
    const below = key.endsWith('/') ? key : `${key}/`
    for (const loadedKey of [...keysLoadedAhead]) {
      if (loadedKey === key || loadedKey.startsWith(below)) {
        keysLoadedAhead.delete(loadedKey)
      }
    }
  }

  function setLoadedAhead(keys: string[]) {
    keysLoadedAhead.clear()
    keys.forEach((key) => keysLoadedAhead.add(key))
  }

  /** whether the folders of a node got loaded ahead of showing it, which holds for showing it once */
  function takeLoadedAhead(key: string) {
    return keysLoadedAhead.delete(key)
  }

  /** whether the subfolders are known, either loaded or from the resources store */
  function areFoldersKnown(key: string) {
    return key === unref(currentFolderKey) || !!getNode(key)?.folders
  }

  /** starts a load of the node, returns its id, which tells whether it's still the latest */
  function setLoading(key: string) {
    lastLoadId += 1
    nodes.value[key] = { folders: getNode(key)?.folders, loadId: lastLoadId }
    return lastLoadId
  }

  /** whether a load is still the latest of the node, it isn't once the node got forgotten */
  function isLatestLoad(key: string, loadId: number) {
    return getNode(key)?.loadId === loadId
  }

  function setFolders(key: string, folders: Resource[]) {
    nodes.value[key] = { folders }
  }

  /** collapses the node as well, so the next expand retries it */
  function setFailed(key: string) {
    nodes.value[key] = { folders: getNode(key)?.folders }
    setExpanded(key, false)
  }

  /** the folders changed while loading, the running load loads again once it finished */
  function setOutdated(key: string) {
    if (isLoading(key)) {
      nodes.value[key] = { ...getNode(key), isOutdated: true }
    }
  }

  function isExpanded(key: string) {
    return unref(expandedKeys).has(key)
  }

  function setExpanded(key: string, expanded: boolean) {
    if (!expanded) {
      expandedKeys.value.delete(key)
      forgetLoadedAheadBelow(key)
      return
    }
    expandedKeys.value.add(key)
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
      return rebasePath(key, oldKey, newKey)
    }
    function moveFolder(folder: Resource) {
      const newPath = rebasePath(folder.path, oldPath, renamed.path)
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
    for (const [key, { folders }] of movedNodes) {
      if (folders) {
        nodes.value[moveKey(key)] = { folders: folders.map(moveFolder) }
      }
    }
    for (const key of movedExpandedKeys.map(moveKey)) {
      if (getNode(key)) {
        expandedKeys.value.add(key)
        // the trees show it as another node, what's known below it moved along and is up to date
        keysLoadedAhead.add(key)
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
    currentLocation,
    isCurrentLocation,
    getNode,
    getFolders,
    hasFolders,
    syncFromResources,
    isLoading,
    setLoadedAhead,
    takeLoadedAhead,
    areFoldersKnown,
    setLoading,
    isLatestLoad,
    setFolders,
    setFailed,
    setOutdated,
    isExpanded,
    setExpanded,
    removeFolder,
    forgetFolder,
    renameFolder
  }
})
