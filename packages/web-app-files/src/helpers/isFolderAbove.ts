import { Resource } from '@opencloud-eu/web-client'

/** whether a resource is somewhere below a folder, both of the same space */
export function isFolderAbove(folder: Resource, resource: Resource | undefined) {
  return (
    !!resource &&
    folder.isFolder &&
    folder.storageId === resource.storageId &&
    resource.path.startsWith(`${folder.path}/`)
  )
}
