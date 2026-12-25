import { mock } from 'vitest-mock-extended'
import { unref } from 'vue'
import { HttpError, Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  defaultComponentMocks,
  getComposableWrapper,
  RouteLocation,
  useGetMatchingSpaceMock
} from '@opencloud-eu/web-test-helpers'
import { useFileActionsMove } from '../../../../../src/composables/actions/files'
import {
  Message,
  ResourceTransfer,
  TransferType,
  useGetMatchingSpace,
  useMessages,
  useModals,
  usePasteWorker,
  useResourcesStore,
  useSpacesStore
} from '@opencloud-eu/web-pkg'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  usePasteWorker: vi.fn(),
  useGetMatchingSpace: vi.fn(),
  ResourceTransfer: vi.fn()
}))

type StartWorker = ReturnType<typeof usePasteWorker>['startWorker']
type WorkerCallback = (result: Parameters<Parameters<StartWorker>[1]>[0]) => Promise<void>

describe('useFileActionsMove', () => {
  describe('computed property "actions"', () => {
    describe('handler', () => {
      it('opens the location picker modal', () => {
        getWrapper({
          setup: ({ actions }) => {
            const { dispatchModal } = useModals()
            unref(actions)[0].handler({
              space: mock<SpaceResource>(),
              resources: [getResource({ id: '1', storageId: 'space-1' })]
            })
            expect(dispatchModal).toHaveBeenCalled()
          }
        })
      })

      it('lets the move tell about failing, without rejecting to the location picker', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const showResultMessage = vi.fn()
        vi.mocked(ResourceTransfer).mockImplementation(
          class {
            getTransferData = vi.fn().mockRejectedValue(new Error('not found'))
            showResultMessage = showResultMessage
          } as unknown as typeof ResourceTransfer
        )
        const resource = getResource({ id: '1', path: '/source/file.txt' })
        let callbackFn: (resources: Resource[]) => Promise<void>
        getWrapper({
          setup: ({ actions }) => {
            const { dispatchModal } = useModals()
            unref(actions)[0].handler({ space: mock<SpaceResource>(), resources: [resource] })
            callbackFn = vi.mocked(dispatchModal).mock.calls[0][0].customComponentAttrs()
              .callbackFn as typeof callbackFn
          }
        })

        await expect(
          callbackFn([getResource({ id: 'target', path: '/target' })])
        ).resolves.toBeUndefined()
        expect(showResultMessage).toHaveBeenCalled()
      })
      it('shows warning if selected resources are already in destination', () => {
        getWrapper({
          setup: ({ actions }) => {
            const { dispatchModal } = useModals()
            const { showMessage } = useMessages()
            unref(actions)[0].handler({
              space: mock<SpaceResource>(),
              resources: [getResource({ id: '1', storageId: 'space-1' })]
            })

            const dispatchModalCall = vi.mocked(dispatchModal).mock.calls[0][0]
            const callbackFn = dispatchModalCall.customComponentAttrs().callbackFn as (
              resources: Resource[]
            ) => Promise<void>
            void callbackFn([
              getResource({ id: 'target-folder', path: '/source', storageId: 'space-1' })
            ])

            expect(showMessage).toHaveBeenCalledWith(
              expect.objectContaining({
                title: 'You cannot move resources into the same folder.'
              })
            )
          }
        })
      })
    })

    describe('worker callback', () => {
      it('navigates to the new location when the current folder is moved', async () => {
        const currentFolder = getResource({ id: 'cf-1', fileId: 'cf-1', path: '/source' })
        const { mocks, space, workerCallback } = await moveResources({
          currentFolder,
          transferType: TransferType.MOVE
        })

        await workerCallback({
          successful: [{ ...currentFolder, path: '/target/source' }],
          failed: []
        })

        expect(space.getDriveAliasAndItem).toHaveBeenCalledWith({ path: '/target/source' })
        expect(mocks.$router.push).toHaveBeenCalledWith({
          params: { driveAliasAndItem: 'personal/target/source' },
          query: { fileId: 'cf-1' }
        })
      })

      it('navigates to the new location when the current folder is moved to a project space root', async () => {
        const currentFolder = getResource({ id: 'cf-1', fileId: 'cf-1', path: '/parent/source' })
        // the location picker posts its target as plain JSON, so a space root arrives without methods
        const targetFolder = { id: 'space-2', driveType: 'project', path: '/' } as SpaceResource
        const projectSpace = mock<SpaceResource>({ id: 'space-2', driveType: 'project' })
        projectSpace.getDriveAliasAndItem.mockImplementation(({ path }) => `project${path}`)
        const { mocks, workerCallback } = await moveResources({
          currentFolder,
          targetFolder,
          transferType: TransferType.MOVE,
          spaces: [projectSpace]
        })

        await workerCallback({ successful: [{ ...currentFolder, path: '/source' }], failed: [] })

        expect(mocks.$router.push).toHaveBeenCalledWith({
          params: { driveAliasAndItem: 'project/source' },
          query: {}
        })
      })

      it('removes moved resources from the view if the current folder was not moved', async () => {
        const resource = getResource({ id: '1', path: '/source/folder-1' })
        const { mocks, workerCallback } = await moveResources({
          resources: [resource],
          transferType: TransferType.MOVE
        })

        await workerCallback({ successful: [resource], failed: [] })

        const { removeResources } = useResourcesStore()
        expect(removeResources).toHaveBeenCalledWith([resource])
        expect(mocks.$router.push).not.toHaveBeenCalled()
      })

      it('does not navigate when the current folder is copied into another space', async () => {
        const currentFolder = getResource({ id: 'cf-1', fileId: 'cf-1', path: '/source' })
        const { mocks, workerCallback } = await moveResources({
          currentFolder,
          transferType: TransferType.COPY
        })

        await workerCallback({ successful: [{ ...currentFolder, path: '/source' }], failed: [] })

        expect(mocks.$router.push).not.toHaveBeenCalled()
      })
    })

    describe('undo', () => {
      const fileA = getResource({ id: 'a', fileId: 'a', path: '/source/a.txt', name: 'a.txt' })
      const fileB = getResource({ id: 'b', fileId: 'b', path: '/source/b.txt', name: 'b.txt' })
      const movedA = { ...fileA, path: '/target/a.txt' }
      const movedB = { ...fileB, path: '/target/b.txt' }

      function pressCtrlZ() {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))
      }

      it('offers an undo that moves the resources back', async () => {
        const { mocks, space, workerCallback, showResultMessage } = await moveResources({
          resources: [fileA],
          transferType: TransferType.MOVE
        })

        await workerCallback({ successful: [movedA], failed: [] })
        mocks.$clientService.webdav.getFileInfo.mockResolvedValue(movedA)
        pressCtrlZ()

        expect(showResultMessage).toHaveBeenCalledTimes(1)
        expect(showResultMessage).toHaveBeenCalledWith(
          [],
          [movedA],
          TransferType.MOVE,
          expect.objectContaining({
            timeout: 7,
            actions: [expect.objectContaining({ name: 'undoMove' })],
            actionOptions: expect.objectContaining({
              movedResources: [{ original: fileA, moved: movedA }]
            })
          })
        )
        await vi.waitFor(() =>
          expect(mocks.$clientService.webdav.moveFiles).toHaveBeenCalledWith(
            space,
            { path: '/target/a.txt' },
            space,
            { path: '/source/a.txt' }
          )
        )
      })

      it('offers the undo only for the successfully moved resources', async () => {
        const { workerCallback, showResultMessage } = await moveResources({
          resources: [fileA, fileB],
          transferType: TransferType.MOVE
        })
        const failed = [{ resourceName: 'b.txt', error: new HttpError('', undefined) }]

        await workerCallback({ successful: [movedA], failed })

        expect(showResultMessage).toHaveBeenCalledWith(
          [],
          [movedA],
          TransferType.MOVE,
          expect.objectContaining({
            actionOptions: expect.objectContaining({
              movedResources: [{ original: fileA, moved: movedA }]
            })
          })
        )
        expect(showResultMessage).toHaveBeenCalledWith(failed, [], TransferType.MOVE)
      })

      it.each([
        { name: 'a copy into another space', transferType: TransferType.COPY, overwrite: false },
        { name: 'a replaced resource', transferType: TransferType.MOVE, overwrite: true }
      ])('offers no undo for $name', async ({ transferType, overwrite }) => {
        const { mocks, workerCallback, showResultMessage } = await moveResources({
          resources: [fileA],
          transferType,
          overwrite
        })

        await workerCallback({ successful: [movedA], failed: [] })
        pressCtrlZ()

        expect(showResultMessage).toHaveBeenCalledTimes(1)
        expect(showResultMessage).toHaveBeenCalledWith([], [movedA], transferType)
        expect(mocks.$clientService.webdav.moveFiles).not.toHaveBeenCalled()
      })

      it('moves back to the original location after the view update changed the resource in the store', async () => {
        const resource = getResource({ id: 'a', fileId: 'a', path: '/source/a.txt', name: 'a.txt' })
        const { mocks, space, workerCallback } = await moveResources({
          resources: [resource],
          transferType: TransferType.MOVE,
          searchLocation: true,
          storeResources: [resource]
        })
        const fetchedResource = { ...resource, path: '/target/a.txt', parentFolderId: 'target' }
        mocks.$clientService.webdav.getFileInfo.mockResolvedValue(fetchedResource)
        vi.mocked(useResourcesStore().upsertResource).mockImplementation((r) => {
          Object.assign(resource, r)
        })
        await workerCallback({ successful: [{ ...resource, path: '/target/a.txt' }], failed: [] })
        expect(resource.path).toBe('/target/a.txt')

        pressCtrlZ()

        await vi.waitFor(() =>
          expect(mocks.$clientService.webdav.moveFiles).toHaveBeenCalledWith(
            space,
            { path: '/target/a.txt' },
            space,
            { path: '/source/a.txt' }
          )
        )
      })

      it('does not move back an earlier move via Ctrl+Z if the latest one offers no undo', async () => {
        const move = await moveResources({ resources: [fileA], transferType: TransferType.MOVE })
        const copy = await moveResources({ resources: [fileB], transferType: TransferType.COPY })
        await move.workerCallback({ successful: [movedA], failed: [] })
        await copy.workerCallback({ successful: [movedB], failed: [] })

        pressCtrlZ()

        expect(move.mocks.$clientService.webdav.moveFiles).not.toHaveBeenCalled()
      })
    })

    describe('isVisible', () => {
      it('returns true for movable resources', () => {
        getWrapper({
          setup: ({ actions }) => {
            expect(
              unref(actions)[0].isVisible({
                space: mock<SpaceResource>(),
                resources: [getResource({ id: '1', storageId: 'space-1' })]
              })
            ).toBeTruthy()
          }
        })
      })

      it('returns false if the resource is locked', () => {
        getWrapper({
          setup: ({ actions }) => {
            expect(
              unref(actions)[0].isVisible({
                space: mock<SpaceResource>(),
                resources: [getResource({ id: '1', locked: true, storageId: 'space-1' })]
              })
            ).toBeFalsy()
          }
        })
      })
      it('returns false for trashed resources', () => {
        getWrapper({
          setup: ({ actions }) => {
            const resource = { ...getResource({ id: '1' }), ddate: '2026-01-01' } as Resource
            expect(
              unref(actions)[0].isVisible({ space: mock<SpaceResource>(), resources: [resource] })
            ).toBeFalsy()
          }
        })
      })
      it('returns false for share list entries', () => {
        getWrapper({
          currentFolder: null,
          setup: ({ actions }) => {
            const resource = { ...getResource({ id: '1' }), sharedWith: [] } as Resource
            expect(
              unref(actions)[0].isVisible({ space: mock<SpaceResource>(), resources: [resource] })
            ).toBeFalsy()
          }
        })
      })
      it('returns true for a share root browsed inside its space', () => {
        getWrapper({
          setup: ({ actions }) => {
            const resource = { ...getResource({ id: '1' }), sharedWith: [] } as Resource
            expect(
              unref(actions)[0].isVisible({ space: mock<SpaceResource>(), resources: [resource] })
            ).toBeTruthy()
          }
        })
      })
      it('returns false for the root of a received share', () => {
        getWrapper({
          setup: ({ actions }) => {
            const resource = getResource({ id: '1', path: '/', isShareRoot: () => true })
            expect(
              unref(actions)[0].isVisible({ space: mock<SpaceResource>(), resources: [resource] })
            ).toBeFalsy()
          }
        })
      })
      it('returns false in search context when resources contain a project space', () => {
        getWrapper({
          searchLocation: true,
          setup: ({ actions }) => {
            const projectSpace = {
              ...getResource({ id: '1', storageId: 'space-1' }),
              type: 'space',
              driveType: 'project'
            } as Resource
            expect(
              unref(actions)[0].isVisible({
                space: mock<SpaceResource>(),
                resources: [projectSpace]
              })
            ).toBeFalsy()
          }
        })
      })
    })
  })
})

function getResource(resource: Partial<Resource>): Resource {
  return {
    ...mock<Resource>({
      path: '/source/folder-1',
      canBeDeleted: () => true,
      isReceivedShare: () => false,
      isMounted: () => false
    }),
    ...resource
  }
}

async function moveResources({
  currentFolder = mock<Resource>({ id: 'cf-1', path: '/source' }),
  resources = [currentFolder],
  targetFolder = getResource({ id: 'target', path: '/target' }),
  transferType,
  overwrite = false,
  searchLocation = false,
  storeResources = [],
  spaces = []
}: {
  currentFolder?: Resource
  resources?: Resource[]
  targetFolder?: Resource
  transferType: TransferType
  overwrite?: boolean
  searchLocation?: boolean
  storeResources?: Resource[]
  spaces?: SpaceResource[]
}) {
  let workerCallback: WorkerCallback
  const showResultMessage = vi.fn().mockReturnValue(mock<Message>())
  const startWorker = vi.fn<StartWorker>((_, callback) => {
    workerCallback = callback as WorkerCallback
  })
  vi.mocked(ResourceTransfer).mockImplementation(
    class {
      getTransferData: () => Promise<unknown>
      showResultMessage = showResultMessage
      constructor(
        _sourceSpace: SpaceResource,
        resourcesToMove: Resource[],
        targetSpace: SpaceResource
      ) {
        const transferData = resourcesToMove.map((resource) => {
          return {
            resource,
            targetSpace,
            path: `/target/${resource.id}`,
            transferType,
            overwrite
          }
        })
        this.getTransferData = vi.fn().mockResolvedValue(transferData)
      }
    } as unknown as typeof ResourceTransfer
  )

  let callbackFn: (resources: Resource[]) => Promise<void>
  const { mocks, space } = getWrapper({
    currentFolder,
    startWorker,
    searchLocation,
    storeResources,
    spaces,
    setup: ({ actions }) => {
      const { dispatchModal } = useModals()
      unref(actions)[0].handler({ space: mock<SpaceResource>(), resources })
      callbackFn = vi.mocked(dispatchModal).mock.calls[0][0].customComponentAttrs()
        .callbackFn as typeof callbackFn
    }
  })

  await callbackFn([targetFolder])
  expect(startWorker).toHaveBeenCalled()

  return { mocks, space, workerCallback, showResultMessage }
}

function getWrapper({
  currentFolder = mock<Resource>({ id: 'cf-1', path: '/source' }),
  searchLocation = false,
  startWorker = vi.fn(),
  storeResources = [],
  spaces = [],
  setup
}: {
  currentFolder?: Resource
  searchLocation?: boolean
  startWorker?: StartWorker
  storeResources?: Resource[]
  spaces?: SpaceResource[]
  setup: (instance: ReturnType<typeof useFileActionsMove>) => Promise<void> | void
}) {
  const routeName = searchLocation ? 'files-common-search' : 'files-spaces-generic'

  const space = mock<SpaceResource>({ id: 'space-1' })
  space.getDriveAliasAndItem.mockImplementation(({ path }) => `personal${path}`)
  vi.mocked(useGetMatchingSpace).mockImplementation(() =>
    useGetMatchingSpaceMock({ getMatchingSpace: () => space })
  )
  vi.mocked(usePasteWorker).mockReturnValue({ startWorker })

  const mocks = {
    ...defaultComponentMocks({
      currentRoute: mock<RouteLocation>({ name: routeName })
    })
  }

  return {
    mocks,
    space,
    wrapper: getComposableWrapper(
      () => {
        vi.mocked(useSpacesStore().getSpace).mockImplementation((id) =>
          spaces.find((space) => space.id === id)
        )
        const instance = useFileActionsMove()
        setup(instance)
      },
      {
        mocks,
        provide: mocks,
        pluginOptions: {
          piniaOptions: {
            spacesState: { spaces: [mock<SpaceResource>({ id: 'space-1' })] },
            resourcesStore: { currentFolder, resources: storeResources }
          }
        }
      }
    )
  }
}
