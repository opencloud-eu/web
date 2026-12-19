import axios from 'axios'
import { DavRequestHeaders } from './client/dav'
import { WebDAV } from './types'
import { CopyFilesFactory } from './copyFiles'
import { CreateFolderFactory } from './createFolder'
import { GetFileContentsFactory } from './getFileContents'
import { GetFileInfoFactory } from './getFileInfo'
import { GetFileUrlFactory } from './getFileUrl'
import { GetPublicFileUrlFactory } from './getPublicFileUrl'
import { GetPublicLinkSignatureFactory } from './getPublicLinkSignature'
import { ListFilesFactory } from './listFiles'
import { MoveFilesFactory } from './moveFiles'
import { PutFileContentsFactory } from './putFileContents'
import { DeleteFileFactory } from './deleteFile'
import { RestoreFileFactory } from './restoreFile'
import { RestoreFileVersionFactory } from './restoreFileVersion'
import { ClearTrashBinFactory } from './clearTrashBin'
import { GetPathForFileIdFactory } from './getPathForFileId'
import { DAV } from './client/dav'
import { ListFileVersionsFactory } from './listFileVersions'
import { SetFavoriteFactory } from './setFavorite'
import { SetPropertiesFactory } from './setProperties'

export * from './constants'
export * from './types'

export type { ListFilesOptions, ListFilesResult } from './listFiles'
export type { GetFileContentsResponse } from './getFileContents'
export type { PublicLinkSignature } from './getPublicLinkSignature'

export const webdav = (
  baseURI: string,
  headers?: () => DavRequestHeaders,
  withCredentials?: () => boolean
): WebDAV => {
  const axiosClient = axios.create()
  if (headers || withCredentials) {
    axiosClient.interceptors.request.use((config) => {
      if (headers) {
        Object.assign(config.headers, headers())
      }
      if (withCredentials?.()) {
        config.withCredentials = true
      }
      return config
    })
  }

  const options = { axiosClient, baseUrl: baseURI, headers }

  const dav = new DAV({ baseUrl: baseURI, headers, withCredentials })
  const registerExtraProp = (name: string) => {
    dav.extraProps.push(name)
  }

  const pathForFileIdFactory = GetPathForFileIdFactory(dav)
  const { getPathForFileId } = pathForFileIdFactory

  const listFilesFactory = ListFilesFactory(dav, pathForFileIdFactory, options)
  const { listFiles } = listFilesFactory

  const getFileInfoFactory = GetFileInfoFactory(listFilesFactory, options)
  const { getFileInfo } = getFileInfoFactory

  const { createFolder } = CreateFolderFactory(dav, getFileInfoFactory)
  const getFileContentsFactory = GetFileContentsFactory(dav, options)
  const { getFileContents } = getFileContentsFactory
  const { putFileContents } = PutFileContentsFactory(dav, getFileInfoFactory)

  const { getFileUrl, revokeUrl } = GetFileUrlFactory(
    dav,
    getFileContentsFactory,
    getFileInfoFactory,
    options
  )
  const { getPublicFileUrl } = GetPublicFileUrlFactory(dav, options)
  const { getPublicLinkSignature } = GetPublicLinkSignatureFactory(dav, options)

  const { copyFiles } = CopyFilesFactory(dav)
  const { moveFiles } = MoveFilesFactory(dav)

  const { deleteFile } = DeleteFileFactory(dav)
  const { restoreFile } = RestoreFileFactory(dav)

  const { listFileVersions } = ListFileVersionsFactory(dav)
  const { restoreFileVersion } = RestoreFileVersionFactory(dav)

  const { clearTrashBin } = ClearTrashBinFactory(dav)

  const { setFavorite } = SetFavoriteFactory(dav)
  const { setProperties } = SetPropertiesFactory(dav)

  return {
    copyFiles,
    createFolder,
    deleteFile,
    restoreFile,
    restoreFileVersion,
    getFileContents,
    getFileInfo,
    getFileUrl,
    getPublicFileUrl,
    getPublicLinkSignature,
    getPathForFileId,
    listFiles,
    listFileVersions,
    moveFiles,
    putFileContents,
    revokeUrl,
    clearTrashBin,
    setFavorite,
    setProperties,

    registerExtraProp
  }
}
