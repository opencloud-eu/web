import {
  IncomingShareResource,
  isIncomingShareResource,
  Resource,
  ShareTypes,
  SpaceResource
} from '@opencloud-eu/web-client'
import { useGetMatchingSpace, useSpacesStore } from '@opencloud-eu/web-pkg'

/**
 * Space to copy or move a resource from. Shared with me entries have the path "/" of
 * their share space, so they must never resolve to the owner's space the recipient may
 * also be a member of: that path would be the root of the whole space.
 */
export const useGetTransferSourceSpace = () => {
  const spacesStore = useSpacesStore()
  const { getMatchingSpace } = useGetMatchingSpace()

  function getShareSpace(resource: IncomingShareResource) {
    return (
      spacesStore.getSpace(resource.remoteItemId) ||
      spacesStore.createShareSpace({
        driveAliasPrefix: resource.shareTypes.includes(ShareTypes.remote.value)
          ? 'ocm-share'
          : 'share',
        id: resource.remoteItemId,
        shareName: resource.name,
        graphPermissions: resource.sharePermissions
      })
    )
  }

  function getTransferSourceSpace(resource: Resource): SpaceResource {
    if (isIncomingShareResource(resource)) {
      return getShareSpace(resource)
    }
    return getMatchingSpace(resource)
  }

  return { getTransferSourceSpace }
}
