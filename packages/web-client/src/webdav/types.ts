import { CreateFolderFactory } from './createFolder'
import { GetFileContentsFactory } from './getFileContents'
import { GetFileInfoFactory } from './getFileInfo'
import { GetFileUrlFactory } from './getFileUrl'
import { GetPublicFileUrlFactory } from './getPublicFileUrl'
import { GetPublicLinkSignatureFactory } from './getPublicLinkSignature'
import { ListFilesFactory } from './listFiles'
import { PutFileContentsFactory } from './putFileContents'
import { CopyFilesFactory } from './copyFiles'
import { MoveFilesFactory } from './moveFiles'
import { DeleteFileFactory } from './deleteFile'
import { RestoreFileFactory } from './restoreFile'
import { ListFileVersionsFactory } from './listFileVersions'
import { RestoreFileVersionFactory } from './restoreFileVersion'
import { ClearTrashBinFactory } from './clearTrashBin'
import { SearchFactory } from './search'
import { GetPathForFileIdFactory } from './getPathForFileId'
import { SetFavoriteFactory } from './setFavorite'
import { SetPropertiesFactory } from './setProperties'

import { AxiosInstance } from 'axios'
import { DavRequestHeaders } from './client/dav'

export interface WebDavOptions {
  axiosClient: AxiosInstance
  baseUrl: string
  headers?: () => DavRequestHeaders
}

export interface WebDAV {
  getFileInfo: ReturnType<typeof GetFileInfoFactory>['getFileInfo']
  getFileUrl: ReturnType<typeof GetFileUrlFactory>['getFileUrl']
  getPublicFileUrl: ReturnType<typeof GetPublicFileUrlFactory>['getPublicFileUrl']
  getPublicLinkSignature: ReturnType<typeof GetPublicLinkSignatureFactory>['getPublicLinkSignature']
  revokeUrl: ReturnType<typeof GetFileUrlFactory>['revokeUrl']
  listFiles: ReturnType<typeof ListFilesFactory>['listFiles']
  createFolder: ReturnType<typeof CreateFolderFactory>['createFolder']
  getFileContents: ReturnType<typeof GetFileContentsFactory>['getFileContents']
  putFileContents: ReturnType<typeof PutFileContentsFactory>['putFileContents']
  getPathForFileId: ReturnType<typeof GetPathForFileIdFactory>['getPathForFileId']
  copyFiles: ReturnType<typeof CopyFilesFactory>['copyFiles']
  moveFiles: ReturnType<typeof MoveFilesFactory>['moveFiles']
  deleteFile: ReturnType<typeof DeleteFileFactory>['deleteFile']
  restoreFile: ReturnType<typeof RestoreFileFactory>['restoreFile']
  listFileVersions: ReturnType<typeof ListFileVersionsFactory>['listFileVersions']
  restoreFileVersion: ReturnType<typeof RestoreFileVersionFactory>['restoreFileVersion']
  clearTrashBin: ReturnType<typeof ClearTrashBinFactory>['clearTrashBin']
  /** @deprecated use `graph.search.queryResources` */
  search: ReturnType<typeof SearchFactory>['search']
  setFavorite: ReturnType<typeof SetFavoriteFactory>['setFavorite']
  setProperties: ReturnType<typeof SetPropertiesFactory>['setProperties']

  // register prop that will be added to resource.extraProps if available in a response
  // because of a limitation in our WebDAV library, we cannot differentiate between
  // the same tag in two different namespaces. Make sure to use unique tag names despite
  // differing namespaces.
  registerExtraProp(name: string): void
}
