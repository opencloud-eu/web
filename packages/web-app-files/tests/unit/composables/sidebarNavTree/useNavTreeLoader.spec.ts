import { HttpError, Resource, SpaceResource } from '@opencloud-eu/web-client'
import { DavProperty, ListFilesResult } from '@opencloud-eu/web-client/webdav'
import {
  getVaultClaim,
  useConfigStore,
  useMessages,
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
import { folder, runRefreshes } from '../../__fixtures__/sidebarNavTree'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@opencloud-eu/web-pkg')>()),
  getVaultClaim: vi.fn(() => null)
}))

const space = { id: 'space-1' } as SpaceResource
const key = getNavTreeNodeKey(space.id, '/a')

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
    expect(store.isLoading(key)).toBe(false)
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
  it.each([
    { name: 'gone', children: [] },
    { name: 'replaced by another folder', children: [{ ...folder('/a/b'), id: 'other' }] }
  ])(
    'forgets what it knew below a folder that is $name, a new one at its path starts unknown',
    async ({ children }) => {
      const { loadFolders, mocks, store } = getWrapper()
      const keyOf = (path: string) => getNavTreeNodeKey(space.id, path)
      store.setFolders(key, [folder('/a/b'), folder('/a/bc')])
      store.setFolders(keyOf('/a/b'), [folder('/a/b/c')])
      store.setFolders(keyOf('/a/b/c'), [])
      store.setFolders(keyOf('/a/bc'), [])
      ;['/a/b', '/a/b/c', '/a/bc'].forEach((path) => store.setExpanded(keyOf(path), true))
      mocks.$clientService.webdav.listFiles.mockResolvedValue({
        resource: mock<Resource>(),
        children: [...children, folder('/a/bc')]
      })

      await loadFolders(space, '/a')

      for (const path of ['/a/b', '/a/b/c']) {
        expect(store.areFoldersKnown(keyOf(path))).toBe(false)
        expect(store.isExpanded(keyOf(path))).toBe(false)
      }
      expect(store.areFoldersKnown(keyOf('/a/bc'))).toBe(true)
      expect(store.isExpanded(keyOf('/a/bc'))).toBe(true)
    }
  )
  describe('queue', () => {
    function pendingListings(mocks: ReturnType<typeof getWrapper>['mocks']) {
      const listings: ((result: ListFilesResult) => void)[] = []
      mocks.$clientService.webdav.listFiles.mockImplementation(
        () => new Promise((resolve) => listings.push(resolve))
      )
      return listings
    }

    it('runs as many loads at once as configured for batch actions', async () => {
      const { loadFolders, mocks } = getWrapper({ concurrency: 2 })
      const listings = pendingListings(mocks)

      const loadings = ['/a', '/b', '/c'].map((path) => loadFolders(space, path))
      await flushPromises()
      expect(mocks.$clientService.webdav.listFiles).toHaveBeenCalledTimes(2)

      listings[0]({ resource: mock<Resource>() })
      await flushPromises()
      expect(mocks.$clientService.webdav.listFiles).toHaveBeenCalledTimes(3)
      listings.slice(1).forEach((resolve) => resolve({ resource: mock<Resource>() }))
      await Promise.all(loadings)
    })
    it('drops an aborted load before it requests anything, quietly and without a loading state', async () => {
      const { loadFolders, mocks, store } = getWrapper({ concurrency: 1 })
      const listings = pendingListings(mocks)
      store.setFolders(key, [folder('/a/known')])
      store.setExpanded(key, true)
      const abort = new AbortController()

      const running = loadFolders(space, '/other')
      const aborted = loadFolders(space, '/a', { notifyOnFailure: true, signal: abort.signal })
      await flushPromises()
      abort.abort()
      await aborted
      listings[0]({ resource: mock<Resource>() })
      await running

      const paths = mocks.$clientService.webdav.listFiles.mock.calls.map(([, { path }]) => path)
      expect(paths).toEqual(['/other'])
      expect(store.isLoading(key)).toBe(false)
      expect(store.isExpanded(key)).toBe(true)
      expect(store.getFolders(key).map(({ name }) => name)).toEqual(['known'])
      expect(useMessages().showErrorMessage).not.toHaveBeenCalled()
    })
    it('passes the signal on to a running request, aborting it ends the load quietly', async () => {
      const { loadFolders, mocks, store } = getWrapper()
      pendingListings(mocks)
      const abort = new AbortController()

      const loading = loadFolders(space, '/a', { notifyOnFailure: true, signal: abort.signal })
      await flushPromises()
      const [[, , { signal }]] = mocks.$clientService.webdav.listFiles.mock.calls
      expect(signal.aborted).toBe(false)
      abort.abort()
      await loading

      expect(signal.aborted).toBe(true)
      expect(store.isLoading(key)).toBe(false)
      expect(useMessages().showErrorMessage).not.toHaveBeenCalled()
    })
  })
  it('collapses the node without rejecting if a background listing fails, only logging it', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { loadFolders, mocks, store } = getWrapper()
    store.setExpanded(key, true)
    mocks.$clientService.webdav.listFiles.mockRejectedValue(new Error('forbidden'))

    await expect(loadFolders(space, '/a')).resolves.toBeUndefined()

    expect(store.isLoading(key)).toBe(false)
    expect(store.areFoldersKnown(key)).toBe(false)
    expect(store.isExpanded(key)).toBe(false)
    expect(consoleErrorSpy).toHaveBeenCalled()
    expect(useMessages().showErrorMessage).not.toHaveBeenCalled()
  })
  it('collapses a folder that is gone and refreshes its parent, e.g. after a rename elsewhere', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { loadFolders, mocks, store } = getWrapper()
    const rootKey = getNavTreeNodeKey(space.id, '/')
    store.setFolders(rootKey, [folder('/a')])
    store.setExpanded(key, true)
    mocks.$clientService.webdav.listFiles.mockImplementation((_space, { path }) => {
      if (path === '/a') {
        return Promise.reject(new HttpError('not found', undefined, 404))
      }
      return Promise.resolve({ resource: mock<Resource>(), children: [folder('/a-renamed')] })
    })

    await loadFolders(space, '/a', { notifyOnFailure: true })
    await runRefreshes()

    expect(store.isExpanded(key)).toBe(false)
    expect(store.isLoading(key)).toBe(false)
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
  describe('refreshFolder', () => {
    function getRefreshWrapper() {
      const wrapper = getWrapper()
      wrapper.mocks.$clientService.webdav.listFiles.mockResolvedValue({
        resource: mock<Resource>()
      })
      return wrapper
    }
    function listedPaths(mocks: ReturnType<typeof getWrapper>['mocks']) {
      return mocks.$clientService.webdav.listFiles.mock.calls.map(([, { path }]) => path)
    }

    it('refreshes folders whose subfolders got loaded or are loading, nothing else', async () => {
      const { refreshFolder, mocks, store } = getRefreshWrapper()
      store.setFolders(key, [])
      store.setLoading(getNavTreeNodeKey(space.id, '/b'))

      refreshFolder(space, '/a')
      refreshFolder(space, '/b')
      refreshFolder(space, '/c')
      await runRefreshes()

      expect(listedPaths(mocks)).toEqual(['/a', '/b'])
    })
    it('refreshes a folder once after a change that got reported several times', async () => {
      const { refreshFolder, mocks, store } = getRefreshWrapper()
      store.setFolders(key, [])

      // e.g. by the event of a rename and by the folder open in the main view
      refreshFolder(space, '/a')
      refreshFolder(space, '/a')
      expect(listedPaths(mocks)).toEqual([])
      await runRefreshes()

      expect(listedPaths(mocks)).toEqual(['/a'])
    })
    it('does not refresh a folder that started loading after the change, e.g. expanded by a drop', async () => {
      const { refreshFolder, loadFolders, mocks, store } = getRefreshWrapper()
      store.setFolders(key, [])

      refreshFolder(space, '/a')
      loadFolders(space, '/a')
      await runRefreshes()

      expect(listedPaths(mocks)).toEqual(['/a'])
    })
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

    expect(store.getFolders(key).map(({ path }) => path)).toEqual(['/a/docs'])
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
})

function getWrapper({ concurrency = 4 }: { concurrency?: number } = {}) {
  const mocks = defaultComponentMocks({
    currentRoute: mock<RouteLocationNormalizedLoaded>({ name: 'files-spaces-generic' })
  })
  let loader: ReturnType<typeof useNavTreeLoader>
  let store: ReturnType<typeof useSidebarNavTreeStore>
  getComposableWrapper(
    () => {
      useConfigStore().options.concurrentRequests.folderTree = concurrency
      loader = useNavTreeLoader()
      store = useSidebarNavTreeStore()
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: { piniaOptions: { stubActions: false } }
    }
  )
  return { ...loader, mocks, store }
}
