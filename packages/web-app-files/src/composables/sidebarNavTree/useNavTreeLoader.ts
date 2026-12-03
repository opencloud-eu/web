import {
  dirname,
  HttpError,
  isProjectSpaceResource,
  Resource,
  SpaceResource
} from '@opencloud-eu/web-client'
import { DavProperty } from '@opencloud-eu/web-client/webdav'
import {
  useClientService,
  useExtensionRegistry,
  useMessages,
  useSpacesStore
} from '@opencloud-eu/web-pkg'
import { useGettext } from 'vue3-gettext'
import { useSidebarNavTreeStore } from '../piniaStores'
import { normalizePath } from '../../helpers/path'
import { getNavTreeNodeKey, isNavTreeVaultPath } from '../../helpers/sidebarNavTree'

// the tree only needs to know which entries are folders, how to link them and whether resources
// can be dropped into them. dragged folders also need their parent: actions find out by it whether
// a resource is in the folder open in the main view, e.g. the undo of a delete.
const davProperties = [
  DavProperty.FileId,
  DavProperty.FileParent,
  DavProperty.Name,
  DavProperty.ResourceType,
  DavProperty.Permissions
]

export function useNavTreeLoader() {
  const clientService = useClientService()
  const extensionRegistry = useExtensionRegistry()
  const { showErrorMessage } = useMessages()
  const { $gettext } = useGettext()
  const navTreeStore = useSidebarNavTreeStore()
  const spacesStore = useSpacesStore()

  // loading without a reload, known already without a reload or filled from the resources store
  function shouldSkipLoading(key: string, reload: boolean) {
    const node = navTreeStore.getNode(key)
    if ((node?.isLoading || node?.folders) && !reload) {
      return true
    }
    return navTreeStore.syncFromResources(key)
  }

  // the subfolders the tree lists, vaults stay out
  async function listSubfolders(space: SpaceResource, path: string): Promise<Resource[]> {
    const { children = [] } = await clientService.webdav.listFiles(
      space,
      { path },
      { depth: 1, davProperties }
    )
    return children.filter((child) => {
      return child.isFolder && !isNavTreeVaultPath(extensionRegistry, space, child.path)
    })
  }

  // the root of a project space tells via the permissions of its space whether resources can be
  // dropped into it. those only come with opening the space, with listing its root here, or with
  // a drag onto it.
  function loadSpacePermissions(space: SpaceResource) {
    if (!isProjectSpaceResource(space)) {
      return
    }
    spacesStore
      .loadGraphPermissions({ ids: [space.id], graphClient: clientService.graphAuthenticated })
      .catch(console.error)
  }

  /**
   * Loads the subfolders of a folder into the sidebar nav tree store. Without `reload` it's only
   * loaded if its subfolders are unknown and not loading already, otherwise the latest load wins.
   * Never rejects: a failed listing collapses the node, the next expand retries it. Only loads
   * the user asked for (`notifyOnFailure`) tell about failing, others just log it.
   *
   * The folder open in the main view doesn't get requested: its node gets filled from the
   * resources store, which keeps it up to date from then on.
   */
  async function loadFolders(
    space: SpaceResource,
    path: string,
    { reload = true, notifyOnFailure = false }: { reload?: boolean; notifyOnFailure?: boolean } = {}
  ): Promise<void> {
    const key = getNavTreeNodeKey(space.id, path)
    if (shouldSkipLoading(key, reload)) {
      return
    }

    const loadId = navTreeStore.setLoading(key)
    if (normalizePath(path) === '/') {
      loadSpacePermissions(space)
    }
    try {
      const folders = await listSubfolders(space, path)
      // a newer load replaced this one, or the tree got collapsed and forgotten in the meantime
      if (!navTreeStore.isLatestLoad(key, loadId)) {
        return
      }
      // the folders changed while loading, e.g. one got renamed, the result is outdated
      if (navTreeStore.getNode(key).isOutdated) {
        return loadFolders(space, path, { notifyOnFailure })
      }
      navTreeStore.setFolders(key, folders)
    } catch (error) {
      if (navTreeStore.isLatestLoad(key, loadId)) {
        onLoadFailed(space, path, error, notifyOnFailure)
      }
    }
  }

  // a folder that is gone, e.g. moved or renamed in another tab, leaves the tree and its parent
  // shows where it went. otherwise the node collapses, the next expand retries it.
  function onLoadFailed(space: SpaceResource, path: string, error: Error, notify: boolean) {
    console.error(error)
    if (notify) {
      showErrorMessage({ title: $gettext('Failed to load folders'), errors: [error] })
    }
    if (error instanceof HttpError && error.statusCode === 404 && path !== '/') {
      navTreeStore.removeFolder(space.id, path)
      refreshFolder(space, dirname(path))
      return
    }
    navTreeStore.setFailed(getNavTreeNodeKey(space.id, path))
  }

  /**
   * reloads a folder after its subfolders changed, if they got loaded. a load that is running
   * started before the change, it loads again once it finished.
   */
  function refreshFolder(space: SpaceResource, path: string) {
    const key = getNavTreeNodeKey(space.id, path)
    const node = navTreeStore.getNode(key)
    if (node?.isLoading) {
      navTreeStore.setOutdated(key)
      return
    }
    if (node?.folders) {
      loadFolders(space, path)
    }
  }

  return { loadFolders, refreshFolder, loadSpacePermissions }
}
