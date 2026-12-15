import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { SortDir } from '@opencloud-eu/design-system/helpers'
import {
  ExtensionRegistry,
  getParentPaths,
  getVaultClaim,
  nameSort,
  sortHelper
} from '@opencloud-eu/web-pkg'
import { isPathAtOrBelow, normalizePath } from './path'

/**
 * A node of a sidebar nav tree: a folder and the space it is shown in, or the root of a space with
 * the space as resource
 */
export interface NavTreeNode {
  space: SpaceResource
  resource: Resource
}

/** sorts by name like the file list does, e.g. "Folder 2" before "Folder 10" */
export function sortNavTreeResources<T extends Resource>(resources: T[]): T[] {
  return sortHelper(resources, [nameSort], nameSort.name, SortDir.Asc, false)
}

/**
 * Whether a folder is in a vault, or one itself. The trees leave vaults out: their names can be
 * encrypted, and cleartext names of an unlocked vault must not stay around once it gets locked.
 */
export function isNavTreeVaultPath(
  extensionRegistry: ExtensionRegistry,
  space: SpaceResource,
  path: string
) {
  return !!getVaultClaim(extensionRegistry, space, path)
}

/** identifies a folder in the sidebar nav tree */
export function getNavTreeNodeKey(spaceId: string, path: string) {
  return `${spaceId}:${normalizePath(path)}`
}

// the path starts with a slash, space ids don't contain one
function getNavTreeNodeKeySeparatorIndex(key: string) {
  return key.indexOf(':/')
}

/** the space of a folder in the sidebar nav tree, see getNavTreeNodeKey */
export function getNavTreeNodeSpaceId(key: string) {
  return key.slice(0, getNavTreeNodeKeySeparatorIndex(key))
}

/** the path of a folder in the sidebar nav tree, see getNavTreeNodeKey */
export function getNavTreeNodePath(key: string) {
  return key.slice(getNavTreeNodeKeySeparatorIndex(key) + 1)
}

/** whether a folder is the given one or below it, at any depth, see getNavTreeNodeKey */
export function isNavTreeKeyAtOrBelow(key: string, folderKey: string) {
  return (
    getNavTreeNodeSpaceId(key) === getNavTreeNodeSpaceId(folderKey) &&
    isPathAtOrBelow(getNavTreeNodePath(key), getNavTreeNodePath(folderKey))
  )
}

/** the paths of all folders above the given one, starting at the space root */
export function getNavTreeAncestorPaths(path: string) {
  if (normalizePath(path) === '/') {
    return []
  }
  // they leave out the root and start at the closest folder
  return ['/', ...getParentPaths(path).reverse()]
}
