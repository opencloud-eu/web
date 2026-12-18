import { DavFileInfoResponse } from '@opencloud-eu/web-client/webdav'
import {
  Audio,
  GeoCoordinates,
  Identity,
  Image,
  LivePhoto,
  MotionPhoto,
  Photo,
  User
} from '../../graph/generated'
import { MongoAbility, SubjectRawRule } from '@casl/ability'

export type AbilityActions =
  | 'create'
  | 'create-all'
  | 'delete'
  | 'delete-all'
  | 'read'
  | 'read-all'
  | 'set-quota'
  | 'set-quota-all'
  | 'update'
  | 'update-all'

export type AbilitySubjects =
  | 'Account'
  | 'Announcement'
  | 'Drive'
  | 'Favorite'
  | 'Font'
  | 'Group'
  | 'GuestInvite'
  | 'Language'
  | 'Logo'
  | 'PublicLink'
  | 'ReadOnlyPublicLinkPassword'
  | 'Role'
  | 'Setting'
  | 'Share'
  | 'Vault'

export type Ability = MongoAbility<[AbilityActions, AbilitySubjects]>
export type AbilityRule = SubjectRawRule<AbilityActions, AbilitySubjects, any>

// FIXME: almost all of the properties are non-optional, the interface should reflect that
export interface Resource {
  id: string
  fileId?: string
  parentFolderId?: string
  storageId?: string
  readonly nodeId?: string
  name?: string
  tags?: string[]
  audio?: Audio
  location?: GeoCoordinates
  image?: Image
  photo?: Photo
  motionPhoto?: MotionPhoto
  livePhoto?: LivePhoto
  path: string
  webDavPath?: string
  downloadURL?: string
  type?: string
  thumbnail?: string
  processing?: boolean
  locked?: boolean
  lockOwner?: string
  lockTime?: string
  mimeType?: string
  isFolder?: boolean
  mdate?: string
  size?: number | string // FIXME
  permissions?: string
  starred?: boolean
  etag?: string
  shareTypes?: number[]
  privateLink?: string
  owner?: Identity
  extension?: string
  extraProps?: Record<string, unknown>

  // necessary for incoming share resources and resources inside shares
  remoteItemId?: string
  remoteItemPath?: string

  // Set by the folder loaders / vault helpers when the resource sits inside
  // or *is* a vault root. Lets action guards short-circuit on
  // `resources.some((r) => r.isInVault)` instead of re-parsing paths.
  isInVault?: boolean

  hasPreview?(): boolean
  canCreate?(args?: { user?: User }): boolean
  canUpload?({ user }: { user?: User }): boolean
  canDownload?(): boolean
  canShare?(args?: { user?: User; ability?: Ability }): boolean
  canRename?(args?: { user?: User; ability?: Ability }): boolean
  canBeDeleted?(args?: { user?: User; ability?: Ability }): boolean
  canEditTags?(): boolean
  canListVersions?(args?: { user?: User }): boolean

  getDomSelector?(): string

  isReceivedShare?(): boolean
  isShareRoot?(): boolean
  isMounted?(): boolean
}

// These interfaces have empty (unused) __${type}SpaceResource properties which are only
// there to make the types differ, in order to make TypeScript type narrowing work correctly
// With empty types TypeScript does not accept this code
// ```
//   if(isPublicSpaceResource(resource)) { console.log(resource.id) } else { console.log(resource.id) }
// ```
// because in the else block resource gets the type never. If this is changed in a later TypeScript version
// or all types get different members, the underscored props can be removed.
export interface FolderResource extends Resource {
  __folderResource?: any
}

export interface FileResource extends Resource {
  __fileResource?: any
}

export interface TrashResource extends Resource {
  ddate: string
  canBeRestored(): boolean
}

export interface WebDavResponseTusSupport {
  extension?: string[]
  maxSize?: number
  resumable?: string
  version?: string[]
}

export interface WebDavResponseResource {
  filename: string
  basename: string
  lastmod: string
  size: number
  type: 'file' | 'directory'
  etag: string | null
  mime?: string
  props?: Record<string, unknown> & DavFileInfoResponse
  processing?: boolean
  tusSupport?: WebDavResponseTusSupport
}

export interface SearchResource extends Resource {
  highlights: string
}
