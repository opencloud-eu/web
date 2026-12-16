import { Resource, SpaceResource, urlJoin } from '@opencloud-eu/web-client'
import { getVaultClaim, useResourcesStore, useSpacesStore, VaultClaim } from '@opencloud-eu/web-pkg'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { mock } from 'vitest-mock-extended'
import { nextTick } from 'vue'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import { useSidebarNavTreeStore } from '../../../../src/composables/piniaStores'
import { getNavTreeNodeKey } from '../../../../src/helpers/sidebarNavTree'
import { folder } from '../../__fixtures__/sidebarNavTree'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@opencloud-eu/web-pkg')>()),
  getVaultClaim: vi.fn(() => null)
}))

const rootKey = getNavTreeNodeKey('space-1', '/')

describe('useSidebarNavTreeStore', () => {
  beforeEach(() => {
    vi.mocked(getVaultClaim).mockReturnValue(null)
  })

  describe('folders', () => {
    it('are unknown until they got loaded', () => {
      const { store } = getWrapper()
      expect(store.getFolders(rootKey)).toBeUndefined()
      expect(store.areFoldersKnown(rootKey)).toBe(false)
    })
    it('get sorted by name', () => {
      const { store } = getWrapper()
      store.setFolders(rootKey, [folder('/b'), folder('/a')])
      expect(store.getFolders(rootKey).map(({ name }) => name)).toEqual(['a', 'b'])
      expect(store.areFoldersKnown(rootKey)).toBe(true)
    })
    it('hide dot-folders if hidden files are not shown', () => {
      const { store } = getWrapper({ areHiddenFilesShown: false })
      store.setFolders(rootKey, [folder('/.hidden'), folder('/visible')])
      expect(store.getFolders(rootKey).map(({ name }) => name)).toEqual(['visible'])
    })
    it('show dot-folders if hidden files are shown', () => {
      const { store } = getWrapper({ areHiddenFilesShown: true })
      store.setFolders(rootKey, [folder('/.hidden'), folder('/visible')])
      expect(store.getFolders(rootKey).map(({ name }) => name)).toEqual(['.hidden', 'visible'])
    })
    it.each([
      { areHiddenFilesShown: false, folders: [], expected: false },
      { areHiddenFilesShown: false, folders: [folder('/.hidden')], expected: false },
      { areHiddenFilesShown: true, folders: [folder('/.hidden')], expected: true },
      { areHiddenFilesShown: false, folders: [folder('/visible')], expected: true }
    ])(
      'tell whether there are visible ones: $expected for $folders.length with hidden files shown $areHiddenFilesShown',
      ({ areHiddenFilesShown, folders, expected }) => {
        const { store } = getWrapper({ areHiddenFilesShown })
        expect(store.hasFolders(rootKey)).toBe(false)
        store.setFolders(rootKey, folders)
        expect(store.hasFolders(rootKey)).toBe(expected)
      }
    )
  })

  describe('current folder', () => {
    const currentFolder = { id: 'space-1!a', storageId: 'space-1', path: '/a' } as Resource
    const currentKey = getNavTreeNodeKey('space-1', '/a')

    it('takes the subfolders from the resources store, so they follow changes there', () => {
      const { store, resourcesStore } = getWrapper({
        currentFolder,
        resources: [folder('/a/child'), { name: 'file.txt', isFolder: false } as Resource]
      })
      store.setFolders(currentKey, [folder('/a/stale')])
      expect(store.getFolders(currentKey).map(({ name }) => name)).toEqual(['child'])
      expect(store.areFoldersKnown(currentKey)).toBe(true)

      resourcesStore.resources.push(folder('/a/created'))
      expect(store.getFolders(currentKey).map(({ name }) => name)).toEqual(['child', 'created'])
    })
    it('ignores the resources store outside of a space, e.g. in the trash bin', () => {
      const { store } = getWrapper({
        currentFolder,
        resources: [folder('/a/deleted')],
        routeName: 'files-trash-generic'
      })
      expect(store.getFolders(currentKey)).toBeUndefined()
    })
    it('leaves the node its own loaded folders, so they are shown again after leaving it', () => {
      const { store, resourcesStore } = getWrapper({
        currentFolder,
        resources: [folder('/a/child')]
      })
      store.setFolders(currentKey, [folder('/a/loaded')])

      resourcesStore.currentFolder = {
        id: 'space-1!root',
        storageId: 'space-1',
        path: '/'
      } as Resource

      expect(store.getNode(currentKey).folders.map(({ name }) => name)).toEqual(['loaded'])
      expect(store.getFolders(currentKey).map(({ name }) => name)).toEqual(['loaded'])
    })
  })

  describe('current location', () => {
    const space = { id: 'space-1', driveAlias: 'project/marketing' } as SpaceResource
    const otherSpace = { id: 'space-2', driveAlias: 'project/other' } as SpaceResource

    function getLocationWrapper(options: { routeName?: string; driveAliasAndItem: string }) {
      return getWrapper({ currentSpace: space, ...options }).store
    }

    it('is taken from the route', () => {
      const store = getLocationWrapper({ driveAliasAndItem: 'project/marketing/a/b' })
      expect(store.currentLocation).toEqual({ spaceId: space.id, path: '/a/b' })
    })
    it('is the space root for the space itself', () => {
      const store = getLocationWrapper({ driveAliasAndItem: 'project/marketing' })
      expect(store.currentLocation).toEqual({ spaceId: space.id, path: '/' })
    })
    it('is unknown outside of a space', () => {
      const store = getLocationWrapper({
        routeName: 'files-shares-with-me',
        driveAliasAndItem: 'project/marketing'
      })
      expect(store.currentLocation).toBeNull()
    })
    it('is unknown inside a vault, vaults stay out of the trees', () => {
      vi.mocked(getVaultClaim).mockImplementation((_registry, _space, path) => {
        return path.startsWith('/secret.vault')
          ? ({ vaultRoot: '/secret.vault' } as VaultClaim)
          : null
      })
      const inVault = getLocationWrapper({ driveAliasAndItem: 'project/marketing/secret.vault/a' })
      expect(inVault.currentLocation).toBeNull()
      expect(inVault.isCurrentLocation(space, '/secret.vault/a')).toBe(false)

      const outside = getLocationWrapper({ driveAliasAndItem: 'project/marketing/a' })
      expect(outside.currentLocation).toEqual({ spaceId: space.id, path: '/a' })
    })
    it('is unknown if the route does not belong to the current space', () => {
      const store = getLocationWrapper({ driveAliasAndItem: 'project/marketing-2/a' })
      expect(store.currentLocation).toBeNull()
    })
    it('tells whether a folder is the current location', () => {
      const store = getLocationWrapper({ driveAliasAndItem: 'project/marketing/a/b' })
      expect(store.isCurrentLocation(space, '/a/b')).toBe(true)
      expect(store.isCurrentLocation(space, '/a')).toBe(false)
      expect(store.isCurrentLocation(otherSpace, '/a/b')).toBe(false)
    })
  })

  describe('sync with the folder open in the main view', () => {
    const currentFolder = { id: 'space-1!x', storageId: 'space-1', path: '/x' } as Resource
    const currentKey = getNavTreeNodeKey('space-1', '/x')

    function folderNames(store: ReturnType<typeof getWrapper>['store'], key: string) {
      return store
        .getNode(key)
        .folders.map(({ name }) => name)
        .sort()
    }

    it('fills a node from the resources if it is the folder open in the main view', () => {
      const { store } = getWrapper({ currentFolder, resources: [folder('/x/created')] })

      expect(store.syncFromResources(currentKey)).toBe(true)
      expect(folderNames(store, currentKey)).toEqual(['created'])
      expect(store.isLoading(currentKey)).toBe(false)
    })
    it('does not fill other nodes from the resources', () => {
      const { store } = getWrapper({ currentFolder, resources: [folder('/x/created')] })
      expect(store.syncFromResources(rootKey)).toBe(false)
      expect(store.getNode(rootKey)).toBeUndefined()
    })
    it('does not fill a node from the resources while they are loading', () => {
      const { store, resourcesStore } = getWrapper({ currentFolder, resources: [] })
      resourcesStore.startResourcesLoading()
      expect(store.syncFromResources(currentKey)).toBe(false)
      expect(store.getNode(currentKey)).toBeUndefined()
    })
    it('does not create nodes for folders the tree never loaded', async () => {
      const { store, resourcesStore } = getWrapper({ currentFolder, resources: [] })
      resourcesStore.resources.push(folder('/x/sub'))
      await nextTick()
      expect(store.getNode(currentKey)).toBeUndefined()
    })
    it.each([
      {
        name: 'the list gets cleared before the next folder loads',
        navigate: (resourcesStore: ReturnType<typeof useResourcesStore>) => {
          resourcesStore.clearResourceList()
        }
      },
      {
        name: 'the resources get emptied while loading',
        navigate: (resourcesStore: ReturnType<typeof useResourcesStore>) => {
          resourcesStore.startResourcesLoading()
          resourcesStore.resources.splice(0)
        }
      }
    ])('never writes an empty list into the previous node when $name', async ({ navigate }) => {
      const { store, resourcesStore } = getWrapper({
        currentFolder,
        resources: [folder('/x/sub')]
      })
      store.setFolders(currentKey, [folder('/x/sub')])

      navigate(resourcesStore)
      await nextTick()
      resourcesStore.initResourceList({
        currentFolder: { id: 'space-1!y', storageId: 'space-1', path: '/y' } as Resource,
        resources: []
      })
      await nextTick()

      expect(folderNames(store, currentKey)).toEqual(['sub'])
    })
  })

  describe('vaults', () => {
    const currentFolder = { id: 'space-1!a', storageId: 'space-1', path: '/a' } as Resource
    const currentKey = getNavTreeNodeKey('space-1', '/a')

    function claimVault(vaultRoot: string) {
      vi.mocked(getVaultClaim).mockImplementation((_registry, _space, path) => {
        return path === vaultRoot || path.startsWith(`${vaultRoot}/`)
          ? ({ vaultRoot } as VaultClaim)
          : null
      })
    }

    it('leaves vaults out of the subfolders of the folder open in the main view', () => {
      claimVault('/a/secret.vault')
      const { store } = getWrapper({
        currentFolder,
        resources: [folder('/a/docs'), folder('/a/secret.vault')]
      })

      expect(store.getFolders(currentKey).map(({ name }) => name)).toEqual(['docs'])
      store.syncFromResources(currentKey)
      expect(store.getNode(currentKey).folders.map(({ name }) => name)).toEqual(['docs'])
    })
    it('knows nothing about a folder in a vault that is open in the main view', () => {
      claimVault('/a')
      const { store } = getWrapper({ currentFolder, resources: [folder('/a/clear')] })

      expect(store.getFolders(currentKey)).toBeUndefined()
      expect(store.syncFromResources(currentKey)).toBe(false)
      expect(store.getNode(currentKey)).toBeUndefined()
    })
  })

  describe('received shares', () => {
    // the root of a received share and its folders carry the storage id and path of the owner's space
    const shareRoot = {
      id: 'space-1!share',
      storageId: 'space-1',
      path: '/',
      remoteItemId: 'share-id'
    } as Resource
    const shareSubfolder = {
      id: 'space-1!share-a',
      storageId: 'space-1',
      path: '/a',
      remoteItemId: 'share-id'
    } as Resource

    it.each([
      { name: 'the share root', currentFolder: shareRoot },
      { name: 'a folder in the share', currentFolder: shareSubfolder }
    ])(
      'never shows or writes folders of $name in the nodes of the owner space',
      async ({ currentFolder }) => {
        const key = getNavTreeNodeKey('space-1', currentFolder.path)
        const { store, resourcesStore } = getWrapper({
          currentFolder,
          resources: [folder(urlJoin(currentFolder.path, 'shared'))]
        })
        store.setFolders(key, [folder(urlJoin(currentFolder.path, 'real'))])

        resourcesStore.resources.push(folder(urlJoin(currentFolder.path, 'shared-created')))
        await nextTick()
        expect(store.getFolders(key).map(({ name }) => name)).toEqual(['real'])
        expect(store.syncFromResources(key)).toBe(false)

        resourcesStore.clearResourceList()
        await nextTick()
        expect(store.getNode(key).folders.map(({ name }) => name)).toEqual(['real'])
      }
    )
  })

  describe('loading state', () => {
    it('keeps the known folders while reloading', () => {
      const { store } = getWrapper()
      store.setFolders(rootKey, [folder('/a')])
      store.setLoading(rootKey)
      expect(store.isLoading(rootKey)).toBe(true)
      expect(store.getFolders(rootKey).map(({ name }) => name)).toEqual(['a'])
    })
    it('stops loading a failed node and collapses it, so the next expand retries', () => {
      const { store } = getWrapper()
      store.setExpanded(rootKey, true)
      store.setLoading(rootKey)
      store.setFailed(rootKey)
      expect(store.isLoading(rootKey)).toBe(false)
      expect(store.isExpanded(rootKey)).toBe(false)
    })
  })

  describe('folders loaded ahead of being shown', () => {
    const key = (path: string) => getNavTreeNodeKey('space-1', path)

    it('count as loaded for showing them once', () => {
      const { store } = getWrapper()
      store.setLoadedAhead([key('/a')])

      expect(store.takeLoadedAhead(key('/a'))).toBe(true)
      expect(store.takeLoadedAhead(key('/a'))).toBe(false)
      expect(store.takeLoadedAhead(key('/b'))).toBe(false)
    })
    it('do not count any more after a folder above them collapsed', () => {
      const { store } = getWrapper()
      store.setLoadedAhead([key('/a'), key('/a/b'), key('/ab')])
      store.setExpanded(key('/a'), false)

      expect(store.takeLoadedAhead(key('/a'))).toBe(false)
      expect(store.takeLoadedAhead(key('/a/b'))).toBe(false)
      expect(store.takeLoadedAhead(key('/ab'))).toBe(true)
    })
    it('do not count any more after loading a folder above them failed', () => {
      const { store } = getWrapper()
      store.setLoadedAhead([rootKey, key('/a'), key('/a/b')])
      store.setFailed(key('/a'))

      expect(store.takeLoadedAhead(key('/a'))).toBe(false)
      expect(store.takeLoadedAhead(key('/a/b'))).toBe(false)
      expect(store.takeLoadedAhead(rootKey)).toBe(true)
    })
  })
  describe('removeFolder', () => {
    it('forgets a folder and everything below it, nothing else', () => {
      const { store } = getWrapper()
      const keep = ['/', '/a-b', '/b'].map((path) => getNavTreeNodeKey('space-1', path))
      const remove = ['/a', '/a/sub', '/a/sub/deeper'].map((path) =>
        getNavTreeNodeKey('space-1', path)
      )
      const otherSpace = getNavTreeNodeKey('space-2', '/a')
      ;[...keep, ...remove, otherSpace].forEach((key) => {
        store.setFolders(key, [])
        store.setExpanded(key, true)
      })

      store.removeFolder('space-1', '/a')

      expect(Object.keys(store.nodes).sort()).toEqual([...keep, otherSpace].sort())
      expect([...store.expandedKeys].sort()).toEqual([...keep, otherSpace].sort())
    })
    it('removes the folder from the list of its loaded parent', () => {
      const { store } = getWrapper()
      const parentKey = getNavTreeNodeKey('space-1', '/parent')
      store.setFolders(parentKey, [folder('/parent/a'), folder('/parent/b')])

      store.removeFolder('space-1', '/parent/a')

      expect(store.getNode(parentKey).folders.map(({ name }) => name)).toEqual(['b'])
    })
  })

  describe('forgetFolder', () => {
    it('forgets a whole space for its root, nothing of other spaces', () => {
      const { store } = getWrapper()
      const otherSpace = getNavTreeNodeKey('space-2', '/a')
      ;['/', '/a', '/a/b'].forEach((path) => {
        store.setFolders(getNavTreeNodeKey('space-1', path), [])
        store.setExpanded(getNavTreeNodeKey('space-1', path), true)
      })
      store.setFolders(otherSpace, [])

      store.forgetFolder('space-1', '/')

      expect(Object.keys(store.nodes)).toEqual([otherSpace])
      expect([...store.expandedKeys]).toEqual([])
    })
    it('keeps the folder in the list of its parent', () => {
      const { store } = getWrapper()
      store.setFolders(rootKey, [folder('/a')])
      store.setFolders(getNavTreeNodeKey('space-1', '/a'), [])

      store.forgetFolder('space-1', '/a')

      expect(store.getNode(rootKey).folders.map(({ name }) => name)).toEqual(['a'])
      expect(store.getNode(getNavTreeNodeKey('space-1', '/a'))).toBeUndefined()
    })
  })

  describe('renameFolder', () => {
    const space = { id: 'space-1', webDavPath: '/spaces/space-1' } as SpaceResource

    it('moves what is known about a folder and below it to the new path, still expanded', () => {
      const { store } = getWrapper()
      const keep = ['/', '/a-b', '/b'].map((path) => getNavTreeNodeKey('space-1', path))
      const otherSpace = getNavTreeNodeKey('space-2', '/a')
      ;[...keep, otherSpace].forEach((key) => store.setFolders(key, []))
      store.setFolders(getNavTreeNodeKey('space-1', '/a'), [folder('/a/sub')])
      store.setFolders(getNavTreeNodeKey('space-1', '/a/sub'), [folder('/a/sub/deeper')])
      store.setFolders(getNavTreeNodeKey('space-1', '/c/stale'), [])
      ;['/a', '/a/sub', '/c/stale'].forEach((path) => {
        store.setExpanded(getNavTreeNodeKey('space-1', path), true)
      })

      store.renameFolder(space, '/a', folder('/c'))

      const moved = ['/c', '/c/sub'].map((path) => getNavTreeNodeKey('space-1', path))
      expect(Object.keys(store.nodes).sort()).toEqual([...keep, otherSpace, ...moved].sort())
      expect([...store.expandedKeys]).toEqual(moved)
      const [sub] = store.getNode(moved[0]).folders
      expect(sub).toMatchObject({
        name: 'sub',
        path: '/c/sub',
        webDavPath: '/spaces/space-1/c/sub'
      })
      expect(store.getNode(moved[1]).folders.map(({ path }) => path)).toEqual(['/c/sub/deeper'])
    })
    it('forgets and collapses moved nodes whose first load was in flight', () => {
      const { store } = getWrapper()
      store.setLoading(getNavTreeNodeKey('space-1', '/x'))
      store.setFolders(getNavTreeNodeKey('space-1', '/a'), [folder('/a/sub')])
      store.setLoading(getNavTreeNodeKey('space-1', '/a/sub'))
      ;['/x', '/a', '/a/sub'].forEach((path) => {
        store.setExpanded(getNavTreeNodeKey('space-1', path), true)
      })

      store.renameFolder(space, '/x', folder('/y'))
      store.renameFolder(space, '/a', folder('/c'))

      const c = getNavTreeNodeKey('space-1', '/c')
      expect(Object.keys(store.nodes)).toEqual([c])
      expect(store.isLoading(c)).toBe(false)
      expect([...store.expandedKeys]).toEqual([c])
    })
    it('changes nothing below the old or new path when nothing is known there', () => {
      const { store } = getWrapper()
      store.setFolders(getNavTreeNodeKey('space-1', '/parent'), [folder('/parent/a')])
      store.setExpanded(getNavTreeNodeKey('space-1', '/parent'), true)
      const { nodes, expandedKeys } = store

      store.renameFolder(space, '/parent/a', folder('/parent/c'))

      expect(store.nodes).toBe(nodes)
      expect(store.expandedKeys).toBe(expandedKeys)
    })
    it('shows the new name in the list of the loaded parent', () => {
      const { store } = getWrapper()
      const parentKey = getNavTreeNodeKey('space-1', '/parent')
      store.setFolders(parentKey, [folder('/parent/a'), folder('/parent/b')])

      store.renameFolder(space, '/parent/a', folder('/parent/c'))

      expect(store.getNode(parentKey).folders.map(({ name }) => name)).toEqual(['b', 'c'])
    })
    it('lists a folder once that got renamed in the folder open in the main view', () => {
      const currentFolder = {
        id: 'space-1!parent',
        storageId: 'space-1',
        path: '/parent'
      } as Resource
      const a = folder('/parent/a')
      const { store, resourcesStore } = getWrapper({
        currentFolder,
        resources: [a, folder('/parent/b')]
      })
      const parentKey = getNavTreeNodeKey('space-1', '/parent')
      store.syncFromResources(parentKey)

      // like the rename action: the list updates its resource in place, then the rename gets reported
      const renamed = { ...a, name: 'c', path: '/parent/c' } as Resource
      resourcesStore.upsertResource(renamed)
      store.renameFolder(space, '/parent/a', renamed)

      expect(store.getNode(parentKey).folders.map(({ name }) => name)).toEqual(['b', 'c'])
    })
  })

  describe('spaces that are gone', () => {
    const project = { id: 'space-1', driveType: 'project', disabled: false } as SpaceResource
    const otherProject = { id: 'space-2', driveType: 'project', disabled: false } as SpaceResource

    function fillBoth(store: ReturnType<typeof getWrapper>['store']) {
      const otherKey = getNavTreeNodeKey('space-2', '/')
      store.setFolders(rootKey, [folder('/a')])
      store.setExpanded(getNavTreeNodeKey('space-1', '/a'), true)
      store.setFolders(otherKey, [folder('/b')])
      store.setExpanded(otherKey, true)
      return otherKey
    }

    it.each([
      { name: 'removed', change: (spaces: SpaceResource[]) => spaces.slice(1) },
      {
        name: 'disabled',
        change: (spaces: SpaceResource[]) => [{ ...spaces[0], disabled: true }, spaces[1]]
      }
    ])('get forgotten when they got $name', async ({ change }) => {
      const { store, spacesStore } = getWrapper({ spaces: [project, otherProject] })
      const otherKey = fillBoth(store)

      spacesStore.spaces = change(spacesStore.spaces) as SpaceResource[]
      await nextTick()

      expect(store.getNode(rootKey)).toBeUndefined()
      expect([...store.expandedKeys]).toEqual([otherKey])
      expect(store.getNode(otherKey)).toBeDefined()
    })
    it('are kept while the spaces are loading', async () => {
      const { store, spacesStore } = getWrapper({
        spaces: [project, otherProject],
        spacesInitialized: false
      })
      fillBoth(store)

      spacesStore.spaces = []
      await nextTick()

      expect(store.getNode(rootKey)).toBeDefined()
    })
  })
})

function getWrapper({
  currentFolder = undefined,
  resources = [],
  areHiddenFilesShown = true,
  routeName = 'files-spaces-generic',
  driveAliasAndItem = undefined,
  spaces = [],
  currentSpace = undefined,
  spacesInitialized = true
}: {
  currentFolder?: Resource
  resources?: Resource[]
  areHiddenFilesShown?: boolean
  routeName?: string
  driveAliasAndItem?: string
  spaces?: SpaceResource[]
  currentSpace?: SpaceResource
  spacesInitialized?: boolean
} = {}) {
  const mocks = defaultComponentMocks({
    currentRoute: mock<RouteLocationNormalizedLoaded>({
      name: routeName,
      params: { driveAliasAndItem }
    })
  })
  let store: ReturnType<typeof useSidebarNavTreeStore>
  let resourcesStore: ReturnType<typeof useResourcesStore>
  let spacesStore: ReturnType<typeof useSpacesStore>
  getComposableWrapper(
    () => {
      store = useSidebarNavTreeStore()
      resourcesStore = useResourcesStore()
      spacesStore = useSpacesStore()
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: {
        piniaOptions: {
          stubActions: false,
          resourcesStore: { currentFolder, resources, areHiddenFilesShown },
          spacesState: { spaces, currentSpace, spacesInitialized }
        }
      }
    }
  )
  return { store, resourcesStore, spacesStore }
}
