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
  TransferType,
  useResourcesStore,
  VaultClaim
} from '@opencloud-eu/web-pkg'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { flushPromises } from '@vue/test-utils'
import { mock } from 'vitest-mock-extended'
import { RouteLocationNormalizedLoaded } from 'vue-router'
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

// the folders that get refreshed, refreshFolder loads each once anyway
function refreshed(refreshFolder: ReturnType<typeof getWrapper>['refreshFolder']) {
  return [...new Set(refreshFolder.mock.calls.map(([{ id }, path]) => `${id}:${path}`))].sort()
}

describe('useNavTreeSync', () => {
  beforeEach(() => {
    vi.mocked(getVaultClaim).mockReturnValue(null)
  })
  afterEach(() => {
    unsubscribes.splice(0).forEach((unsubscribe) => unsubscribe())
  })

  describe('own changes', () => {
    it('refreshes the parent of a renamed folder', () => {
      const { reportChange, refreshFolder } = getWrapper()
      reportChange({ kind: 'renamed', space, resource: folder('/A/renamed'), oldPath: '/A/F' })
      expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, '/A')
    })
    it('ignores renamed files', () => {
      const { reportChange, refreshFolder } = getWrapper()
      reportChange({ kind: 'renamed', space, resource: file('/A/b.txt'), oldPath: '/A/a.txt' })
      expect(refreshFolder).not.toHaveBeenCalled()
    })
    it('refreshes the parents of deleted folders, e.g. deleted out of search results', () => {
      const { reportChange, refreshFolder } = getWrapper()

      reportChange({
        kind: 'deleted',
        space,
        resources: [folder('/A/F'), folder('/A/G'), folder('/B/H'), file('/C/x.txt')]
      })

      expect(refreshed(refreshFolder)).toEqual(['space-1:/A', 'space-1:/B'])
    })

    describe('restored', () => {
      it('refreshes a restored folder, it might have replaced one, and its parent', () => {
        const { reportChange, refreshFolder } = getWrapper()

        reportChange({
          kind: 'restored',
          space,
          resources: [folder('/A/F')],
          createdFolderPaths: []
        })

        expect(refreshed(refreshFolder)).toEqual(['space-1:/A', 'space-1:/A/F'])
      })
      it('refreshes the parent of a restored file', () => {
        const { reportChange, refreshFolder } = getWrapper()
        reportChange({ kind: 'restored', space, resources: [file('/A/F')], createdFolderPaths: [] })
        expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, '/A')
      })
      it('refreshes every folder above a created one, the ones above it might have been created as well', () => {
        const { reportChange, refreshFolder } = getWrapper()

        reportChange({
          kind: 'restored',
          space,
          resources: [file('/A/B/C/f.txt')],
          createdFolderPaths: ['/A/B/C']
        })

        expect(refreshed(refreshFolder)).toEqual([
          'space-1:/',
          'space-1:/A',
          'space-1:/A/B',
          'space-1:/A/B/C'
        ])
      })
    })
  })

  describe('transfers', () => {
    it('refreshes the targets and their parents, e.g. a target created in the location picker', () => {
      const { reportTransfer, refreshFolder } = getWrapper()

      reportTransfer({
        transferData: [
          transfer(file('/A/a.txt'), { targetSpace: otherSpace, targetFolder: folder('/B/New') }),
          transfer(file('/A/b.txt'), { targetSpace: otherSpace, targetFolder: folder('/B/New') })
        ],
        successful: [file('/A/a.txt'), file('/A/b.txt')]
      })

      expect(refreshed(refreshFolder)).toEqual(['space-2:/B', 'space-2:/B/New'])
    })
    it('leaves out the parent of a target its loaded subfolders already list', () => {
      const { reportTransfer, refreshFolder } = getWrapper()
      useSidebarNavTreeStore().setFolders(getNavTreeNodeKey(space.id, '/'), [folder('/B')])

      reportTransfer({ transferData: [transfer(file('/A/a.txt'))], successful: [file('/A/a.txt')] })

      expect(refreshed(refreshFolder)).toEqual(['space-1:/B'])
    })
    it('refreshes the old parents of moved folders', () => {
      const { reportTransfer, refreshFolder } = getWrapper()
      const moved = folder('/A/F')

      reportTransfer({ transferData: [transfer(moved)], successful: [{ ...moved, path: '/B/F' }] })

      expect(refreshed(refreshFolder)).toEqual(['space-1:/', 'space-1:/A', 'space-1:/B'])
    })
    it.each([
      {
        name: 'copied folders',
        transferData: [transfer(folder('/A/F'), { transferType: TransferType.COPY })],
        // copies get new ids
        successful: [{ ...folder('/B/F'), id: 'copy' }]
      },
      {
        name: 'moved files',
        transferData: [transfer(file('/A/f.txt'))],
        successful: [file('/A/f.txt')]
      },
      {
        name: 'folders that failed to move',
        transferData: [transfer(folder('/A/F'))],
        successful: []
      }
    ])('leaves the sources of $name alone', ({ transferData, successful }) => {
      const { reportTransfer, refreshFolder } = getWrapper()
      reportTransfer({ transferData, successful })
      expect(refreshed(refreshFolder)).toEqual(['space-1:/', 'space-1:/B'])
    })
    it('refreshes a folder that got replaced by a transferred one', () => {
      const { reportTransfer, refreshFolder } = getWrapper()

      reportTransfer({
        transferData: [
          transfer(folder('/A/F'), { transferType: TransferType.COPY, overwrite: true })
        ],
        successful: [{ ...folder('/B/F'), id: 'copy' }]
      })

      expect(refreshed(refreshFolder)).toEqual(['space-1:/', 'space-1:/B', 'space-1:/B/F'])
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

  describe('the folder open in the main view', () => {
    const currentFolder = folder('/A')

    it('gets refreshed when its folders change, e.g. one got created via "New folder"', async () => {
      const { resourcesStore, refreshFolder } = getWrapper({ currentFolder })
      resourcesStore.resources.push(folder('/A/New folder'))
      await flushPromises()
      expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, '/A')
    })
    it('gets refreshed when one of its folders got renamed', async () => {
      const { resourcesStore, refreshFolder } = getWrapper({
        currentFolder,
        resources: [folder('/A/F')]
      })
      resourcesStore.resources.splice(0, 1, { ...folder('/A/F'), path: '/A/G' } as Resource)
      await flushPromises()
      expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, '/A')
    })
    it('does not get refreshed for opening it or for changed files', async () => {
      const { resourcesStore, refreshFolder } = getWrapper()
      resourcesStore.initResourceList({ currentFolder, resources: [folder('/A/F')] })
      await flushPromises()
      resourcesStore.resources.push(file('/A/f.txt'))
      await flushPromises()
      expect(refreshFolder).not.toHaveBeenCalled()
    })
    it('does not get refreshed while its resources are loading', async () => {
      const { resourcesStore, refreshFolder } = getWrapper({ currentFolder })
      resourcesStore.startResourcesLoading()
      resourcesStore.resources.push(folder('/A/F'))
      await flushPromises()
      expect(refreshFolder).not.toHaveBeenCalled()

      resourcesStore.finishResourcesLoading()
      await flushPromises()
      expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(space, '/A')
    })
    it.each([
      {
        name: 'a folder of a received share, it carries the path of the owner space',
        currentFolder: { ...folder('/A'), remoteItemId: 'share-id' } as Resource
      },
      { name: 'a folder in a vault', currentFolder, isVault: true },
      { name: 'a folder outside of a space view', currentFolder, routeName: 'files-trash-generic' }
    ])('does not get refreshed for $name', async ({ currentFolder, isVault, routeName }) => {
      if (isVault) {
        vi.mocked(getVaultClaim).mockReturnValue(mock<VaultClaim>({ vaultRoot: '/A' }))
      }
      const { resourcesStore, refreshFolder } = getWrapper({ currentFolder, routeName })
      resourcesStore.resources.push(folder('/A/New folder'))
      await flushPromises()
      expect(refreshFolder).not.toHaveBeenCalled()
    })
  })
})

function getWrapper({
  currentFolder = undefined,
  resources = [],
  routeName = 'files-spaces-generic'
}: { currentFolder?: Resource; resources?: Resource[]; routeName?: string } = {}) {
  const refreshFolder = vi.fn()
  vi.mocked(useNavTreeLoader).mockReturnValue({
    loadFolders: vi.fn(),
    refreshFolder,
    loadSpacePermissions: vi.fn()
  })
  const mocks = defaultComponentMocks({
    currentRoute: mock<RouteLocationNormalizedLoaded>({ name: routeName })
  })
  let resourcesStore: ReturnType<typeof useResourcesStore>
  getComposableWrapper(
    () => {
      resourcesStore = useResourcesStore()
      unsubscribes.push(useNavTreeSync().subscribe())
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: {
        piniaOptions: {
          stubActions: false,
          resourcesStore: { currentFolder, resources },
          spacesState: { spaces: [space, otherSpace] }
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

  return { resourcesStore, refreshFolder, reportChange, reportTransfer, reportUpload }
}
