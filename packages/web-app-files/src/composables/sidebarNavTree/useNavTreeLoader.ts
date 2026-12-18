import differenceBy from 'lodash-es/differenceBy'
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

  // the subfolders the tree lists, vaults stay out
  async function listSubfolders(
    space: SpaceResource,
    path: string,
    signal?: AbortSignal
  ): Promise<Resource[]> {
    const { children = [] } = await clientService.webdav.listFiles(
      space,
      { path },
      { depth: 1, davProperties, signal }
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
   * Loads the subfolders of a folder into the sidebar nav tree store, a newer load of the folder
   * replaces a running one. The loads of all trees share one queue: an aborted load (`signal`), e.g.
   * of a folder the tree collapsed meanwhile, leaves it quietly, also while it is running. Never
   * rejects: a failed listing collapses the node, the next expand retries it. Only loads the user
   * asked for (`notifyOnFailure`) tell about failing, others just log it.
   */
  async function loadFolders(
    space: SpaceResource,
    path: string,
    { notifyOnFailure = false, signal }: { notifyOnFailure?: boolean; signal?: AbortSignal } = {}
  ): Promise<void> {
    const key = getNavTreeNodeKey(space.id, path)
    const loadId = navTreeStore.setLoading(key)
    if (normalizePath(path) === '/') {
      loadSpacePermissions(space)
    }
    try {
      const folders = await navTreeStore.enqueueLoad(
        (queueSignal) => listSubfolders(space, path, queueSignal),
        signal
      )
      // a newer load replaced this one
      if (navTreeStore.isLatestLoad(key, loadId)) {
        forgetGoneFolders(space, key, folders)
        navTreeStore.setFolders(key, folders)
      }
    } catch (error) {
      if (!navTreeStore.isLatestLoad(key, loadId)) {
        return
      }
      if (signal?.aborted) {
        navTreeStore.stopLoading(key)
        return
      }
      onLoadFailed(space, path, error, notifyOnFailure)
    }
  }

  // folders that are gone since the last load, e.g. deleted, renamed or replaced: what was known
  // below them doesn't apply to another folder that shows up at their path later
  function forgetGoneFolders(space: SpaceResource, key: string, folders: Resource[]) {
    const loaded = navTreeStore.getLoadedFolders(key) ?? []
    differenceBy(loaded, folders, ({ id, path }) => `${id}:${path}`).forEach(({ path }) => {
      navTreeStore.forgetFolder(getNavTreeNodeKey(space.id, path))
    })
  }

  // a folder that is gone, e.g. moved or renamed in another tab, collapses and its parent shows
  // where it went. otherwise the node collapses as well, the next expand retries it.
  function onLoadFailed(space: SpaceResource, path: string, error: Error, notify: boolean) {
    console.error(error)
    if (notify) {
      showErrorMessage({ title: $gettext('Failed to load folders'), errors: [error] })
    }
    navTreeStore.setFailed(getNavTreeNodeKey(space.id, path))
    if (error instanceof HttpError && error.statusCode === 404 && path !== '/') {
      refreshFolder(space, dirname(path))
    }
  }

  /**
   * loads a folder again after its subfolders changed, if they got loaded or are loading. it waits
   * until the task that reported the change is done, so a change reported several times in it loads
   * a folder once. a running load started before the change, the new one replaces it.
   */
  function refreshFolder(space: SpaceResource, path: string) {
    const key = getNavTreeNodeKey(space.id, path)
    navTreeStore.scheduleRefresh(key, () => {
      if (navTreeStore.areFoldersKnown(key) || navTreeStore.isLoading(key)) {
        loadFolders(space, path)
      }
    })
  }

  return { loadFolders, refreshFolder, loadSpacePermissions }
}
