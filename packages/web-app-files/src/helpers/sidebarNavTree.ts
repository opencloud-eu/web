import { Resource, urlJoin } from '@opencloud-eu/web-client'

/** sorts by name like a file manager does, e.g. "Folder 2" before "Folder 10" */
export function sortNavTreeResources<T extends Resource>(resources: T[]): T[] {
  const collator = new Intl.Collator(navigator.language, { sensitivity: 'base', numeric: true })
  return [...resources].sort((a, b) => collator.compare(a.name, b.name))
}

export function normalizeNavTreePath(path: string) {
  return urlJoin(path || '/', { leadingSlash: true })
}

/** identifies a folder in the sidebar nav tree */
export function getNavTreeNodeKey(spaceId: string, path: string) {
  return `${spaceId}:${normalizeNavTreePath(path)}`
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

/** whether a folder is below another one, at any depth */
export function isNavTreePathBelow(path: string, basePath: string) {
  const normalizedPath = normalizeNavTreePath(path)
  const normalizedBase = normalizeNavTreePath(basePath)
  if (normalizedPath === normalizedBase) {
    return false
  }
  return normalizedBase === '/' || normalizedPath.startsWith(`${normalizedBase}/`)
}

/** whether a folder is the given one or below it, at any depth, see getNavTreeNodeKey */
export function isNavTreeKeyAtOrBelow(key: string, folderKey: string) {
  // the key of a folder starts with the key of every folder above it
  return key === folderKey || key.startsWith(folderKey.endsWith('/') ? folderKey : `${folderKey}/`)
}

/** the paths of all folders above the given one, starting at the space root */
export function getNavTreeAncestorPaths(path: string) {
  const segments = normalizeNavTreePath(path).split('/').filter(Boolean)
  return segments.map((_, index) => normalizeNavTreePath(segments.slice(0, index).join('/')))
}

const INDENT_BASE_PX = 8
const INDENT_STEP_PX = 20
const DEEP_INDENT_STEP_PX = 8
const DEEP_INDENT_FROM_LEVEL = 4
// the content a row keeps visible: chevron (24px), gap (2px), icon (20px) and end padding (8px)
const ROW_CONTENT_RESERVE_PX = 54

/** the indentation of a tree level: 20px per level up to level 4, 8px per level beyond it */
export function getNavTreeIndentPx(level: number) {
  const shallowLevels = Math.min(level, DEEP_INDENT_FROM_LEVEL)
  const deepLevels = Math.max(level - DEEP_INDENT_FROM_LEVEL, 0)
  return shallowLevels * INDENT_STEP_PX + deepLevels * DEEP_INDENT_STEP_PX
}

/**
 * The inline start padding of a row of a tree level. Every level is deeper than its parent, only at
 * extreme depth it stops growing, so the chevron and the icon of a row never get cut off.
 */
export function getNavTreeIndent(level: number) {
  const indentPx = INDENT_BASE_PX + getNavTreeIndentPx(level)
  return `min(${indentPx}px, calc(100% - ${ROW_CONTENT_RESERVE_PX}px))`
}
