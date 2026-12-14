import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  eventBus,
  getVaultClaim,
  OcUppyFile,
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
import { folder } from '../../__fixtures__/sidebarNavTree'

vi.mock('../../../../src/composables/sidebarNavTree/useNavTreeLoader')
vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@opencloud-eu/web-pkg')>()),
  getVaultClaim: vi.fn(() => null)
}))

const space = { id: 'space-1', webDavPath: '/spaces/space-1' } as SpaceResource
const otherSpace = { id: 'space-2' } as SpaceResource
const key = (path: string) => getNavTreeNodeKey(space.id, path)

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
  beforeEach(() => {
    vi.mocked(getVaultClaim).mockReturnValue(null)
  })
  afterEach(() => {
    unsubscribes.splice(0).forEach((unsubscribe) => unsubscribe())
  })

  describe('own changes', () => {
    describe('renamed', () => {
      it('shows the new name in the parent and keeps what is known below it, without loading', () => {
        const { reportChange, navTreeStore, loadFolders } = getWrapper()
        navTreeStore.setFolders(key('/A'), [folder('/A/F'), folder('/A/G')])
        navTreeStore.setFolders(key('/A/F'), [folder('/A/F/x')])
        navTreeStore.setFolders(key('/A/F/x'), [])
        navTreeStore.setExpanded(key('/A/F/x'), true)

        reportChange({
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
        const { reportChange, navTreeStore } = getWrapper()
        navTreeStore.setFolders(key('/A'), [folder('/A/F')])
        reportChange({ kind: 'renamed', space, resource: file('/A/b.txt'), oldPath: '/A/a.txt' })
        expect(navTreeStore.getFolders(key('/A')).map(({ path }) => path)).toEqual(['/A/F'])
      })
    })

    it('removes deleted folders, e.g. deleted out of search results', () => {
      const { reportChange, navTreeStore } = getWrapper()
      navTreeStore.setFolders(key('/A'), [folder('/A/F'), folder('/A/G')])

      reportChange({ kind: 'deleted', space, resources: [folder('/A/F'), file('/A/G.txt')] })

      expect(navTreeStore.getFolders(key('/A')).map(({ path }) => path)).toEqual(['/A/G'])
    })

    describe('restored', () => {
      it('refreshes the parent of a folder restored from the trash', () => {
        const { reportChange, refreshFolder } = getWrapper()

        reportChange({
          kind: 'restored',
          space,
          resources: [folder('/A/F')],
          createdFolderPaths: []
        })

        expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, '/A')
      })
      it('forgets what was known at the path of a restored folder, e.g. one it replaced', () => {
        const { reportChange, navTreeStore, refreshFolder } = getWrapper()
        navTreeStore.setFolders(key('/A/F'), [folder('/A/F/stale')])
        navTreeStore.setExpanded(key('/A/F'), true)

        reportChange({
          kind: 'restored',
          space,
          resources: [folder('/A/F')],
          createdFolderPaths: []
        })

        expect(navTreeStore.getNode(key('/A/F'))).toBeUndefined()
        expect([...navTreeStore.expandedKeys]).toEqual([])
        expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, '/A')
      })
      it('refreshes the parent of a missing folder that got created again', () => {
        const { reportChange, refreshFolder } = getWrapper()

        reportChange({
          kind: 'restored',
          space,
          resources: [file('/A/b.txt')],
          createdFolderPaths: ['/A']
        })

        const refreshed = refreshFolder.mock.calls.map(([, path]) => path).sort()
        expect(refreshed).toEqual(['/', '/A'])
      })
      it('forgets a folder that a restored file replaced', () => {
        const { reportChange, navTreeStore, refreshFolder } = getWrapper()
        navTreeStore.setFolders(key('/A/F'), [folder('/A/F/stale')])
        navTreeStore.setExpanded(key('/A/F'), true)

        reportChange({ kind: 'restored', space, resources: [file('/A/F')], createdFolderPaths: [] })

        expect(navTreeStore.getNode(key('/A/F'))).toBeUndefined()
        expect([...navTreeStore.expandedKeys]).toEqual([])
        expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, '/A')
      })
      it('refreshes every folder above a created one, the ones above it might have been created as well', () => {
        const { reportChange, refreshFolder } = getWrapper()

        reportChange({
          kind: 'restored',
          space,
          resources: [folder('/A/B/C/F')],
          createdFolderPaths: ['/A/B/C']
        })

        const refreshed = refreshFolder.mock.calls.map(([, path]) => path).sort()
        expect(refreshed).toEqual(['/', '/A', '/A/B', '/A/B/C'])
      })
    })
  })

  describe('transfers', () => {
    it('removes a moved folder from its old parent, which is no folder open in the main view', () => {
      const { reportTransfer, navTreeStore } = getWrapper()
      const parentKey = getNavTreeNodeKey(space.id, '/A')
      navTreeStore.setFolders(parentKey, [folder('/A/F'), folder('/A/G')])
      const moved = folder('/A/F')

      reportTransfer({ transferData: [transfer(moved)], successful: [{ ...moved, path: '/B/F' }] })

      expect(navTreeStore.getFolders(parentKey).map(({ path }) => path)).toEqual(['/A/G'])
    })
    it('forgets the nodes of a moved folder and everything below it', () => {
      const { reportTransfer, navTreeStore } = getWrapper()
      const moved = folder('/A/F')
      navTreeStore.setFolders(getNavTreeNodeKey(space.id, '/A/F'), [folder('/A/F/x')])
      navTreeStore.setExpanded(getNavTreeNodeKey(space.id, '/A/F/x'), true)

      reportTransfer({ transferData: [transfer(moved)], successful: [{ ...moved, path: '/B/F' }] })

      expect(navTreeStore.getNode(getNavTreeNodeKey(space.id, '/A/F'))).toBeUndefined()
      expect([...navTreeStore.expandedKeys]).toEqual([])
    })
    it('keeps folders that failed to move', () => {
      const { reportTransfer, navTreeStore } = getWrapper()
      const parentKey = getNavTreeNodeKey(space.id, '/A')
      navTreeStore.setFolders(parentKey, [folder('/A/F'), folder('/A/G')])

      reportTransfer({
        transferData: [transfer(folder('/A/F')), transfer(folder('/A/G'))],
        successful: [{ ...folder('/A/G'), path: '/B/G' }]
      })

      expect(navTreeStore.getFolders(parentKey).map(({ path }) => path)).toEqual(['/A/F'])
    })
    it('keeps copied folders, e.g. pasted after copying them', () => {
      const { reportTransfer, navTreeStore } = getWrapper()
      const parentKey = getNavTreeNodeKey(space.id, '/A')
      navTreeStore.setFolders(parentKey, [folder('/A/F')])

      reportTransfer({
        transferData: [transfer(folder('/A/F'), { transferType: TransferType.COPY })],
        // copies get new ids
        successful: [{ ...folder('/B/F'), id: 'copy' }]
      })

      expect(navTreeStore.getFolders(parentKey).map(({ path }) => path)).toEqual(['/A/F'])
    })
    it('refreshes the targets, e.g. after copying into another space via the location picker', () => {
      const { reportTransfer, refreshFolder } = getWrapper()

      reportTransfer({
        transferData: [
          transfer(folder('/A/F'), { targetSpace: otherSpace, transferType: TransferType.COPY }),
          transfer(folder('/A/G'), { targetSpace: otherSpace, transferType: TransferType.COPY })
        ],
        successful: [folder('/B/F'), folder('/B/G')]
      })

      expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(otherSpace, '/B')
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
        const { reportTransfer, navTreeStore, refreshFolder } = getWrapper()
        navTreeStore.setFolders(getNavTreeNodeKey(space.id, '/B'), [folder('/B/F')])
        navTreeStore.setFolders(getNavTreeNodeKey(space.id, '/B/F'), [folder('/B/F/old')])
        navTreeStore.setExpanded(getNavTreeNodeKey(space.id, '/B'), true)
        navTreeStore.setExpanded(getNavTreeNodeKey(space.id, '/B/F'), true)

        reportTransfer({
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
    it.each([
      { title: 'a new target', targetPath: '/Docs/New' },
      { title: 'a target in a new folder', targetPath: '/Docs/New/Deeper' }
    ])(
      'reloads the closest loaded folder above $title, e.g. created in the location picker',
      ({ targetPath }) => {
        const { reportTransfer, navTreeStore, refreshFolder } = getWrapper()
        navTreeStore.setFolders(key('/'), [folder('/Docs')])
        navTreeStore.setFolders(key('/Docs'), [folder('/Docs/sub')])

        reportTransfer({
          transferData: [transfer(file('/A/a.txt'), { targetFolder: folder(targetPath) })],
          successful: [file('/A/a.txt')]
        })

        const refreshed = refreshFolder.mock.calls.map(([, path]) => path)
        expect(refreshed).toEqual([targetPath, '/Docs'])
      }
    )
    it('only reloads a target the tree lists already', () => {
      const { reportTransfer, navTreeStore, refreshFolder } = getWrapper()
      navTreeStore.setFolders(key('/'), [folder('/Docs')])
      navTreeStore.setFolders(key('/Docs'), [folder('/Docs/sub')])

      reportTransfer({
        transferData: [transfer(file('/A/a.txt'), { targetFolder: folder('/Docs/sub') })],
        successful: [file('/A/a.txt')]
      })

      expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, '/Docs/sub')
    })
    it('forgets a folder that a moved file replaced', () => {
      const { reportTransfer, navTreeStore, refreshFolder } = getWrapper()
      navTreeStore.setFolders(getNavTreeNodeKey(space.id, '/B/F'), [folder('/B/F/old')])
      navTreeStore.setExpanded(getNavTreeNodeKey(space.id, '/B/F'), true)

      reportTransfer({
        transferData: [transfer(file('/A/F'), { overwrite: true })],
        successful: [file('/A/F')]
      })

      expect(navTreeStore.getNode(getNavTreeNodeKey(space.id, '/B/F'))).toBeUndefined()
      expect([...navTreeStore.expandedKeys]).toEqual([])
      expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, '/B')
    })
    it('keeps a folder whose replacement failed, e.g. because it is locked', () => {
      const { reportTransfer, navTreeStore } = getWrapper()
      navTreeStore.setFolders(getNavTreeNodeKey(space.id, '/B/F'), [folder('/B/F/x')])
      navTreeStore.setExpanded(getNavTreeNodeKey(space.id, '/B/F'), true)

      reportTransfer({
        transferData: [transfer(folder('/A/F'), { overwrite: true }), transfer(folder('/A/G'))],
        successful: [folder('/A/G')]
      })

      expect(navTreeStore.getNode(getNavTreeNodeKey(space.id, '/B/F'))).toBeDefined()
      expect([...navTreeStore.expandedKeys]).toEqual([getNavTreeNodeKey(space.id, '/B/F')])
    })
  })

  describe('uploads', () => {
    // like HandleUpload reports the folders it created, relative to the upload target /Docs
    function createdFolder(relativeFolder: string, { spaceId = space.id, isFolder = true } = {}) {
      return {
        meta: { spaceId, currentFolder: '/Docs', relativeFolder, isFolder }
      } as OcUppyFile
    }

    it.each([
      { relativeFolder: '', parent: '/Docs' },
      { relativeFolder: '/Pics', parent: '/Docs/Pics' },
      { relativeFolder: '/Pics/2024', parent: '/Docs/Pics/2024' }
    ])(
      'reloads the parent $parent of a folder created by an upload',
      ({ relativeFolder, parent }) => {
        const { reportUpload, refreshFolder } = getWrapper()

        reportUpload(createdFolder(relativeFolder))

        expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, parent)
      }
    )
    it.each([
      { name: 'uploaded files', file: createdFolder('/Pics', { isFolder: false }) },
      { name: 'folders of unknown spaces', file: createdFolder('/Pics', { spaceId: 'unknown' }) }
    ])('ignores $name', ({ file }) => {
      const { reportUpload, refreshFolder } = getWrapper()

      reportUpload(file)

      expect(refreshFolder).not.toHaveBeenCalled()
    })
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
  let navTreeStore: ReturnType<typeof useSidebarNavTreeStore>
  getComposableWrapper(
    () => {
      navTreeStore = useSidebarNavTreeStore()
      unsubscribes.push(useNavTreeSync().subscribe())
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: {
        piniaOptions: {
          stubActions: false,
          resourcesStore: { resources: [] },
          spacesState: { spaces: [space] }
        }
      }
    }
  )
  // like the actions do after changing resources
  function reportChange(event: ResourcesChangedEvent) {
    eventBus.publish(resourcesChangedEventTopic, event)
  }

  // like every transfer does once it finished, e.g. a clipboard paste of cut folders
  function reportTransfer(event: TransferFinishedEvent) {
    eventBus.publish(transferFinishedEventTopic, event)
  }

  // like the upload does for each uploaded file and created folder
  function reportUpload(file: OcUppyFile) {
    const [, onUploadSuccess] = vi
      .mocked(mocks.$uppyService.subscribe)
      .mock.calls.find(([topic]) => topic === 'uploadSuccess')
    onUploadSuccess(file)
  }

  return { navTreeStore, loadFolders, refreshFolder, reportChange, reportTransfer, reportUpload }
}
