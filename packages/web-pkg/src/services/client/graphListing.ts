import {
  buildResourceFromDriveItem,
  graphRefOfSpace,
  isShareSpaceResource,
  SpaceResource,
  urlJoin
} from '@opencloud-eu/web-client'
import { Graph } from '@opencloud-eu/web-client/graph'
import {
  DriveItem,
  GetDriveItemV1ExpandEnum,
  GetDriveItemV1SelectEnum
} from '@opencloud-eu/web-client/graph/generated'
const graphListingSelect = new Set<GetDriveItemV1SelectEnum>([
  '@libre.graph.permissions.actions.allowedValues',
  '@libre.graph.shareTypes'
])
// thumbnails answer whether an item has a preview, for the folder and its
// children alike, which saves the client from guessing by mime type
const graphListingExpand = new Set<GetDriveItemV1ExpandEnum>(['children', 'thumbnails'])
const graphThumbnailsExpand = new Set<GetDriveItemV1ExpandEnum>(['thumbnails'])

// A share space is rooted at the shared item, but graph answers with paths in
// the owner's drive: the stat of a received share reports the share root as
// "/<name>" rather than "/". Inside a share the requested path is therefore
// authoritative, everywhere else the item is (the route correction in the
// loader exists to fix a stale url).
const currentPathOf = (driveItem: DriveItem, space: SpaceResource, path: string) => {
  if (isShareSpaceResource(space)) {
    return path || '/'
  }
  return pathOfDriveItem(driveItem)
}

// The path of an item within its drive. A drive root is told by its root facet
// and nothing else: it carries the name of the drive and a parent reference
// just like any other item, so joining the two would yield "/<drive name>".
export const pathOfDriveItem = (driveItem: DriveItem) => {
  if (driveItem.root) {
    return '/'
  }
  const parentPath = driveItem.parentReference?.path
  return urlJoin(!parentPath || parentPath === '.' ? '/' : parentPath, driveItem.name, {
    leadingSlash: true
  })
}

// listFilesViaGraph lists a folder through graph, folder and children in one
// request via $expand=children, the same shape PROPFIND with Depth: 1 returns.
// Vault translation happens in the decorator above, this is the plain listing.
export const listFilesViaGraph = async ({
  graphClient,
  space,
  path,
  fileId,
  signal,
  withChildren = true
}: {
  graphClient: Graph
  space: SpaceResource
  path?: string
  fileId?: string
  signal?: AbortSignal
  withChildren?: boolean
}) => {
  const driveItem = await graphClient.driveItems.statDriveItem(
    space.id.toString(),
    graphRefOfSpace(space, { path, fileId }),
    {
      select: graphListingSelect,
      expand: withChildren ? graphListingExpand : graphThumbnailsExpand
    },
    { signal }
  )

  const currentPath = currentPathOf(driveItem, space, path)
  const currentFolder = buildResourceFromDriveItem(driveItem, space, { path: currentPath })

  return {
    driveItem,
    resource: currentFolder,
    children: (driveItem.children || []).map((item) =>
      buildResourceFromDriveItem(item, space, { parentPath: currentFolder.path })
    )
  }
}
