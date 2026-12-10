import { Resource, urlJoin } from '@opencloud-eu/web-client'

/** a path with a leading and without a trailing slash, `/` for the root */
export function normalizePath(path: string) {
  return urlJoin(path || '/', { leadingSlash: true })
}

/** whether a path is below another one, at any depth */
export function isPathBelow(path: string, basePath: string) {
  const normalizedPath = normalizePath(path)
  const normalizedBase = normalizePath(basePath)
  if (normalizedPath === normalizedBase) {
    return false
  }
  return normalizedBase === '/' || normalizedPath.startsWith(`${normalizedBase}/`)
}

/** whether a path is another one or below it, at any depth */
export function isPathAtOrBelow(path: string, basePath: string) {
  return normalizePath(path) === normalizePath(basePath) || isPathBelow(path, basePath)
}

/** a path at or below a base path, after the base path got moved to a new one */
export function rebasePath(path: string, oldBasePath: string, newBasePath: string) {
  return `${newBasePath}${path.slice(oldBasePath.length)}`
}

/** whether a resource is somewhere below a folder, both of the same space */
export function isFolderAbove(folder: Resource, resource: Resource | undefined) {
  return (
    !!resource &&
    folder.isFolder &&
    folder.storageId === resource.storageId &&
    isPathBelow(resource.path, folder.path)
  )
}
