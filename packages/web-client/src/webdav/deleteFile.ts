import { urlJoin } from '../utils'
import { SpaceResource } from '../helpers'
import { DAV, DAVRequestOptions } from './client'

export const DeleteFileFactory = (dav: DAV) => {
  return {
    deleteFile(space: SpaceResource, { path, ...opts }: { path: string } & DAVRequestOptions) {
      // FIXME: use id-based
      return dav.delete(urlJoin(space.webDavPath, path), opts)
    }
  }
}
