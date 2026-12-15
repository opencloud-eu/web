import { SpaceResource } from '@opencloud-eu/web-client'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { useSidebarNavTreeStore } from '../../../../src/composables/piniaStores'
import { useNavTreeExpand } from '../../../../src/composables/sidebarNavTree'
import { useNavTreeLoader } from '../../../../src/composables/sidebarNavTree/useNavTreeLoader'
import { getNavTreeNodeKey } from '../../../../src/helpers/sidebarNavTree'

vi.mock('../../../../src/composables/sidebarNavTree/useNavTreeLoader')

const space = { id: 'space-1' } as SpaceResource
const otherSpace = { id: 'space-2' } as SpaceResource
const key = (path: string, spaceId = space.id) => getNavTreeNodeKey(spaceId, path)

describe('useNavTreeExpand', () => {
  it('expands a folder and loads its subfolders, telling about a failure', () => {
    const { expandFolder, navTreeStore, loadFolders } = getWrapper()

    expandFolder(space, '/a')

    expect(navTreeStore.isExpanded(key('/a'))).toBe(true)
    expect(loadFolders).toHaveBeenCalledExactlyOnceWith(space, '/a', { notifyOnFailure: true })
  })
  it('does not load a folder again that is loading already, e.g. after a transfer into it', () => {
    const { expandFolder, navTreeStore, loadFolders } = getWrapper()
    navTreeStore.setLoading(key('/a'))

    expandFolder(space, '/a')

    expect(navTreeStore.isExpanded(key('/a'))).toBe(true)
    expect(loadFolders).not.toHaveBeenCalled()
  })
  it('reloads the remembered expanded folders that show up again below it', () => {
    const { expandFolder, navTreeStore, refreshFolder } = getWrapper()
    // visible again: expanded, with everything between it and the expanded folder expanded as well
    for (const path of ['/a/b', '/a/b/c']) {
      navTreeStore.setExpanded(key(path), true)
    }
    // hidden: its parent /a/x is collapsed
    navTreeStore.setExpanded(key('/a/x/y'), true)
    // not below the folder, or of another space
    navTreeStore.setExpanded(key('/other'), true)
    navTreeStore.setExpanded(key('/a/b', otherSpace.id), true)

    expandFolder(space, '/a')

    const refreshed = refreshFolder.mock.calls.map(([refreshedSpace, path]) => {
      return key(path, refreshedSpace.id)
    })
    expect(refreshed.sort()).toEqual([key('/a/b'), key('/a/b/c')])
  })
  it('leaves a folder below it alone that is loading already', () => {
    const { expandFolder, navTreeStore, refreshFolder } = getWrapper()
    navTreeStore.setExpanded(key('/a/b'), true)
    navTreeStore.setLoading(key('/a/b'))

    expandFolder(space, '/a')

    expect(refreshFolder).not.toHaveBeenCalled()
  })
})

function getWrapper() {
  const loadFolders = vi.fn()
  const refreshFolder = vi.fn()
  vi.mocked(useNavTreeLoader).mockReturnValue({
    loadFolders,
    refreshFolder,
    loadSpacePermissions: vi.fn()
  })
  const mocks = defaultComponentMocks()
  let instance: ReturnType<typeof useNavTreeExpand>
  let navTreeStore: ReturnType<typeof useSidebarNavTreeStore>
  getComposableWrapper(
    () => {
      navTreeStore = useSidebarNavTreeStore()
      instance = useNavTreeExpand()
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: { piniaOptions: { stubActions: false, resourcesStore: { resources: [] } } }
    }
  )
  return { ...instance, navTreeStore, loadFolders, refreshFolder }
}
