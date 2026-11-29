import { HttpError, Resource, SpaceResource } from '@opencloud-eu/web-client'
import { DavProperty, ListFilesResult } from '@opencloud-eu/web-client/webdav'
import {
  getVaultClaim,
  useMessages,
  useResourcesStore,
  useSpacesStore,
  VaultClaim
} from '@opencloud-eu/web-pkg'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { mock } from 'vitest-mock-extended'
import { flushPromises } from '@vue/test-utils'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import { useNavTreeLoader } from '../../../../src/composables/sidebarNavTree'
import { useSidebarNavTreeStore } from '../../../../src/composables/piniaStores'
import { getNavTreeNodeKey } from '../../../../src/helpers/sidebarNavTree'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@opencloud-eu/web-pkg')>()),
  getVaultClaim: vi.fn(() => null)
}))

const space = { id: 'space-1' } as SpaceResource
const key = getNavTreeNodeKey(space.id, '/a')

function folder(path: string) {
  return { name: path.split('/').pop(), path, isFolder: true } as Resource
}

describe('useNavTreeLoader', () => {
  beforeEach(() => {
    vi.mocked(getVaultClaim).mockReturnValue(null)
  })

  it('loads the subfolders with depth 1 and only the props the tree needs', async () => {
    const { loadFolders, mocks, store } = getWrapper()
    mocks.$clientService.webdav.listFiles.mockResolvedValue({
      resource: mock<Resource>(),
      children: [
        { name: 'sub', path: '/a/sub', isFolder: true } as Resource,
        { name: 'file.txt', path: '/a/file.txt', isFolder: false } as Resource
      ]
    })

    await loadFolders(space, '/a')

    expect(mocks.$clientService.webdav.listFiles).toHaveBeenCalledWith(
      space,
      { path: '/a' },
      {
        depth: 1,
        davProperties: [
          DavProperty.FileId,
          DavProperty.FileParent,
          DavProperty.Name,
          DavProperty.ResourceType,
          DavProperty.Permissions
        ]
      }
    )
    expect(store.getFolders(key).map(({ name }) => name)).toEqual(['sub'])
    expect(store.getNode(key).isLoading).toBe(false)
  })
  it.each([
    { name: 'a reload', knownFolders: [folder('/a/old')] },
    { name: 'the first load', knownFolders: undefined }
  ])('loads again when the folders changed during $name, e.g. one got renamed', async (data) => {
    const { loadFolders, mocks, store } = getWrapper()
    const listings: ((result: ListFilesResult) => void)[] = []
    mocks.$clientService.webdav.listFiles.mockImplementation(
      () => new Promise((resolve) => listings.push(resolve))
    )
    if (data.knownFolders) {
      store.setFolders(key, data.knownFolders)
    }

    const loading = loadFolders(space, '/a')
    store.renameFolder(space, '/a/old', folder('/a/new'))
    listings[0]({ resource: mock<Resource>(), children: [folder('/a/old')] })
    await flushPromises()
    listings[1]({ resource: mock<Resource>(), children: [folder('/a/new')] })
    await loading

    expect(mocks.$clientService.webdav.listFiles).toHaveBeenCalledTimes(2)
    expect(store.getFolders(key).map(({ name }) => name)).toEqual(['new'])
  })
  it('does not load a folder again while it is loading, without reload', async () => {
    const { loadFolders, mocks } = getWrapper()
    mocks.$clientService.webdav.listFiles.mockResolvedValue({ resource: mock<Resource>() })

    await Promise.all([loadFolders(space, '/a'), loadFolders(space, '/a', { reload: false })])

    expect(mocks.$clientService.webdav.listFiles).toHaveBeenCalledOnce()
  })
  it('lets a reload win over an older load still in flight, e.g. after a change', async () => {
    const { loadFolders, mocks, store } = getWrapper()
    const listings: ((result: ListFilesResult) => void)[] = []
    mocks.$clientService.webdav.listFiles.mockImplementation(
      () => new Promise((resolve) => listings.push(resolve))
    )

    const loadings = [loadFolders(space, '/a'), loadFolders(space, '/a')]
    listings[1]({ resource: mock<Resource>(), children: [folder('/a/new')] })
    listings[0]({ resource: mock<Resource>(), children: [folder('/a/old')] })
    await Promise.all(loadings)

    expect(store.getFolders(key).map(({ name }) => name)).toEqual(['new'])
  })
  it('reloads known folders by default', async () => {
    const { loadFolders, mocks } = getWrapper()
    mocks.$clientService.webdav.listFiles.mockResolvedValue({ resource: mock<Resource>() })

    await loadFolders(space, '/a')
    await loadFolders(space, '/a')

    expect(mocks.$clientService.webdav.listFiles).toHaveBeenCalledTimes(2)
  })
  it('does not reload known folders without reload', async () => {
    const { loadFolders, mocks } = getWrapper()
    mocks.$clientService.webdav.listFiles.mockResolvedValue({ resource: mock<Resource>() })

    await loadFolders(space, '/a')
    await loadFolders(space, '/a', { reload: false })

    expect(mocks.$clientService.webdav.listFiles).toHaveBeenCalledOnce()
  })
  it('fills the node of the folder open in the main view from the resources instead of requesting it', async () => {
    const { loadFolders, mocks, store } = getWrapper({
      currentFolder: { id: 'space-1!a', storageId: space.id, path: '/a' } as Resource,
      resources: [{ name: 'sub', path: '/a/sub', isFolder: true } as Resource]
    })

    await loadFolders(space, '/a', { reload: false })

    expect(mocks.$clientService.webdav.listFiles).not.toHaveBeenCalled()
    expect(store.getNode(key)).toEqual({
      folders: [expect.objectContaining({ name: 'sub' })],
      isLoading: false
    })
  })
  it('requests the folder open in the main view while its resources are loading', async () => {
    const { loadFolders, mocks, resourcesStore } = getWrapper({
      currentFolder: { id: 'space-1!a', storageId: space.id, path: '/a' } as Resource
    })
    mocks.$clientService.webdav.listFiles.mockResolvedValue({ resource: mock<Resource>() })
    resourcesStore.startResourcesLoading()

    await loadFolders(space, '/a')

    expect(mocks.$clientService.webdav.listFiles).toHaveBeenCalledOnce()
  })
  it('is not stuck loading when the folder got opened in the main view meanwhile', async () => {
    const { loadFolders, mocks, store, resourcesStore } = getWrapper()
    let resolveListing: (result: ListFilesResult) => void
    mocks.$clientService.webdav.listFiles.mockReturnValue(
      new Promise((resolve) => {
        resolveListing = resolve
      })
    )

    const loading = loadFolders(space, '/a')
    resourcesStore.initResourceList({
      currentFolder: { id: 'space-1!a', storageId: space.id, path: '/a' } as Resource,
      resources: [{ name: 'sub', path: '/a/sub', isFolder: true } as Resource]
    })
    resolveListing({
      resource: mock<Resource>(),
      children: [{ name: 'sub', path: '/a/sub', isFolder: true } as Resource]
    })
    await loading

    expect(store.getNode(key)).toEqual({
      folders: [expect.objectContaining({ name: 'sub' })],
      isLoading: false
    })
  })
  it('collapses the node without rejecting if a background listing fails, only logging it', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { loadFolders, mocks, store } = getWrapper()
    store.setExpanded(key, true)
    mocks.$clientService.webdav.listFiles.mockRejectedValue(new Error('forbidden'))

    await expect(loadFolders(space, '/a')).resolves.toBeUndefined()

    expect(store.getNode(key).isLoading).toBe(false)
    expect(store.areFoldersKnown(key)).toBe(false)
    expect(store.isExpanded(key)).toBe(false)
    expect(consoleErrorSpy).toHaveBeenCalled()
    expect(useMessages().showErrorMessage).not.toHaveBeenCalled()
  })
  it('drops a folder that is gone and refreshes its parent, e.g. after a rename elsewhere', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { loadFolders, mocks, store } = getWrapper()
    const rootKey = getNavTreeNodeKey(space.id, '/')
    store.setFolders(rootKey, [folder('/a')])
    mocks.$clientService.webdav.listFiles.mockImplementation((_space, { path }) => {
      if (path === '/a') {
        return Promise.reject(new HttpError('not found', undefined, 404))
      }
      return Promise.resolve({ resource: mock<Resource>(), children: [folder('/a-renamed')] })
    })

    await loadFolders(space, '/a', { notifyOnFailure: true })
    await flushPromises()

    expect(store.getNode(key)).toBeUndefined()
    expect(store.getFolders(rootKey).map(({ name }) => name)).toEqual(['a-renamed'])
    expect(useMessages().showErrorMessage).toHaveBeenCalled()
  })
  it('tells about a failing listing the user asked for', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { loadFolders, mocks } = getWrapper()
    mocks.$clientService.webdav.listFiles.mockRejectedValue(new Error('forbidden'))

    await loadFolders(space, '/a', { notifyOnFailure: true })

    expect(useMessages().showErrorMessage).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Failed to load folders' })
    )
  })
  it('refreshes folders whose subfolders got loaded, a running load loads again', async () => {
    const { refreshFolder, mocks, store } = getWrapper()
    mocks.$clientService.webdav.listFiles.mockResolvedValue({ resource: mock<Resource>() })
    store.setFolders(key, [])
    store.setLoading(getNavTreeNodeKey(space.id, '/b'))

    refreshFolder(space, '/a')
    refreshFolder(space, '/b')
    refreshFolder(space, '/c')
    await flushPromises()

    const paths = mocks.$clientService.webdav.listFiles.mock.calls.map(([, { path }]) => path)
    expect(paths).toEqual(['/a'])
    expect(store.getNode(getNavTreeNodeKey(space.id, '/b')).isOutdated).toBe(true)
  })
  it('leaves vaults out of the subfolders', async () => {
    vi.mocked(getVaultClaim).mockImplementation((_registry, _space, path) => {
      return path === '/a/secret.vault' ? mock<VaultClaim>({ vaultRoot: path }) : null
    })
    const { loadFolders, mocks, store } = getWrapper()
    mocks.$clientService.webdav.listFiles.mockResolvedValue({
      resource: mock<Resource>(),
      children: [folder('/a/docs'), folder('/a/secret.vault')]
    })

    await loadFolders(space, '/a')

    expect(store.getNode(key).folders.map(({ path }) => path)).toEqual(['/a/docs'])
  })
  describe('permissions of a project space', () => {
    const projectSpace = { id: 'project-1', driveType: 'project' } as SpaceResource

    it('get loaded with its root, they tell whether resources can be dropped into the root', async () => {
      const { loadFolders, mocks } = getWrapper()
      mocks.$clientService.webdav.listFiles.mockResolvedValue({ resource: mock<Resource>() })
      const loadGraphPermissions = vi
        .spyOn(useSpacesStore(), 'loadGraphPermissions')
        .mockResolvedValue(undefined)

      await loadFolders(projectSpace, '/')

      expect(loadGraphPermissions).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ ids: ['project-1'] })
      )
    })
    it.each([
      { name: 'a folder below the root', loadedSpace: projectSpace, path: '/a' },
      { name: 'a personal space', loadedSpace: space, path: '/' }
    ])('do not get loaded for $name', async ({ loadedSpace, path }) => {
      const { loadFolders, mocks } = getWrapper()
      mocks.$clientService.webdav.listFiles.mockResolvedValue({ resource: mock<Resource>() })
      const loadGraphPermissions = vi.spyOn(useSpacesStore(), 'loadGraphPermissions')

      await loadFolders(loadedSpace, path)

      expect(loadGraphPermissions).not.toHaveBeenCalled()
    })
  })
  it('drops the result if the tree got forgotten in the meantime', async () => {
    const { loadFolders, mocks, store } = getWrapper()
    mocks.$clientService.webdav.listFiles.mockResolvedValue({
      resource: mock<Resource>(),
      children: [{ name: 'sub', path: '/a/sub', isFolder: true } as Resource]
    })

    const loading = loadFolders(space, '/a')
    store.removeFolder(space.id, '/a')
    await loading

    expect(store.getNode(key)).toBeUndefined()
  })
})

function getWrapper({
  currentFolder = undefined,
  resources = []
}: { currentFolder?: Resource; resources?: Resource[] } = {}) {
  const mocks = defaultComponentMocks({
    currentRoute: mock<RouteLocationNormalizedLoaded>({ name: 'files-spaces-generic' })
  })
  let loader: ReturnType<typeof useNavTreeLoader>
  let store: ReturnType<typeof useSidebarNavTreeStore>
  let resourcesStore: ReturnType<typeof useResourcesStore>
  getComposableWrapper(
    () => {
      loader = useNavTreeLoader()
      store = useSidebarNavTreeStore()
      resourcesStore = useResourcesStore()
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: {
        piniaOptions: { stubActions: false, resourcesStore: { currentFolder, resources } }
      }
    }
  )
  return { ...loader, mocks, store, resourcesStore }
}
