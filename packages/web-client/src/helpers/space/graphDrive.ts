import { SpaceResource } from './types'
import type { DriveItemRef } from '../../graph/driveItems'

/**
 * How graph addresses an item of the space: by id where there is one, by path
 * otherwise. A root has no path to look up, it is addressed by its id.
 */
export const graphRefOfSpace = (
  space: SpaceResource,
  { path, fileId }: { path?: string; fileId?: string }
): DriveItemRef => {
  if (fileId) {
    return { itemId: fileId }
  }
  if (!path || path === '/') {
    return { itemId: space.root?.id }
  }
  return { path }
}
