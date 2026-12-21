// space ids are "<storage provider id>$<space id>", except the ones of public links
function getStorageProviderId(spaceId: string) {
  const index = spaceId?.indexOf('$') ?? -1
  return index > 0 ? spaceId.slice(0, index) : undefined
}

/**
 * Whether resources can be moved from one space into another, which only the storage provider
 * of both spaces can do. Public links and federated shares can't be moved into or out of.
 */
export function canMoveBetweenSpaces(sourceSpaceId: string, targetSpaceId: string) {
  if (sourceSpaceId === targetSpaceId) {
    return true
  }
  const storageProviderId = getStorageProviderId(sourceSpaceId)
  return !!storageProviderId && storageProviderId === getStorageProviderId(targetSpaceId)
}
