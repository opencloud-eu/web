import { urlJoin } from '../../utils'
import { DavPermission } from '../../webdav/constants'
import { ShareTypes } from '../share'
import { buildWebDavSpacesPath } from '../space/functions'
import {
  extractDomSelector,
  extractExtensionFromFile,
  extractNodeId,
  extractStorageId
} from './functions'
import type { DriveItem, SearchHit } from '../../graph/generated'
import type { SpaceResource } from '../space'
import type { Resource, SearchResource } from './types'

// graphActionToDavPermission maps the actions a driveItem reports to the DAV
// permission letters the resource helpers built their can* checks on, so
// consumers can move to graph without touching every can* check.
const graphActionToDavPermission: Record<string, string> = {
  'libre.graph/driveItem/permissions/create': DavPermission.Shareable,
  'libre.graph/driveItem/standard/delete': DavPermission.Deletable,
  'libre.graph/driveItem/path/update': DavPermission.Renameable + DavPermission.Moveable,
  'libre.graph/driveItem/children/create': DavPermission.FolderCreateable,
  'libre.graph/driveItem/upload/create': DavPermission.FileUpdateable,
  'libre.graph/driveItem/permissions/deny': DavPermission.Deny
}

export function davPermissionsFromActions(actions: string[] = []): string {
  const letters = actions.reduce((acc, action) => {
    const mapped = graphActionToDavPermission[action]
    if (!mapped) {
      return acc
    }
    for (const letter of mapped) {
      if (!acc.includes(letter)) {
        acc.push(letter)
      }
    }
    return acc
  }, [] as string[])

  // no read on the content means the item can be viewed but not downloaded
  if (!actions.includes('libre.graph/driveItem/content/read')) {
    letters.push(DavPermission.SecureView)
  }

  return letters.join('')
}

// the parts of a space a driveItem needs to become a resource. A full
// SpaceResource satisfies it, callers without one (e.g. search hits spanning
// many drives) pass just these.
export type DriveItemSpaceContext = Pick<SpaceResource, 'webDavPath'> &
  Partial<Pick<SpaceResource, 'owner'>>

export type BuildResourceFromDriveItemOptions = {
  // the path of the item's parent within its drive
  parentPath?: string
  // the drive root reports its own name, so callers that know the path pin it
  path?: string
  // whether the item is the root of a received share (its mountpoint)
  isShareRoot?: boolean
}

// buildResourceFromDriveItem turns a graph driveItem into the Resource shape the
// UI works with. The counterpart of buildResource, which reads a PROPFIND entry.
export function buildResourceFromDriveItem(
  driveItem: DriveItem,
  space: DriveItemSpaceContext,
  {
    parentPath = '',
    path: pathOverride,
    isShareRoot = false
  }: BuildResourceFromDriveItemOptions = {}
): Resource {
  // a drive root carries neither facet, it reports itself as a root instead
  const isFolder = !!driveItem.folder || !!driveItem.root
  const id = driveItem.id
  const name = driveItem.name || ''
  const path = pathOverride ?? urlJoin(parentPath, name, { leadingSlash: true })
  const lock = driveItem.lockInfo

  // graph has no counterpart of the "shared" and "mounted" letters, they follow
  // from the item living in a received share and being its root
  let permissions = davPermissionsFromActions(
    driveItem['@libre.graph.permissions.actions.allowedValues']
  )
  if (isShareRoot) {
    permissions = DavPermission.Mounted + permissions
  }
  if (driveItem.remoteItem) {
    permissions = DavPermission.Shared + permissions
  }

  // graph reports share types by key, the resource carries the numeric values
  const shareTypes = ShareTypes.getValues(
    ShareTypes.getByKeys(driveItem['@libre.graph.shareTypes'] || []).filter(Boolean)
  )

  const r = {
    id,
    fileId: id,
    storageId: extractStorageId(id),
    parentFolderId: driveItem.parentReference?.id,
    mimeType: driveItem.file?.mimeType,
    name,
    extension: isFolder ? '' : extractExtensionFromFile({ name } as Resource),
    path,
    webDavPath: urlJoin(space.webDavPath, path),
    type: isFolder ? 'folder' : 'file',
    isFolder,
    locked: !!lock,
    lockOwner: lock?.owners?.[0]?.displayName,
    lockTime: lock?.createdDateTime,
    processing: !!driveItem.pendingOperations?.pendingContentUpdate,
    mdate: driveItem.lastModifiedDateTime,
    size: (driveItem.size ?? 0).toString(),
    permissions,
    // set later by the vault helpers, same as for buildResource
    isInVault: false,
    starred: driveItem['@libre.graph.me.following'] === true,
    etag: driveItem.eTag,
    shareTypes,
    privateLink: driveItem.webUrl,
    downloadURL: driveItem['@microsoft.graph.downloadUrl'],
    remoteItemId: driveItem.remoteItem?.id,
    remoteItemPath: driveItem.remoteItem?.path,
    // the item owner is always the space owner, see node.Owner() in reva
    owner: space.owner,
    tags: driveItem['@libre.graph.tags'] || [],
    audio: driveItem.audio,
    location: driveItem.location,
    image: driveItem.image,
    photo: driveItem.photo,
    motionPhoto: driveItem['@libre.graph.motionPhoto'],
    livePhoto: driveItem['@libre.graph.livePhoto'],
    extraProps: {},
    // the server answers this through $expand=thumbnails, the counterpart of
    // PROPFIND's has-preview property
    hasPreview: () => !!driveItem.thumbnails?.length,
    canUpload: function () {
      return this.permissions.indexOf(DavPermission.FolderCreateable) >= 0
    },
    canDownload: function () {
      return this.permissions.indexOf(DavPermission.SecureView) === -1
    },
    canBeDeleted: function () {
      return this.permissions.indexOf(DavPermission.Deletable) >= 0
    },
    canRename: function () {
      return this.permissions.indexOf(DavPermission.Renameable) >= 0
    },
    canShare: function ({ ability }) {
      return (
        ability.can('create-all', 'Share') && this.permissions.indexOf(DavPermission.Shareable) >= 0
      )
    },
    canCreate: function () {
      return this.permissions.indexOf(DavPermission.FolderCreateable) >= 0
    },
    canEditTags: function () {
      return (
        this.permissions.indexOf(DavPermission.Updateable) >= 0 ||
        this.permissions.indexOf(DavPermission.FileUpdateable) >= 0 ||
        this.permissions.indexOf(DavPermission.FolderCreateable) >= 0
      )
    },
    canListVersions: function () {
      return !this.isFolder
    },
    isMounted: function () {
      return this.permissions.indexOf(DavPermission.Mounted) >= 0
    },
    isReceivedShare: function () {
      return this.permissions.indexOf(DavPermission.Shared) >= 0
    },
    isShareRoot(): boolean {
      return isShareRoot
    },
    getDomSelector: () => extractDomSelector(id || '')
  } satisfies Resource
  Object.defineProperty(r, 'nodeId', {
    get() {
      return extractNodeId(this.id)
    }
  })
  return r
}

// buildSearchResource turns a graph search hit into a SearchResource. A hit
// carries no space, its drive and the path in it come from the parentReference.
// Inside a received share that drive is the share's mountpoint and the path is
// relative to it, the root of the share has no parent in it.
export function buildSearchResource(hit: SearchHit): SearchResource {
  const driveItem = hit.resource || {}
  const parent = driveItem.parentReference
  const isShareRoot = !!driveItem.remoteItem && !parent?.id

  const resource = buildResourceFromDriveItem(
    driveItem,
    { webDavPath: buildWebDavSpacesPath(parent?.driveId) },
    { parentPath: parent?.path || '/', ...(isShareRoot && { path: '/' }), isShareRoot }
  )

  return Object.assign(resource, { highlights: hit.summary || '' })
}
