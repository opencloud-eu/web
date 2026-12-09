import { User } from '../../graph/generated'
import {
  Ability,
  extractDomSelector,
  extractExtensionFromFile,
  extractNodeId,
  Resource
} from '../resource'
import {
  isPersonalSpaceResource,
  PublicSpaceResource,
  ShareSpaceResource,
  SpaceResource
} from './types'

import { DavProperty } from '../../webdav/constants'
import { buildWebDavPublicPath, buildWebDavOcmPath } from '../publicLink'
import { encodePath, urlJoin } from '../../utils'
import { Drive, DriveItem, Permission } from '@opencloud-eu/web-client/graph/generated'
import { CollaboratorShare, GraphSharePermission, ShareRole } from '../share'

export function buildWebDavSpacesPath(storageId: string, path?: string) {
  return urlJoin('spaces', storageId, path, {
    leadingSlash: true
  })
}

export function buildWebDavSpacesTrashPath(storageId: string, path = '') {
  return urlJoin('spaces', 'trash-bin', storageId, path, {
    leadingSlash: true
  })
}

export function getRelativeSpecialFolderSpacePath(space: SpaceResource, type: 'image' | 'readme') {
  const typeMap = { image: 'spaceImageData', readme: 'spaceReadmeData' } as const
  const specialProp = space[typeMap[type]]
  if (!specialProp) {
    return ''
  }
  const webDavPathComponents = decodeURI(specialProp.webDavUrl).split('/')
  const idComponent = webDavPathComponents.find((c) => c.startsWith(space.id))
  if (!idComponent) {
    return ''
  }
  return webDavPathComponents.slice(webDavPathComponents.indexOf(idComponent) + 1).join('/')
}

export function isManager(share: CollaboratorShare) {
  // delete permissions implies that the user/group is a manager
  return share.permissions.includes(GraphSharePermission.deletePermissions)
}

export const getSpaceManagers = (space: SpaceResource, graphRoles: Record<string, ShareRole>) => {
  const managers = space.root.permissions?.filter((p) => {
    let permissionActions: string[] = []
    if (p['@libre.graph.permissions.actions']) {
      permissionActions = p['@libre.graph.permissions.actions']
    }
    const role = graphRoles[p.roles?.[0]]
    if (role && !permissionActions.length) {
      const permissions = role.rolePermissions.find(
        ({ condition }) => condition === 'exists @Resource.Root'
      )
      permissionActions = permissions?.allowedResourceActions || []
    }

    return permissionActions.includes(GraphSharePermission.deletePermissions)
  })

  // sort by name, the server returns the permissions in a different order on every request
  function displayName({ grantedToV2 }: Permission) {
    return grantedToV2?.user?.displayName || grantedToV2?.group?.displayName || ''
  }

  return managers?.sort((a, b) => {
    return (
      displayName(a).localeCompare(displayName(b), undefined, {
        sensitivity: 'base',
        numeric: true
      }) || (a.id || '').localeCompare(b.id || '')
    )
  })
}

export type PublicLinkType = 'ocm' | 'public-link'
export function buildPublicSpaceResource(
  data: any & { publicLinkType: PublicLinkType }
): PublicSpaceResource {
  const publicLinkPassword = data.publicLinkPassword

  const fileId = data.props?.[DavProperty.FileId]
  const publicLinkItemType = data.props?.[DavProperty.PublicLinkItemType]
  const publicLinkPermission = data.props?.[DavProperty.PublicLinkPermission]
  const publicLinkExpiration = data.props?.[DavProperty.PublicLinkExpiration]
  const publicLinkShareDate = data.props?.[DavProperty.PublicLinkShareDate]
  const publicLinkShareOwner = data.props?.[DavProperty.PublicLinkShareOwner]
  // with public link auth the server returns the link creator's display name here
  const publicLinkShareOwnerDisplayName = data.props?.[DavProperty.OwnerDisplayName]
  const publicLinkType = data.publicLinkType

  let driveAlias: string
  let webDavPath: string
  if (publicLinkType === 'ocm') {
    driveAlias = `ocm/${data.id}`
    webDavPath = buildWebDavOcmPath(data.id)
  } else {
    driveAlias = `public/${data.id}`
    webDavPath = buildWebDavPublicPath(data.id)
  }

  return Object.assign(
    buildSpace({
      ...data,
      driveType: 'public',
      driveAlias,
      webDavPath
    }),
    {
      ...(fileId && { fileId }),
      ...(publicLinkPassword && { publicLinkPassword }),
      ...(publicLinkItemType && { publicLinkItemType }),
      ...(publicLinkPermission && { publicLinkPermission: parseInt(publicLinkPermission, 10) }),
      ...(publicLinkExpiration && { publicLinkExpiration }),
      ...(publicLinkShareDate && { publicLinkShareDate }),
      ...(publicLinkShareOwner && { publicLinkShareOwner }),
      ...(publicLinkShareOwnerDisplayName && { publicLinkShareOwnerDisplayName }),
      publicLinkType
    }
  )
}

export function buildShareSpaceResource({
  driveAliasPrefix,
  id,
  shareName,
  serverUrl,
  graphPermissions
}: {
  driveAliasPrefix: 'share' | 'ocm-share'
  id: string
  shareName: string
  serverUrl: string
  graphPermissions?: GraphSharePermission[]
}): ShareSpaceResource {
  const space = buildSpace({
    id,
    driveAlias: `${driveAliasPrefix}/${shareName}`,
    driveType: 'share',
    name: shareName,
    serverUrl
  }) as ShareSpaceResource
  space.rename = (newName: string) => {
    space.driveAlias = `${driveAliasPrefix}/${newName}`
    space.name = newName
  }
  if (graphPermissions) {
    space.graphPermissions = graphPermissions
  }

  return space
}

export function buildSpace(
  data: Drive & {
    path?: string
    serverUrl?: string
    webDavPath?: string
    webDavTrashPath?: string
  }
): SpaceResource {
  let spaceImageData: DriveItem, spaceReadmeData: DriveItem
  if (data.special) {
    spaceImageData = data.special.find((el) => el.specialFolder.name === 'image')
    spaceReadmeData = data.special.find((el) => el.specialFolder.name === 'readme')

    if (spaceImageData) {
      spaceImageData.webDavUrl = decodeURI(spaceImageData.webDavUrl)
    }

    if (spaceReadmeData) {
      spaceReadmeData.webDavUrl = decodeURI(spaceReadmeData.webDavUrl)
    }
  }

  const disabled = data.root?.deleted?.state === 'trashed'
  const webDavPath = urlJoin(data.webDavPath || buildWebDavSpacesPath(data.id), {
    leadingSlash: true
  })
  const webDavUrl = urlJoin(data.serverUrl, 'dav', encodePath(webDavPath))
  const webDavTrashPath = urlJoin(data.webDavTrashPath || buildWebDavSpacesTrashPath(data.id), {
    leadingSlash: true
  })
  const webDavTrashUrl = urlJoin(data.serverUrl, 'dav', encodePath(webDavTrashPath))

  const s = {
    id: data.id,
    fileId: data.id,
    storageId: data.id,
    mimeType: '',
    name: data.name,
    description: data.description,
    extension: '',
    path: '/',
    webDavPath,
    webDavTrashPath,
    driveAlias: data.driveAlias,
    driveType: data.driveType,
    type: 'space',
    isFolder: true,
    mdate: data.lastModifiedDateTime,
    size: data.quota?.used || 0,
    tags: [] as string[],
    permissions: '',
    starred: data.root?.['@libre.graph.me.following'] || false,
    etag: '',
    shareTypes: [] as number[],
    privateLink: data.webUrl,
    downloadURL: '',
    owner: data.owner?.user,
    disabled,
    root: data.root,
    spaceQuota: data.quota,
    spaceImageData,
    spaceReadmeData,
    hasTrashedItems: data['@libre.graph.hasTrashedItems'] || false,
    contentType: data['@libre.graph.contentType'],
    graphPermissions: undefined as string[],
    canUpload: function ({ user }: { user?: User } = {}): boolean {
      if (isPersonalSpaceResource(this) && this.isOwner(user)) {
        return true
      }
      return this.graphPermissions?.includes(GraphSharePermission.createUpload)
    },
    canDownload: function () {
      return true
    },
    canBeDeleted: function ({ ability }: { user?: User; ability?: Ability } = {}) {
      if (!this.disabled) {
        return false
      }
      // space managers can't delete spaces, the server requires the permission to delete all spaces
      return !!ability?.can('delete-all', 'Drive')
    },
    canRename: function ({ ability }: { user?: User; ability?: Ability } = {}) {
      if (ability?.can('update-all', 'Drive')) {
        return true
      }
      // FIXME: server permissions are a mess currently: https://github.com/opencloud-eu/opencloud/issues/10
      return this.graphPermissions?.includes(GraphSharePermission.deletePermissions)
    },
    canEditDescription: function ({ ability }: { user?: User; ability?: Ability } = {}) {
      if (this.isInVault) {
        return false
      }
      if (ability?.can('update-all', 'Drive')) {
        return true
      }
      // FIXME: server permissions are a mess currently: https://github.com/opencloud-eu/opencloud/issues/10
      return this.graphPermissions?.includes(GraphSharePermission.deletePermissions)
    },
    canRestore: function () {
      // the server returns no permissions or roles for disabled spaces, but only lists them to their
      // managers and to users who may manage all spaces
      return !!this.disabled
    },
    canDisable: function ({ ability }: { user?: User; ability?: Ability } = {}) {
      if (this.disabled) {
        return false
      }
      if (ability?.can('delete-all', 'Drive')) {
        return true
      }
      // FIXME: server permissions are a mess currently: https://github.com/opencloud-eu/opencloud/issues/10
      return this.graphPermissions?.includes(GraphSharePermission.deletePermissions)
    },
    canShare: function () {
      return this.graphPermissions?.includes(GraphSharePermission.createPermissions)
    },
    canEditImage: function () {
      if (this.disabled) {
        return false
      }
      if (this.isInVault) {
        return false
      }
      // FIXME: server permissions are a mess currently: https://github.com/opencloud-eu/opencloud/issues/10
      return this.graphPermissions?.includes(GraphSharePermission.deletePermissions)
    },
    canEditReadme: function () {
      if (this.disabled) {
        return false
      }
      if (this.isInVault) {
        return false
      }
      // FIXME: server permissions are a mess currently: https://github.com/opencloud-eu/opencloud/issues/10
      return this.graphPermissions?.includes(GraphSharePermission.deletePermissions)
    },
    canRestoreFromTrashbin: function () {
      return this.graphPermissions?.includes(GraphSharePermission.updateDeleted)
    },
    canDeleteFromTrashBin: function ({ user }: { user?: User } = {}) {
      if (isPersonalSpaceResource(this) && this.isOwner(user)) {
        return true
      }
      // FIXME: server permissions are a mess currently: https://github.com/opencloud-eu/opencloud/issues/10
      return this.graphPermissions?.includes(GraphSharePermission.deletePermissions)
    },
    canListVersions: function () {
      return false
    },
    canCreate: function ({ user }: { user?: User } = {}) {
      return this.canUpload({ user })
    },
    canEditTags: function () {
      return false
    },
    isMounted: function () {
      return true
    },
    isReceivedShare: function () {
      return false
    },
    isShareRoot: function () {
      return ['share', 'mountpoint', 'public'].includes(data.driveType)
    },
    getDomSelector: () => extractDomSelector(data.id),
    getDriveAliasAndItem({ path }: Resource): string {
      return urlJoin(this.driveAlias, path, {
        leadingSlash: false
      })
    },
    getWebDavUrl({ path }: { path: string }): string {
      return urlJoin(webDavUrl, path)
    },
    getWebDavTrashUrl({ path }: { path: string }): string {
      return urlJoin(webDavTrashUrl, path)
    },
    isOwner(user: User): boolean {
      return !!user?.id && user.id === this.owner?.id
    }
  } satisfies SpaceResource
  Object.defineProperty(s, 'nodeId', {
    get() {
      return extractNodeId(this.id)
    }
  })
  return s
}

// build a space image resource based on a given space by its spaceImageData
export function buildSpaceImageResource(space: SpaceResource): Resource {
  return {
    id: space.spaceImageData.id,
    name: space.spaceImageData.name,
    etag: space.spaceImageData.eTag,
    extension: extractExtensionFromFile({ name: space.spaceImageData.name } as Resource),
    mimeType: space.spaceImageData.file.mimeType,
    type: 'file',
    webDavPath: urlJoin(space.webDavPath, '.space', space.spaceImageData.name),
    hasPreview: () => true,
    canDownload: () => true
  } as Resource
}
