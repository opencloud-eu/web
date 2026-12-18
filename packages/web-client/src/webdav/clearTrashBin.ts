import { Resource, SpaceResource, buildWebDavSpacesTrashPath } from '../helpers'
import { DAV, DAVRequestOptions } from './client'
import { urlJoin } from '../utils'

type ClearTrashBinOptions = {
  id?: Resource['id']
} & DAVRequestOptions

export const ClearTrashBinFactory = (dav: DAV) => {
  return {
    clearTrashBin(space: SpaceResource, { id, ...opts }: ClearTrashBinOptions = {}) {
      let path = buildWebDavSpacesTrashPath(space.id)

      if (id) {
        path = urlJoin(path, id)
      }

      return dav.delete(path, opts)
    }
  }
}
