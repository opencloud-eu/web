import { DavHttpError, isPublicSpaceResource, Resource, urlJoin } from '@opencloud-eu/web-client'
import { DavProperty, WebDAV } from '@opencloud-eu/web-client/webdav'
import { Graph } from '@opencloud-eu/web-client/graph'
import { listFilesViaGraph } from './graphListing'

/**
 * Wrap a WebDAV client so everything that only reads metadata goes through
 * graph instead of a PROPFIND. Callers keep using `clientService.webdav` and
 * get the same shapes back, whichever API answered.
 *
 * What stays on webdav is what graph has no answer for: the trash bin and
 * public links, which have no listing, the file versions, which have no
 * endpoint, the download url, which graph does not report yet, and a request
 * for custom dav properties, which graph has no mechanism for.
 */
export function createGraphWebDav(inner: WebDAV, graphClient: () => Graph): WebDAV {
  const listFiles: WebDAV['listFiles'] = async (space, { path, fileId } = {}, options = {}) => {
    // the trash bin and public links have no graph listing, graph does not
    // report the download url yet, and a caller asking for its own dav
    // properties (the vault's integrity token, say) can only be answered by a
    // PROPFIND: graph has no arbitrary property mechanism
    if (
      options.isTrash ||
      isPublicSpaceResource(space) ||
      options.davProperties?.includes(DavProperty.DownloadURL) ||
      options.extraProps?.length
    ) {
      return inner.listFiles(space, { path, fileId }, options)
    }

    try {
      const { resource, children } = await listFilesViaGraph({
        graphClient: graphClient(),
        space,
        path,
        fileId,
        signal: options.signal,
        withChildren: options.depth !== 0
      })

      return { resource, children }
    } catch (error) {
      throw asDavError(error)
    }
  }

  return {
    ...inner,

    listFiles,

    async getFileInfo(space, resource = {}, options): Promise<Resource> {
      return (await listFiles(space, resource, { ...options, depth: 0 })).resource
    },

    async getPathForFileId(id, options) {
      try {
        // the item knows where it sits, and the drive it sits in is the first
        // part of its own id
        const driveItem = await graphClient().driveItems.statDriveItem(
          id.split('!')[0],
          { itemId: id },
          {},
          options
        )
        const parentPath = driveItem.parentReference?.path

        return !parentPath || parentPath === '.'
          ? urlJoin(driveItem.name, { leadingSlash: true })
          : urlJoin(parentPath, driveItem.name, { leadingSlash: true })
      } catch (error) {
        throw asDavError(error)
      }
    }
  }
}

// Callers branch on the shape webdav throws, a status code and an error code.
// Graph carries the same information in its error body.
const asDavError = (error: any) => {
  const response = error?.response
  if (!response) {
    return error
  }

  const code = response.data?.error?.code
  const message = response.data?.error?.message || error.message

  return new DavHttpError(message, code, response, response.status)
}
