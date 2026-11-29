import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  eventBus,
  publishTransferFinished,
  ResourcesChangedEvent,
  resourcesChangedEventTopic,
  TransferData,
  TransferFinishedEvent,
  transferFinishedEventTopic,
  TransferType
} from '@opencloud-eu/web-pkg'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { useNavTreeSync } from '../../../../src/composables/sidebarNavTree'
import { useNavTreeLoader } from '../../../../src/composables/sidebarNavTree/useNavTreeLoader'
import { useSidebarNavTreeStore } from '../../../../src/composables/piniaStores'
import { getNavTreeNodeKey } from '../../../../src/helpers/sidebarNavTree'

vi.mock('../../../../src/composables/sidebarNavTree/useNavTreeLoader')

const space = { id: 'space-1', webDavPath: '/spaces/space-1' } as SpaceResource
const otherSpace = { id: 'space-2' } as SpaceResource
const key = (path: string) => getNavTreeNodeKey(space.id, path)

function folder(path: string) {
  return { id: `space-1!${path}`, name: path.split('/').pop(), path, isFolder: true } as Resource
}

function file(path: string) {
  return { ...folder(path), isFolder: false, type: 'file' } as Resource
}

function transfer(
  resource: Resource,
  {
    targetFolder = folder('/B'),
    targetSpace = space,
    transferType = TransferType.MOVE,
    overwrite = false
  }: {
    targetFolder?: Resource
    targetSpace?: SpaceResource
    transferType?: TransferType
    overwrite?: boolean
  } = {}
): TransferData {
  return {
    resource,
    sourceSpace: space,
    targetSpace,
    targetFolder,
    path: `${targetFolder.path}/${resource.name}`,
    overwrite,
    transferType
  }
}

// subscriptions on the global event bus, removed even when a test fails
const unsubscribes: (() => void)[] = []

describe('useNavTreeSync', () => {
  afterEach(() => {
    unsubscribes.splice(0).forEach((unsubscribe) => unsubscribe())
  })

  describe('own changes', () => {
    describe('renamed', () => {
      it('shows the new name in the parent and keeps what is known below it, without loading', () => {
        const { syncChange, navTreeStore, loadFolders } = getWrapper()
        navTreeStore.setFolders(key('/A'), [folder('/A/F'), folder('/A/G')])
        navTreeStore.setFolders(key('/A/F'), [folder('/A/F/x')])
        navTreeStore.setFolders(key('/A/F/x'), [])
        navTreeStore.setExpanded(key('/A/F/x'), true)

        syncChange({
          kind: 'renamed',
          space,
          resource: folder('/A/renamed'),
          oldPath: '/A/F'
        })

        expect(navTreeStore.getFolders(key('/A')).map(({ path }) => path)).toEqual([
          '/A/G',
          '/A/renamed'
        ])
        expect(navTreeStore.getNode(key('/A/F'))).toBeUndefined()
        expect(navTreeStore.getFolders(key('/A/renamed')).map(({ path }) => path)).toEqual([
          '/A/renamed/x'
        ])
        expect([...navTreeStore.expandedKeys]).toEqual([key('/A/renamed/x')])
        expect(loadFolders).not.toHaveBeenCalled()
      })
      it('ignores files', () => {
        const { syncChange, navTreeStore } = getWrapper()
        navTreeStore.setFolders(key('/A'), [folder('/A/F')])
        syncChange({ kind: 'renamed', space, resource: file('/A/b.txt'), oldPath: '/A/a.txt' })
        expect(navTreeStore.getFolders(key('/A')).map(({ path }) => path)).toEqual(['/A/F'])
      })
    })

    it('removes deleted folders, e.g. deleted out of search results', () => {
      const { syncChange, navTreeStore } = getWrapper()
      navTreeStore.setFolders(key('/A'), [folder('/A/F'), folder('/A/G')])

      syncChange({ kind: 'deleted', space, resources: [folder('/A/F'), file('/A/G.txt')] })

      expect(navTreeStore.getFolders(key('/A')).map(({ path }) => path)).toEqual(['/A/G'])
    })

    describe('locked', () => {
      it.each([
        { name: 'a vault folder', vaultRoot: '/A/Secret.vault', other: '/A' },
        { name: 'a space that is a vault', vaultRoot: '/', other: undefined }
      ])('forgets the clear-text subfolders of $name and makes it a locked end node', (data) => {
        const { syncChange, navTreeStore, loadFolders } = getWrapper()
        const { vaultRoot, other } = data
        const below = `${vaultRoot === '/' ? '' : vaultRoot}/clear`
        navTreeStore.setFolders(key(vaultRoot), [folder(below)])
        navTreeStore.setFolders(key(below), [])
        navTreeStore.setExpanded(key(vaultRoot), true)
        navTreeStore.setExpanded(key(below), true)
        if (other) {
          navTreeStore.setFolders(key(other), [folder(vaultRoot)])
        }

        syncChange({ kind: 'locked', space, vaultRoot })

        expect(navTreeStore.getNode(key(vaultRoot))).toEqual({
          folders: [],
          isLoading: false,
          isLocked: true
        })
        expect(navTreeStore.getNode(key(below))).toBeUndefined()
        expect([...navTreeStore.expandedKeys]).toEqual([])
        if (other) {
          expect(navTreeStore.getFolders(key(other))).toHaveLength(1)
        }
        expect(loadFolders).not.toHaveBeenCalled()
      })
    })

    describe('restored', () => {
      it('refreshes the parent of a folder restored from the trash', () => {
        const { syncChange, refreshFolder } = getWrapper()

        syncChange({ kind: 'restored', space, resources: [folder('/A/F')], createdFolderPaths: [] })

        expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, '/A')
      })
      it('forgets what was known at the path of a restored folder, e.g. one it replaced', () => {
        const { syncChange, navTreeStore, refreshFolder } = getWrapper()
        navTreeStore.setFolders(key('/A/F'), [folder('/A/F/stale')])
        navTreeStore.setExpanded(key('/A/F'), true)

        syncChange({ kind: 'restored', space, resources: [folder('/A/F')], createdFolderPaths: [] })

        expect(navTreeStore.getNode(key('/A/F'))).toBeUndefined()
        expect([...navTreeStore.expandedKeys]).toEqual([])
        expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, '/A')
      })
      it('refreshes the parent of a missing folder that got created again', () => {
        const { syncChange, refreshFolder } = getWrapper()

        syncChange({
          kind: 'restored',
          space,
          resources: [file('/A/b.txt')],
          createdFolderPaths: ['/A']
        })

        expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, '/')
      })
      it('refreshes every folder above a created one, the ones above it might have been created as well', () => {
        const { syncChange, refreshFolder } = getWrapper()

        syncChange({
          kind: 'restored',
          space,
          resources: [folder('/A/B/C/F')],
          createdFolderPaths: ['/A/B/C']
        })

        const refreshed = refreshFolder.mock.calls.map(([, path]) => path).sort()
        expect(refreshed).toEqual(['/', '/A', '/A/B', '/A/B/C'])
      })
    })

    it('follows the reported changes', () => {
      const { subscribe, navTreeStore } = getWrapper()
      navTreeStore.setFolders(key('/A'), [folder('/A/F')])
      unsubscribes.push(subscribe())

      eventBus.publish(resourcesChangedEventTopic, {
        kind: 'deleted',
        space,
        resources: [folder('/A/F')]
      } satisfies ResourcesChangedEvent)

      expect(navTreeStore.getFolders(key('/A'))).toEqual([])
    })
  })

  describe('transfers', () => {
    it('removes a moved folder from its old parent, which is no folder open in the main view', () => {
      const { syncTransfer, navTreeStore } = getWrapper()
      const parentKey = getNavTreeNodeKey(space.id, '/A')
      navTreeStore.setFolders(parentKey, [folder('/A/F'), folder('/A/G')])
      const moved = folder('/A/F')

      syncTransfer({ transferData: [transfer(moved)], successful: [{ ...moved, path: '/B/F' }] })

      expect(navTreeStore.getFolders(parentKey).map(({ path }) => path)).toEqual(['/A/G'])
    })
    it('forgets the nodes of a moved folder and everything below it', () => {
      const { syncTransfer, navTreeStore } = getWrapper()
      const moved = folder('/A/F')
      navTreeStore.setFolders(getNavTreeNodeKey(space.id, '/A/F'), [folder('/A/F/x')])
      navTreeStore.setExpanded(getNavTreeNodeKey(space.id, '/A/F/x'), true)

      syncTransfer({ transferData: [transfer(moved)], successful: [{ ...moved, path: '/B/F' }] })

      expect(navTreeStore.getNode(getNavTreeNodeKey(space.id, '/A/F'))).toBeUndefined()
      expect([...navTreeStore.expandedKeys]).toEqual([])
    })
    it('keeps folders that failed to move', () => {
      const { syncTransfer, navTreeStore } = getWrapper()
      const parentKey = getNavTreeNodeKey(space.id, '/A')
      navTreeStore.setFolders(parentKey, [folder('/A/F'), folder('/A/G')])

      syncTransfer({
        transferData: [transfer(folder('/A/F')), transfer(folder('/A/G'))],
        successful: [{ ...folder('/A/G'), path: '/B/G' }]
      })

      expect(navTreeStore.getFolders(parentKey).map(({ path }) => path)).toEqual(['/A/F'])
    })
    it('keeps copied folders, e.g. pasted after copying them', () => {
      const { syncTransfer, navTreeStore } = getWrapper()
      const parentKey = getNavTreeNodeKey(space.id, '/A')
      navTreeStore.setFolders(parentKey, [folder('/A/F')])

      syncTransfer({
        transferData: [transfer(folder('/A/F'), { transferType: TransferType.COPY })],
        // copies get new ids
        successful: [{ ...folder('/B/F'), id: 'copy' }]
      })

      expect(navTreeStore.getFolders(parentKey).map(({ path }) => path)).toEqual(['/A/F'])
    })
    it('refreshes the targets, e.g. after copying into another space via the location picker', () => {
      const { syncTransfer, refreshFolder } = getWrapper()

      syncTransfer({
        transferData: [
          transfer(folder('/A/F'), { targetSpace: otherSpace, transferType: TransferType.COPY }),
          transfer(folder('/A/G'), { targetSpace: otherSpace, transferType: TransferType.COPY })
        ],
        successful: [folder('/B/F'), folder('/B/G')]
      })

      expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(otherSpace, '/B')
    })
    describe('targets of tree drops', () => {
      function fillTarget(navTreeStore: ReturnType<typeof getWrapper>['navTreeStore']) {
        navTreeStore.setFolders(getNavTreeNodeKey(space.id, '/B'), [folder('/B/x')])
        navTreeStore.setFolders(getNavTreeNodeKey(space.id, '/B/x'), [])
        navTreeStore.setExpanded(getNavTreeNodeKey(space.id, '/B/x'), true)
        navTreeStore.requestExpandAfterTransfer(getNavTreeNodeKey(space.id, '/B'))
      }

      it('expands a collapsed one like a click, reloading its remembered expanded folders', () => {
        const { syncTransfer, navTreeStore, loadFolders, refreshFolder } = getWrapper()
        fillTarget(navTreeStore)

        syncTransfer({ transferData: [transfer(folder('/A/F'))], successful: [folder('/A/F')] })

        expect(navTreeStore.isExpanded(getNavTreeNodeKey(space.id, '/B'))).toBe(true)
        expect(loadFolders).toHaveBeenCalledExactlyOnceWith(space, '/B', { notifyOnFailure: true })
        expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, '/B/x')
      })
      it('only reloads an expanded one', () => {
        const { syncTransfer, navTreeStore, loadFolders, refreshFolder } = getWrapper()
        fillTarget(navTreeStore)
        navTreeStore.setExpanded(getNavTreeNodeKey(space.id, '/B'), true)

        syncTransfer({ transferData: [transfer(folder('/A/F'))], successful: [folder('/A/F')] })

        expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, '/B')
        expect(loadFolders).not.toHaveBeenCalled()
      })
      it('expands them only once, not on later transfers into them', () => {
        const { syncTransfer, navTreeStore } = getWrapper()
        fillTarget(navTreeStore)
        syncTransfer({ transferData: [transfer(folder('/A/F'))], successful: [folder('/A/F')] })
        navTreeStore.setExpanded(getNavTreeNodeKey(space.id, '/B'), false)

        syncTransfer({ transferData: [transfer(folder('/A/G'))], successful: [folder('/A/G')] })

        expect(navTreeStore.isExpanded(getNavTreeNodeKey(space.id, '/B'))).toBe(false)
      })
    })
    it.each([
      {
        name: 'a tree drop or files view drop',
        transferType: TransferType.MOVE,
        successful: [folder('/A/F')]
      },
      {
        name: 'a paste of copied folders',
        transferType: TransferType.COPY,
        // copies get new ids
        successful: [{ ...folder('/B/F'), id: 'copy' }]
      }
    ])(
      'forgets a folder replaced by $name and what is below it',
      ({ transferType, successful }) => {
        const { syncTransfer, navTreeStore, refreshFolder } = getWrapper()
        navTreeStore.setFolders(getNavTreeNodeKey(space.id, '/B'), [folder('/B/F')])
        navTreeStore.setFolders(getNavTreeNodeKey(space.id, '/B/F'), [folder('/B/F/old')])
        navTreeStore.setExpanded(getNavTreeNodeKey(space.id, '/B'), true)
        navTreeStore.setExpanded(getNavTreeNodeKey(space.id, '/B/F'), true)

        syncTransfer({
          transferData: [transfer(folder('/A/F'), { transferType, overwrite: true })],
          successful
        })

        expect(navTreeStore.getNode(getNavTreeNodeKey(space.id, '/B/F'))).toBeUndefined()
        expect([...navTreeStore.expandedKeys]).toEqual([getNavTreeNodeKey(space.id, '/B')])
        // the reload of the target lists it again
        expect(navTreeStore.getFolders(getNavTreeNodeKey(space.id, '/B'))).toHaveLength(1)
        expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, '/B')
      }
    )
    it('keeps a folder whose replacement failed, e.g. because it is locked', () => {
      const { syncTransfer, navTreeStore } = getWrapper()
      navTreeStore.setFolders(getNavTreeNodeKey(space.id, '/B/F'), [folder('/B/F/x')])
      navTreeStore.setExpanded(getNavTreeNodeKey(space.id, '/B/F'), true)

      syncTransfer({
        transferData: [transfer(folder('/A/F'), { overwrite: true }), transfer(folder('/A/G'))],
        successful: [folder('/A/G')]
      })

      expect(navTreeStore.getNode(getNavTreeNodeKey(space.id, '/B/F'))).toBeDefined()
      expect([...navTreeStore.expandedKeys]).toEqual([getNavTreeNodeKey(space.id, '/B/F')])
    })
    it('does not leave the expand request of a failing tree update for the next transfer', () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { syncTransfer, subscribe, navTreeStore } = getWrapper()
      const removeFolder = vi.spyOn(navTreeStore, 'removeFolder').mockImplementation(() => {
        throw new Error('tree')
      })
      navTreeStore.requestExpandAfterTransfer(getNavTreeNodeKey(space.id, '/B'))
      unsubscribes.push(subscribe())
      const moved = folder('/A/F')
      publishTransferFinished({ transferData: [transfer(moved)], successful: [moved] })
      removeFolder.mockRestore()

      syncTransfer({ transferData: [transfer(folder('/A/G'))], successful: [folder('/A/G')] })

      expect(navTreeStore.isExpanded(getNavTreeNodeKey(space.id, '/B'))).toBe(false)
    })
    it('follows every finished transfer, e.g. a clipboard paste of cut folders', () => {
      const { subscribe, navTreeStore } = getWrapper()
      const parentKey = getNavTreeNodeKey(space.id, '/A')
      navTreeStore.setFolders(parentKey, [folder('/A/F'), folder('/A/G')])
      unsubscribes.push(subscribe())
      const moved = folder('/A/F')

      eventBus.publish(transferFinishedEventTopic, {
        transferData: [transfer(moved)],
        successful: [{ ...moved, path: '/B/F' }]
      } satisfies TransferFinishedEvent)

      expect(navTreeStore.getFolders(parentKey).map(({ path }) => path)).toEqual(['/A/G'])
    })
  })
})

function getWrapper() {
  const loadFolders = vi.fn()
  const refreshFolder = vi.fn()
  vi.mocked(useNavTreeLoader).mockReturnValue({ loadFolders, refreshFolder })
  const mocks = defaultComponentMocks()
  let sync: ReturnType<typeof useNavTreeSync>
  let navTreeStore: ReturnType<typeof useSidebarNavTreeStore>
  getComposableWrapper(
    () => {
      navTreeStore = useSidebarNavTreeStore()
      sync = useNavTreeSync()
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: { piniaOptions: { stubActions: false, resourcesStore: { resources: [] } } }
    }
  )
  return { ...sync, navTreeStore, loadFolders, refreshFolder }
}
