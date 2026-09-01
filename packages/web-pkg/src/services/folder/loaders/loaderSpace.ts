import { FolderLoader, FolderLoaderTask, TaskContext } from '../folderService'
import { LocationQuery, Router } from 'vue-router'
import { useTask } from 'vue-concurrency'
import {
  buildIncomingShareResource,
  call,
  isPersonalSpaceResource,
  isProjectSpaceResource,
  isPublicSpaceResource,
  isShareSpaceResource,
  SpaceResource,
  dirname
} from '@opencloud-eu/web-client'
import { unref } from 'vue'
import { urlJoin } from '@opencloud-eu/web-client'
import { FolderLoaderOptions } from './types'
import { DriveItem } from '@opencloud-eu/web-client/graph/generated'
import { buildResourceFromDriveItem } from '@opencloud-eu/web-client'
import {
  isLocationGuestLinkActive,
  isLocationSpacesActive,
  isLocationPublicActive
} from '../../../router'
import {
  createFileRouteOptions,
  getSharedDriveItem,
  setCurrentUserShareSpacePermissions
} from '../../../helpers'
import { useFileRouteReplace } from '../../../composables'
import { DavProperties, DavProperty } from '@opencloud-eu/web-client/webdav'

export class FolderLoaderSpace implements FolderLoader {
  public isEnabled(): boolean {
    return true
  }

  public isActive(router: Router): boolean {
    // TODO: remove next check when isLocationSpacesActive doesn't return true for generic route when being on projects overview.
    if (isLocationSpacesActive(router, 'files-spaces-projects')) {
      return false
    }
    return (
      isLocationSpacesActive(router, 'files-spaces-generic') ||
      isLocationPublicActive(router, 'files-public-link') ||
      isLocationGuestLinkActive(router)
    )
  }

  public getTask(context: TaskContext): FolderLoaderTask {
    const { router, clientService, resourcesStore, spacesStore, sharesStore, configStore } = context
    const { webdav, graphAuthenticated: graphClient } = clientService
    const { replaceInvalidFileRoute } = useFileRouteReplace({ router })

    return useTask(function* (
      signal1,
      signal2,
      space: SpaceResource,
      path: string = null,
      fileId: string = null,
      options: FolderLoaderOptions = {}
    ) {
      try {
        resourcesStore.clearResourceList()

        // public links need the download url to make previews work.
        // copy the defaults instead of pushing into them, they are shared by all requests
        const davProperties = isPublicSpaceResource(space)
          ? [...DavProperties.Default, DavProperty.DownloadURL]
          : DavProperties.Default

        // Graph listing is opt-in while it is being validated against PROPFIND,
        // toggle with localStorage.setItem('oc_graph_listing', '1').
        const useGraphListing =
          !isPublicSpaceResource(space) &&
          (() => {
            try {
              return window.localStorage.getItem('oc_graph_listing') === '1'
            } catch {
              return false
            }
          })()

        // eslint-disable-next-line prefer-const
        let { resource: currentFolder, children: resources } = yield* call(
          useGraphListing
            ? listFilesViaGraph({ graphClient, space, path, fileId, signal: signal1 })
            : webdav.listFiles(space, { path, fileId }, { signal: signal1, davProperties })
        )

        // a file can't be shown as folder -> show its parent folder and select the file instead
        if (currentFolder.id && !currentFolder.isFolder && currentFolder.path !== '/') {
          const routeOptions = createFileRouteOptions(space, {
            path: dirname(currentFolder.path),
            fileId: currentFolder.parentFolderId
          })
          const query: LocationQuery = {
            ...unref(router.currentRoute).query,
            ...routeOptions.query,
            scrollTo: currentFolder.id
          }
          if (!currentFolder.parentFolderId) {
            delete query.fileId
          }
          router.replace({ ...routeOptions, query })
          return
        }

        // if current folder has no id (= singe file public link) we must not correct the route
        if (currentFolder.id) {
          replaceInvalidFileRoute({ space, resource: currentFolder, path, fileId })
        }

        // the root of a single file share is the file itself, so list it as the only resource
        if (isShareSpaceResource(space) && !currentFolder.isFolder) {
          resources = [currentFolder]
        }

        let sharedDriveItem: DriveItem

        if (path === '/') {
          if (isShareSpaceResource(space)) {
            sharedDriveItem = yield* call(
              getSharedDriveItem({ graphClient, spacesStore, space, signal: signal1 })
            )
            if (sharedDriveItem) {
              currentFolder = {
                ...buildIncomingShareResource({
                  graphRoles: sharesStore.graphRoles,
                  driveItem: sharedDriveItem,
                  serverUrl: configStore.serverUrl
                }),
                // graph doesn't expose the webdav permissions, favorite state and tags of the share root
                permissions: currentFolder.permissions,
                starred: currentFolder.starred,
                tags: currentFolder.tags,
                // set client-side by the vault webdav listing
                isInVault: currentFolder.isInVault
              }
            }
          } else if (!isPersonalSpaceResource(space) && !isPublicSpaceResource(space)) {
            // note: in the future we might want to show the space as root for personal spaces as well (to show quota and the like). Currently not needed.
            currentFolder = space
          }
        }

        yield resourcesStore.loadAncestorMetaData({
          folder: currentFolder,
          space,
          client: webdav,
          signal: signal1
        })

        if (isProjectSpaceResource(space)) {
          yield spacesStore.loadGraphPermissions({ ids: [space.id], graphClient })
        }

        if (isShareSpaceResource(space)) {
          // TODO: remove when server returns share id for federated shares in propfind response
          resources.forEach((r) => (r.remoteItemId = space.id))
          // needed to resolve the share space for sub folders, e.g. as location picker target
          if (!currentFolder.remoteItemId) {
            currentFolder.remoteItemId = space.id
          }

          // load graph permissions if not already loaded
          if (space.graphPermissions === undefined) {
            if (!sharedDriveItem) {
              sharedDriveItem = yield* call(
                getSharedDriveItem({ graphClient, spacesStore, space, signal: signal1 })
              )
            }
            setCurrentUserShareSpacePermissions({
              sharesStore,
              spacesStore,
              space,
              sharedDriveItem
            })
          }
        }

        resourcesStore.initResourceList({ currentFolder, resources })
      } catch (error) {
        resourcesStore.setCurrentFolder(null)
        // the folder service handles the error
        throw error
      }
    }).restartable()
  }
}

const graphListingSelect = [
  '@libre.graph.permissions.actions.allowedValues',
  '@libre.graph.shareTypes'
]

// listFilesViaGraph lists a folder through graph, folder and children in one
// request via $expand=children, the same shape PROPFIND with Depth: 1 returns.
const listFilesViaGraph = async ({
  graphClient,
  space,
  path,
  fileId,
  signal
}: {
  graphClient: any
  space: SpaceResource
  path: string
  fileId: string
  signal: AbortSignal
}) => {
  const driveId = space.id.toString()
  // graph has no path lookup for the drive root, it is addressed by its id
  const isRoot = !path || path === '/'
  const driveItem = await graphClient.driveItems.statDriveItem(
    driveId,
    fileId || isRoot ? { itemId: fileId || space.root?.id } : { path },
    { select: graphListingSelect, expand: ['children'] },
    { signal }
  )

  // the item is authoritative, not the url: the route correction below exists
  // to fix a stale path. the drive root reports itself as '.'
  const parentPath = driveItem.parentReference?.path
  const currentPath =
    !parentPath || parentPath === '.'
      ? '/'
      : urlJoin(parentPath, driveItem.name, { leadingSlash: true })
  const currentFolder = buildResourceFromDriveItem(driveItem, space, { path: currentPath })

  return {
    resource: currentFolder,
    children: (driveItem.children || []).map((item: DriveItem) =>
      buildResourceFromDriveItem(item, space, { parentPath: currentFolder.path })
    )
  }
}
