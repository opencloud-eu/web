import { SpaceResource } from '@opencloud-eu/web-client'
import { useSidebarNavTreeStore } from '../piniaStores'
import { isPathBelow } from '../../helpers/path'
import {
  getNavTreeAncestorPaths,
  getNavTreeNodeKey,
  getNavTreeNodePath,
  getNavTreeNodeSpaceId
} from '../../helpers/sidebarNavTree'
import { useNavTreeLoader } from './useNavTreeLoader'

/**
 * Expanding folders of the sidebar nav trees. The trees remember their expanded folders while
 * collapsed, shown again these get reloaded, so nothing stale shows up.
 */
export function useNavTreeExpand() {
  const navTreeStore = useSidebarNavTreeStore()
  const { loadFolders, refreshFolder } = useNavTreeLoader()

  function isExpanded(space: SpaceResource, path: string) {
    return navTreeStore.isExpanded(getNavTreeNodeKey(space.id, path))
  }

  /** reloads the loaded, expanded folders below a folder that are visible once it's expanded */
  function refreshExpandedBelow(space: SpaceResource, basePath: string) {
    for (const key of navTreeStore.expandedKeys) {
      const path = getNavTreeNodePath(key)
      if (getNavTreeNodeSpaceId(key) !== space.id || !isPathBelow(path, basePath)) {
        continue
      }
      const isVisible = getNavTreeAncestorPaths(path)
        .filter((ancestorPath) => isPathBelow(ancestorPath, basePath))
        .every((ancestorPath) => isExpanded(space, ancestorPath))
      // a running load is fresh already
      if (isVisible && !navTreeStore.isLoading(key)) {
        refreshFolder(space, path)
      }
    }
  }

  /**
   * expands a folder, or the root of a space, however that got triggered (the chevron, the
   * keyboard, a drag resting on it, a drop into it)
   */
  function expandFolder(space: SpaceResource, path: string) {
    const key = getNavTreeNodeKey(space.id, path)
    navTreeStore.setExpanded(key, true)
    // a running load is fresh already, e.g. the one after a transfer into the folder
    if (!navTreeStore.isLoading(key)) {
      loadFolders(space, path, { notifyOnFailure: true })
    }
    refreshExpandedBelow(space, path)
  }

  return { expandFolder }
}
