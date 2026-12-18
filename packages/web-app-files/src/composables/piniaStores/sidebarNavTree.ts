import { defineStore } from 'pinia'
import { computed, ref, Ref, unref } from 'vue'
import PQueue from 'p-queue'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  isHiddenResource,
  locationSpacesGeneric,
  useConfigStore,
  useExtensionRegistry,
  useResourcesStore,
  useRouteName,
  useRouteParam,
  useSpacesStore
} from '@opencloud-eu/web-pkg'
import { normalizePath } from '../../helpers/path'
import { isNavTreeVaultPath, sortNavTreeResources } from '../../helpers/sidebarNavTree'

interface SidebarNavTreeNode {
  /** the loaded subfolders, undefined until they got loaded */
  folders?: Resource[]
  /** identifies the latest load while loading, older ones get dropped when they finish */
  loadId?: number
}

/**
 * State of the folder trees in the sidebar nav: the loaded subfolders and the expanded nodes,
 * identified by the space id and the folder path.
 *
 * The state lives as long as the page: collapsing and expanding a tree keeps the expanded folders.
 * It doesn't follow changes itself, the folders a change concerns get loaded again instead (see
 * useNavTreeSync). All loads of the trees share one queue, so many expanded folders that get shown
 * at once don't send all their requests at once.
 */
export const useSidebarNavTreeStore = defineStore('sidebarNavTree', () => {
  const resourcesStore = useResourcesStore()
  const spacesStore = useSpacesStore()
  const configStore = useConfigStore()
  const routeName = useRouteName()
  const driveAliasAndItem = useRouteParam('driveAliasAndItem')
  const extensionRegistry = useExtensionRegistry()

  const nodes = ref<Record<string, SidebarNavTreeNode>>({}) as Ref<
    Record<string, SidebarNavTreeNode>
  >
  const expandedKeys = ref(new Set<string>())
  let lastLoadId = 0
  // the folders to load again once the current task is done. one change often gets reported more
  // than once in the same task, e.g. by its event and by the folder open in the main view, it loads
  // a folder once.
  const pendingRefreshes = new Map<string, () => void>()

  const loadQueue = new PQueue({
    concurrency: configStore.options.concurrentRequests.folderTree
  })

  /**
   * runs a load in the queue of all tree loads. an aborted one leaves the queue before it runs, the
   * returned promise rejects then.
   */
  function enqueueLoad<T>(load: (signal?: AbortSignal) => Promise<T>, signal?: AbortSignal) {
    return loadQueue.add((options) => load(options.signal), { signal })
  }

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
    if (isNavTreeVaultPath(extensionRegistry, space, path)) {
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

  function getNode(key: string): SidebarNavTreeNode | undefined {
    return unref(nodes)[key]
  }

  function getVisibleFolders(key: string): Resource[] | undefined {
    const folders = getNode(key)?.folders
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

  /** whether the subfolders got loaded */
  function areFoldersKnown(key: string) {
    return !!getNode(key)?.folders
  }

  /**
   * starts a load of the node, returns its id, which tells whether it's still the latest. it makes a
   * pending refresh of the node unnecessary, the load starts after the change.
   */
  function setLoading(key: string) {
    pendingRefreshes.delete(key)
    lastLoadId += 1
    nodes.value[key] = { folders: getNode(key)?.folders, loadId: lastLoadId }
    return lastLoadId
  }

  /** whether a load is still the latest of the node */
  function isLatestLoad(key: string, loadId: number) {
    return getNode(key)?.loadId === loadId
  }

  function setFolders(key: string, folders: Resource[]) {
    nodes.value[key] = { folders }
  }

  /** the loaded subfolders as they are, also hidden ones, undefined until they got loaded */
  function getLoadedFolders(key: string) {
    return getNode(key)?.folders
  }

  /** forgets the loaded subfolders and expanded state of a folder and of all folders below it */
  function forgetFolder(key: string) {
    const isAtOrBelow = (k: string) => k === key || k.startsWith(`${key}/`)
    for (const k of Object.keys(unref(nodes)).filter(isAtOrBelow)) {
      delete nodes.value[k]
    }
    for (const k of [...unref(expandedKeys)].filter(isAtOrBelow)) {
      expandedKeys.value.delete(k)
    }
  }

  /** ends the load of the node, e.g. an aborted one, it keeps the folders it knows */
  function stopLoading(key: string) {
    nodes.value[key] = { folders: getNode(key)?.folders }
  }

  /** runs the refresh of a folder once the current task is done, once per folder */
  function scheduleRefresh(key: string, refresh: () => void) {
    if (!pendingRefreshes.size) {
      setTimeout(runPendingRefreshes)
    }
    pendingRefreshes.set(key, refresh)
  }

  function runPendingRefreshes() {
    const refreshes = [...pendingRefreshes.values()]
    pendingRefreshes.clear()
    refreshes.forEach((refresh) => refresh())
  }

  /** collapses the node as well, so the next expand retries it */
  function setFailed(key: string) {
    stopLoading(key)
    setExpanded(key, false)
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

  return {
    nodes,
    expandedKeys,
    currentLocation,
    isCurrentLocation,
    getFolders,
    hasFolders,
    isLoading,
    areFoldersKnown,
    enqueueLoad,
    setLoading,
    isLatestLoad,
    setFolders,
    getLoadedFolders,
    forgetFolder,
    stopLoading,
    setFailed,
    isExpanded,
    setExpanded,
    scheduleRefresh
  }
})
