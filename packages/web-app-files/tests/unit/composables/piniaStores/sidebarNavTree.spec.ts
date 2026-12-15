import { SpaceResource } from '@opencloud-eu/web-client'
import { getVaultClaim, VaultClaim } from '@opencloud-eu/web-pkg'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { mock } from 'vitest-mock-extended'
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
    it('stops loading an aborted node, keeping its folders and its expanded state', () => {
      const { store } = getWrapper()
      store.setFolders(rootKey, [folder('/a')])
      store.setExpanded(rootKey, true)
      store.setLoading(rootKey)
      store.stopLoading(rootKey)
      expect(store.isLoading(rootKey)).toBe(false)
      expect(store.isExpanded(rootKey)).toBe(true)
      expect(store.getFolders(rootKey).map(({ name }) => name)).toEqual(['a'])
    })
    it('lets the latest load of a node win', () => {
      const { store } = getWrapper()
      const first = store.setLoading(rootKey)
      const second = store.setLoading(rootKey)
      expect(store.isLatestLoad(rootKey, first)).toBe(false)
      expect(store.isLatestLoad(rootKey, second)).toBe(true)
    })
  })
})

function getWrapper({
  areHiddenFilesShown = true,
  routeName = 'files-spaces-generic',
  driveAliasAndItem = undefined,
  currentSpace = undefined
}: {
  areHiddenFilesShown?: boolean
  routeName?: string
  driveAliasAndItem?: string
  currentSpace?: SpaceResource
} = {}) {
  const mocks = defaultComponentMocks({
    currentRoute: mock<RouteLocationNormalizedLoaded>({
      name: routeName,
      params: { driveAliasAndItem }
    })
  })
  let store: ReturnType<typeof useSidebarNavTreeStore>
  getComposableWrapper(
    () => {
      store = useSidebarNavTreeStore()
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: {
        piniaOptions: {
          stubActions: false,
          resourcesStore: { areHiddenFilesShown },
          spacesState: { currentSpace }
        }
      }
    }
  )
  return { store }
}
