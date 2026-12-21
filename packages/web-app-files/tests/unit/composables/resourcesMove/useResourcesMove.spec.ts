import { Ref, unref } from 'vue'
import { mock } from 'vitest-mock-extended'
import { HttpError, Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  defaultComponentMocks,
  getComposableWrapper,
  RouteLocation,
  useGetMatchingSpaceMock
} from '@opencloud-eu/web-test-helpers'
import {
  ResourceTransfer,
  TransferType,
  useGetMatchingSpace,
  useMessages,
  usePasteWorker,
  useResourcesStore
} from '@opencloud-eu/web-pkg'
import { useResourcesMove } from '../../../../src/composables/resourcesMove'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  usePasteWorker: vi.fn(),
  useGetMatchingSpace: vi.fn(),
  ResourceTransfer: vi.fn()
}))

const spaceA = mock<SpaceResource>({
  id: 'space-a',
  getDriveAliasAndItem: ({ path }: Resource) => `personal/a${path}`
})
const spaceB = mock<SpaceResource>({ id: 'space-b' })
const targetFolder = { id: 'target', path: '/target' } as Resource

function resource(id: string, storageId: string, path: string) {
  return {
    id,
    storageId,
    path,
    canBeDeleted: () => true,
    isReceivedShare: () => false,
    isMounted: () => false
  } as Resource
}

describe('useResourcesMove', () => {
  it('reports moves that failed in the worker after telling about them', async () => {
    const { moveResources, showResultMessage, startWorker } = getWrapper()
    const onFailed = vi.fn(() => expect(showResultMessage).toHaveBeenCalled())
    const a1 = resource('a1', 'space-a', '/source/a1')

    await moveResources({ resources: [a1], targetSpace: spaceA, targetFolder, onFailed })
    const [, callback] = vi.mocked(startWorker).mock.calls[0]
    const failed = [{ resourceName: 'a1', error: new HttpError('conflict', undefined, 409) }]
    await callback({ successful: [], failed })

    expect(onFailed).toHaveBeenCalledExactlyOnceWith(failed)
  })
  it('tells about a move that failed before it started, e.g. into a deleted folder', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const error = new HttpError('not found', undefined, 404)
    const { moveResources, showResultMessage, startWorker } = getWrapper({ transferError: error })
    const onFailed = vi.fn(() => expect(showResultMessage).toHaveBeenCalled())
    const a1 = { ...resource('a1', 'space-a', '/source/a1'), name: 'a1' } as Resource

    await moveResources({ resources: [a1], targetSpace: spaceA, targetFolder, onFailed })

    const failed = [{ resourceName: 'a1', error }]
    expect(showResultMessage).toHaveBeenCalledWith(failed, [], TransferType.MOVE)
    expect(onFailed).toHaveBeenCalledExactlyOnceWith(failed)
    expect(startWorker).not.toHaveBeenCalled()
  })
  it('moves the resources of each space in their own transfer', async () => {
    const { moveResources, transfers } = getWrapper()
    const a1 = resource('a1', 'space-a', '/source/a1')
    const a2 = resource('a2', 'space-a', '/source/a2')
    const b1 = resource('b1', 'space-b', '/source/b1')

    await moveResources({ resources: [a1, b1, a2], targetSpace: spaceA, targetFolder })

    expect(transfers).toEqual([
      { sourceSpace: spaceA, resources: [a1, a2], targetSpace: spaceA, targetFolder },
      { sourceSpace: spaceB, resources: [b1], targetSpace: spaceA, targetFolder }
    ])
  })
  it('moves all resources from the given source space instead of resolving their spaces', async () => {
    const { moveResources, transfers } = getWrapper()
    const a1 = resource('a1', 'space-a', '/source/a1')
    const b1 = resource('b1', 'space-b', '/source/b1')

    await moveResources({
      resources: [a1, b1],
      sourceSpace: spaceB,
      targetSpace: spaceB,
      targetFolder
    })

    expect(transfers).toEqual([
      { sourceSpace: spaceB, resources: [a1, b1], targetSpace: spaceB, targetFolder }
    ])
  })
  it('skips resources of the given source space that already are in the target folder', async () => {
    const { moveResources, transfers } = getWrapper()
    const inTarget = resource('a1', 'space-a', '/target/a1')
    const elsewhere = resource('a2', 'space-a', '/source/a2')

    await moveResources({
      resources: [inTarget, elsewhere],
      sourceSpace: spaceB,
      targetSpace: spaceB,
      targetFolder
    })

    expect(transfers).toEqual([
      { sourceSpace: spaceB, resources: [elsewhere], targetSpace: spaceB, targetFolder }
    ])
  })
  it('skips resources that already are in the target folder', async () => {
    const { moveResources, transfers } = getWrapper()
    const inTarget = resource('a1', 'space-a', '/target/a1')
    const elsewhere = resource('a2', 'space-a', '/source/a2')

    await moveResources({ resources: [inTarget, elsewhere], targetSpace: spaceA, targetFolder })

    expect(transfers).toEqual([
      { sourceSpace: spaceA, resources: [elsewhere], targetSpace: spaceA, targetFolder }
    ])
  })
  it('moves resources of another space even if their path matches the target folder', async () => {
    const { moveResources, transfers } = getWrapper()
    const otherSpace = resource('b1', 'space-b', '/target/b1')

    await moveResources({ resources: [otherSpace], targetSpace: spaceA, targetFolder })

    expect(transfers).toHaveLength(1)
  })
  it('shows a message and moves nothing if all resources already are in the target folder', async () => {
    const { moveResources, transfers, startWorker } = getWrapper()
    const { showMessage } = useMessages()

    await moveResources({
      resources: [resource('a1', 'space-a', '/target/a1')],
      targetSpace: spaceA,
      targetFolder
    })

    expect(transfers).toEqual([])
    expect(startWorker).not.toHaveBeenCalled()
    expect(showMessage).toHaveBeenCalledWith({
      title: 'You cannot move resources into the same folder.'
    })
  })
  it('reports the moved resources', async () => {
    const { moveResources, startWorker } = getWrapper()
    const onMoved = vi.fn()
    const moved = resource('a1', 'space-a', '/source/a1')

    await moveResources({ resources: [moved], targetSpace: spaceA, targetFolder, onMoved })
    await startWorker.mock.calls[0][1]({ successful: [moved], failed: [] })

    expect(onMoved).toHaveBeenCalledWith([moved])
  })
  it('offers to undo the move in its message', async () => {
    const { moveResources, startWorker, showResultMessage } = getWrapper()
    const moved = resource('a1', 'space-a', '/source/a1')

    await moveResources({ resources: [moved], targetSpace: spaceA, targetFolder })
    await startWorker.mock.calls[0][1]({ successful: [moved], failed: [] })

    expect(showResultMessage).toHaveBeenCalledWith(
      [],
      [moved],
      TransferType.MOVE,
      expect.objectContaining({ actions: [expect.objectContaining({ name: 'undoMove' })] })
    )
  })
  it('reports nothing for a failed move', async () => {
    const { moveResources, startWorker } = getWrapper()
    const onMoved = vi.fn()
    const failed = resource('a1', 'space-a', '/source/a1')

    await moveResources({ resources: [failed], targetSpace: spaceA, targetFolder, onMoved })
    await startWorker.mock.calls[0][1]({
      successful: [],
      failed: [{ resourceName: 'a1', error: new Error('forbidden') }]
    })

    expect(onMoved).not.toHaveBeenCalled()
  })
  it('starts no worker if there is nothing to move, e.g. after cancelling the conflict dialog', async () => {
    const { moveResources, startWorker } = getWrapper({ transferData: [] })

    await moveResources({
      resources: [resource('a1', 'space-a', '/source/a1')],
      targetSpace: spaceA,
      targetFolder
    })

    expect(startWorker).not.toHaveBeenCalled()
  })
  it('lets the transfer know the open folder, to refuse replacing it or one of its ancestors', async () => {
    const openFolder = { id: 'open', path: '/source' } as Resource
    const { moveResources, openFolders } = getWrapper({ currentFolder: openFolder })

    await moveResources({
      resources: [resource('a1', 'space-a', '/source/a1')],
      targetSpace: spaceA,
      targetFolder
    })

    expect(openFolders).toEqual([openFolder])
  })
  it('lists the resources copied into the open folder that could be loaded', async () => {
    const { moveResources, startWorker, mocks } = getWrapper({
      transferData: [{ transferType: TransferType.COPY }],
      currentFolder: targetFolder
    })
    const copied = resource('a1', 'space-a', '/target/a1')
    const notLoaded = resource('a2', 'space-a', '/target/a2')
    const loaded = { ...copied, name: 'a1' } as Resource
    mocks.$clientService.webdav.getFileInfo.mockImplementation((_space, { path }) =>
      path === copied.path ? Promise.resolve(loaded) : Promise.reject(new Error('not found'))
    )

    await moveResources({
      resources: [resource('a1', 'space-b', '/source/a1'), resource('a2', 'space-b', '/source/a2')],
      targetSpace: spaceA,
      targetFolder
    })
    await startWorker.mock.calls[0][1]({ successful: [copied, notLoaded], failed: [] })

    const { upsertResource } = useResourcesStore()
    expect(upsertResource).toHaveBeenCalledExactlyOnceWith(loaded)
  })
  describe('moves into another space', () => {
    it('follows the open folder into the space, without its id of the other space', async () => {
      const currentFolder = { ...resource('b1', 'space-b', '/source/b1'), fileId: 'b1' } as Resource
      const { moveResources, startWorker, mocks } = getWrapper({ currentFolder })

      await moveResources({ resources: [currentFolder], targetSpace: spaceA, targetFolder })
      await startWorker.mock.calls[0][1]({
        successful: [{ ...currentFolder, path: '/target/b1' }],
        failed: []
      })

      expect(mocks.$router.push).toHaveBeenCalledExactlyOnceWith({
        params: { driveAliasAndItem: 'personal/a/target/b1' },
        query: {}
      })
    })
    it('replaces the row of a moved resource in search results with its new id', async () => {
      const listed = resource('b1', 'space-b', '/source/b1')
      const { moveResources, startWorker, mocks } = getWrapper({
        resources: [listed],
        routeName: 'files-common-search'
      })
      const loaded = resource('a-b1', 'space-a', '/target/b1')
      mocks.$clientService.webdav.getFileInfo.mockResolvedValue(loaded)

      await moveResources({ resources: [listed], targetSpace: spaceA, targetFolder })
      await startWorker.mock.calls[0][1]({
        successful: [{ ...listed, path: '/target/b1' }],
        failed: []
      })

      const { removeResources, upsertResource } = useResourcesStore()
      expect(removeResources).toHaveBeenCalledWith([listed])
      expect(upsertResource).toHaveBeenCalledExactlyOnceWith(loaded)
    })
    it('lists a resource moved into the open folder, loaded by its path only', async () => {
      const { moveResources, startWorker, mocks } = getWrapper({ currentFolder: targetFolder })
      const moved = { ...resource('b1', 'space-b', '/source/b1'), fileId: 'b1' } as Resource
      const loaded = resource('a-b1', 'space-a', '/target/b1')
      mocks.$clientService.webdav.getFileInfo.mockResolvedValue(loaded)

      await moveResources({ resources: [moved], targetSpace: spaceA, targetFolder })
      await startWorker.mock.calls[0][1]({
        successful: [{ ...moved, path: '/target/b1' }],
        failed: []
      })

      expect(mocks.$clientService.webdav.getFileInfo).toHaveBeenCalledExactlyOnceWith(spaceA, {
        path: '/target/b1'
      })
      expect(useResourcesStore().upsertResource).toHaveBeenCalledExactlyOnceWith(loaded)
    })
  })
  describe('folders dragged in a folder tree', () => {
    it('follows the open folder when a folder above it got moved', async () => {
      const currentFolder = {
        ...resource('sub', 'space-a', '/source/a1/sub'),
        fileId: 'sub'
      } as Resource
      const { moveResources, startWorker, mocks } = getWrapper({ currentFolder })
      const moved = { ...resource('a1', 'space-a', '/source/a1'), isFolder: true } as Resource

      await moveResources({ resources: [moved], targetSpace: spaceA, targetFolder })
      await startWorker.mock.calls[0][1]({
        successful: [{ ...moved, path: '/target/a1' }],
        failed: []
      })

      expect(mocks.$router.push).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          params: expect.objectContaining({ driveAliasAndItem: 'personal/a/target/a1/sub' }),
          query: expect.objectContaining({ fileId: 'sub' })
        })
      )
    })
    it('stays in the open folder when another folder got moved', async () => {
      const currentFolder = resource('a10', 'space-a', '/source/a10')
      const { moveResources, startWorker, mocks } = getWrapper({ currentFolder })
      const moved = { ...resource('a1', 'space-a', '/source/a1'), isFolder: true } as Resource

      await moveResources({ resources: [moved], targetSpace: spaceA, targetFolder })
      await startWorker.mock.calls[0][1]({
        successful: [{ ...moved, path: '/target/a1' }],
        failed: []
      })

      expect(mocks.$router.push).not.toHaveBeenCalled()
    })
    it.each([
      { title: 'the open folder', currentFolder: targetFolder, target: targetFolder },
      {
        title: 'the root of the space the open folder is the root of',
        currentFolder: resource('root-folder', 'space-a', '/'),
        target: { ...spaceA, path: '' } as Resource
      }
    ])('lists a folder that got moved into $title', async ({ currentFolder, target }) => {
      const { moveResources, startWorker, mocks } = getWrapper({ currentFolder })
      const moved = { ...resource('a1', 'space-a', '/source/a1'), isFolder: true } as Resource
      const fetched = { ...moved, path: '/target/a1' } as Resource
      mocks.$clientService.webdav.getFileInfo.mockResolvedValue(fetched)

      await moveResources({ resources: [moved], targetSpace: spaceA, targetFolder: target })
      await startWorker.mock.calls[0][1]({ successful: [fetched], failed: [] })

      expect(useResourcesStore().upsertResource).toHaveBeenCalledExactlyOnceWith(fetched)
    })
    it('replaces the row of a folder that got replaced by one moved into the open folder', async () => {
      const replaced = resource('old', 'space-a', '/target/a1')
      const { moveResources, startWorker, mocks } = getWrapper({
        currentFolder: targetFolder,
        resources: [replaced, resource('other', 'space-a', '/target/other')]
      })
      const moved = { ...resource('a1', 'space-a', '/source/a1'), isFolder: true } as Resource
      const fetched = { ...moved, path: '/target/a1' } as Resource
      mocks.$clientService.webdav.getFileInfo.mockResolvedValue(fetched)

      await moveResources({ resources: [moved], targetSpace: spaceA, targetFolder })
      await startWorker.mock.calls[0][1]({ successful: [fetched], failed: [] })

      const { removeResources, upsertResource } = useResourcesStore()
      expect(removeResources).toHaveBeenCalledWith([replaced])
      expect(upsertResource).toHaveBeenCalledExactlyOnceWith(fetched)
    })
    it('does not list a folder that got moved elsewhere', async () => {
      const currentFolder = resource('other', 'space-a', '/other')
      const { moveResources, startWorker, mocks } = getWrapper({ currentFolder })
      const moved = { ...resource('a1', 'space-a', '/source/a1'), isFolder: true } as Resource

      await moveResources({ resources: [moved], targetSpace: spaceA, targetFolder })
      await startWorker.mock.calls[0][1]({ successful: [moved], failed: [] })

      expect(mocks.$clientService.webdav.getFileInfo).not.toHaveBeenCalled()
      expect(useResourcesStore().upsertResource).not.toHaveBeenCalled()
    })
    it('resets the selection when listed resources got moved', async () => {
      const currentFolder = resource('z', 'space-a', '/z')
      const listed = resource('z1', 'space-a', '/z/z1')
      const { moveResources, startWorker } = getWrapper({ currentFolder, resources: [listed] })

      await moveResources({ resources: [listed], targetSpace: spaceA, targetFolder })
      await startWorker.mock.calls[0][1]({ successful: [listed], failed: [] })

      expect(useResourcesStore().resetSelection).toHaveBeenCalled()
    })
    it('keeps the selection of the open folder when a folder elsewhere got moved', async () => {
      const currentFolder = resource('z', 'space-a', '/z')
      const listed = resource('z1', 'space-a', '/z/z1')
      const { moveResources, startWorker } = getWrapper({ currentFolder, resources: [listed] })
      const moved = { ...resource('x', 'space-a', '/a/x'), isFolder: true } as Resource

      await moveResources({ resources: [moved], targetSpace: spaceA, targetFolder })
      await startWorker.mock.calls[0][1]({ successful: [moved], failed: [] })

      expect(useResourcesStore().resetSelection).not.toHaveBeenCalled()
    })
    it('leaves a view without an open folder alone, e.g. a shared folder in "Shared with others"', async () => {
      const moved = { ...resource('a1', 'space-a', '/source/a1'), isFolder: true } as Resource
      const { moveResources, startWorker } = getWrapper({
        resources: [moved],
        routeName: 'files-shares-with-others'
      })

      await moveResources({ resources: [moved], targetSpace: spaceA, targetFolder })
      await startWorker.mock.calls[0][1]({ successful: [moved], failed: [] })

      const { removeResources, upsertResource } = useResourcesStore()
      expect(removeResources).not.toHaveBeenCalled()
      expect(upsertResource).not.toHaveBeenCalled()
    })
  })
  it('starts a worker for each transfer', async () => {
    const { moveResources, startWorker } = getWrapper()

    await moveResources({
      resources: [resource('a1', 'space-a', '/source/a1'), resource('b1', 'space-b', '/x/b1')],
      targetSpace: spaceA,
      targetFolder
    })

    expect(startWorker).toHaveBeenCalledTimes(2)
  })
})

function getWrapper({
  transferError,
  transferData,
  currentFolder = null,
  resources = [],
  routeName = 'files-spaces-generic'
}: {
  transferError?: Error
  transferData?: unknown[]
  currentFolder?: Resource
  resources?: Resource[]
  routeName?: string
} = {}) {
  const showResultMessage = vi.fn()
  const openFolders: Resource[] = []
  const transfers: {
    sourceSpace: SpaceResource
    resources: Resource[]
    targetSpace: SpaceResource
    targetFolder: Resource
  }[] = []
  vi.mocked(ResourceTransfer).mockImplementation(
    class {
      constructor(
        sourceSpace: SpaceResource,
        resources: Resource[],
        targetSpace: SpaceResource,
        targetFolder: Resource,
        openFolder: Ref<Resource>
      ) {
        transfers.push({ sourceSpace, resources, targetSpace, targetFolder })
        openFolders.push(unref(openFolder))
        const data =
          transferData ||
          resources.map((resource) => ({
            resource,
            targetSpace,
            path: `${targetFolder.path}/${resource.id}`,
            transferType: TransferType.MOVE
          }))
        this.getTransferData = transferError
          ? vi.fn().mockRejectedValue(transferError)
          : vi.fn().mockResolvedValue(data)
      }
      getTransferData: () => Promise<unknown>
      showResultMessage = showResultMessage
    } as unknown as typeof ResourceTransfer
  )
  const startWorker = vi.fn()
  vi.mocked(usePasteWorker).mockReturnValue({ startWorker })
  vi.mocked(useGetMatchingSpace).mockImplementation(() =>
    useGetMatchingSpaceMock({
      getMatchingSpace: ({ storageId }: Resource) => (storageId === 'space-a' ? spaceA : spaceB)
    })
  )

  const mocks = defaultComponentMocks({
    currentRoute: mock<RouteLocation>({ name: routeName })
  })
  let instance: ReturnType<typeof useResourcesMove>
  getComposableWrapper(
    () => {
      instance = useResourcesMove()
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: { piniaOptions: { resourcesStore: { currentFolder, resources } } }
    }
  )
  return {
    moveResources: instance.moveResources,
    mocks,
    transfers,
    openFolders,
    startWorker,
    showResultMessage
  }
}
