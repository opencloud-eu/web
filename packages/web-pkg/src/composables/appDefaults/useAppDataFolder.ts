import {
  HttpError,
  isPersonalSpaceResource,
  isProjectSpaceResource,
  Resource,
  SpaceResource,
  urlJoin
} from '@opencloud-eu/web-client'
import { useClientService } from '../clientService'

export interface AppDataFolderOptions {
  /** Folder inside of the data folder of the app */
  path?: string
}

/**
 * Gives an app a place for its own data, `.apps/<applicationId>` in a personal or project space.
 * It is not inside of `.space`, because the server leaves that folder out of every search by default.
 * A slash in the `applicationId` leads to nested folders.
 * The folder is a convention: everyone with access to the space can read it, and other apps too.
 */
export const useAppDataFolder = ({ applicationId }: { applicationId: string }) => {
  const { webdav } = useClientService()
  const appFolderPath = urlJoin('.apps', applicationId)
  const legacyAppFolderPath = urlJoin('.space', applicationId)

  function canHoldAppDataFolder(space: SpaceResource) {
    return isPersonalSpaceResource(space) || isProjectSpaceResource(space)
  }

  async function getFolder(space: SpaceResource, path: string): Promise<Resource | undefined> {
    try {
      const resource = await webdav.getFileInfo(space, { path })
      if (resource.isFolder) {
        return resource
      }
      console.warn(`${resource.path} is a file, expected a folder`)
    } catch (error) {
      if ((error as HttpError).statusCode !== 404) {
        throw error
      }
    }
    return undefined
  }

  /** Creates the missing parents as well, WebDAV only creates one folder at a time. */
  async function createFolder(space: SpaceResource, path: string) {
    const segments = path.split('/').filter(Boolean)
    for (let depth = 1; depth <= segments.length; depth++) {
      try {
        await webdav.createFolder(space, {
          path: urlJoin(...segments.slice(0, depth)),
          fetchFolder: false
        })
      } catch (error) {
        if ((error as HttpError).statusCode !== 405) {
          throw error
        }
      }
    }
  }

  /** Apps kept their data in `.space/<applicationId>` before this composable existed. */
  async function migrateLegacyFolder(space: SpaceResource, path: string) {
    if (!(await getFolder(space, legacyAppFolderPath))) {
      return undefined
    }
    try {
      await createFolder(space, appFolderPath.split('/').slice(0, -1).join('/'))
      await webdav.moveFiles(space, { path: legacyAppFolderPath }, space, { path: appFolderPath })
    } catch (error) {
      if ((error as HttpError).statusCode === 403) {
        return getFolder(space, urlJoin(legacyAppFolderPath, path))
      }
      // someone else may have moved it in the meantime
      if (!(await getFolder(space, appFolderPath))) {
        throw error
      }
    }
    return getFolder(space, urlJoin(appFolderPath, path))
  }

  /**
   * Returns `undefined` if the folder does not exist or the space cannot hold one.
   * Moves the data of the app out of `.space` first, if it is still there.
   */
  async function getAppDataFolder(
    space: SpaceResource,
    { path = '' }: AppDataFolderOptions = {}
  ): Promise<Resource | undefined> {
    if (!canHoldAppDataFolder(space)) {
      return undefined
    }
    return (
      (await getFolder(space, urlJoin(appFolderPath, path))) ||
      (await migrateLegacyFolder(space, path))
    )
  }

  /** Throws if the user is not allowed to create the folder or the space cannot hold one. */
  async function getOrCreateAppDataFolder(
    space: SpaceResource,
    { path = '' }: AppDataFolderOptions = {}
  ): Promise<Resource> {
    if (!canHoldAppDataFolder(space)) {
      throw new Error('App data folders need a personal or project space')
    }
    const existingFolder = await getAppDataFolder(space, { path })
    if (existingFolder) {
      return existingFolder
    }

    const folderPath = urlJoin(appFolderPath, path)
    await createFolder(space, folderPath)
    const folder = await getFolder(space, folderPath)
    if (!folder) {
      throw new Error(`Could not create ${folderPath}`)
    }
    return folder
  }

  return { getAppDataFolder, getOrCreateAppDataFolder }
}
