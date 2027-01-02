import { Mock } from 'vitest'
import { mock } from 'vitest-mock-extended'
import { unref } from 'vue'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  defaultComponentMocks,
  getComposableWrapper,
  RouteLocation
} from '@opencloud-eu/web-test-helpers'
import {
  eventBus,
  transferFinishedEventTopic,
  TransferType,
  useConfigStore,
  useMessages,
  useResourcesStore
} from '@opencloud-eu/web-pkg'
import {
  MovedResource,
  useFileActionsUndoMove
} from '../../../../../src/composables/actions/files/useFileActionsUndoMove'

const space = mock<SpaceResource>({ id: 'space-1' })
const sourceFolder = mock<Resource>({ id: 'source', fileId: 'source', path: '/source' })
const targetFolder = mock<Resource>({ id: 'target', fileId: 'target', path: '/target' })

function getResource(resource: Partial<Resource>): Resource {
  return {
    ...mock<Resource>({
      canBeDeleted: () => true,
      isReceivedShare: () => false,
      isMounted: () => false
    }),
    ...resource
  }
}

// what getFileInfo returns at the new locations, the moved resources unless a test replaces them
const resourcesAtPath = new Map<string, Resource>()

function getMovedResource({
  id,
  name,
  movedName = name
}: {
  id: string
  name: string
  movedName?: string
}): MovedResource {
  const original = getResource({
    id,
    fileId: id,
    name,
    path: `/source/${name}`,
    parentFolderId: 'source'
  })
  const moved = { ...original, name: movedName, path: `/target/${movedName}` }
  resourcesAtPath.set(moved.path, moved)
  return { original, moved }
}

describe('useFileActionsUndoMove', () => {
  it.each([true, false])('is visible if the resources can be moved back: %s', (canBeDeleted) => {
    const { instance } = getWrapper()
    const movedResource = getMovedResource({ id: '1', name: 'a.txt' })
    movedResource.original.canBeDeleted = () => canBeDeleted

    expect(
      unref(instance.actions)[0].isVisible({
        space,
        targetSpace: space,
        targetFolder,
        movedResources: [movedResource]
      })
    ).toBe(canBeDeleted)
  })

  describe('handler', () => {
    it('moves the resources back to their original location and name without overwriting', async () => {
      const { instance, mocks } = getWrapper()
      const callback = vi.fn()
      const movedResources = [
        getMovedResource({ id: '1', name: 'a.txt' }),
        getMovedResource({ id: '2', name: 'b.txt', movedName: 'b (1).txt' })
      ]

      await unref(instance.actions)[0].handler({
        space,
        targetSpace: space,
        targetFolder,
        movedResources,
        callback
      })

      const { moveFiles } = mocks.$clientService.webdav
      expect(moveFiles).toHaveBeenCalledTimes(2)
      expect(moveFiles).toHaveBeenCalledWith(space, { path: '/target/a.txt' }, space, {
        path: '/source/a.txt'
      })
      expect(moveFiles).toHaveBeenCalledWith(space, { path: '/target/b (1).txt' }, space, {
        path: '/source/b.txt'
      })
      expect(callback).toHaveBeenCalled()
    })

    it('calls the callback before the resources have been moved back', async () => {
      const { instance, mocks } = getWrapper()
      const callback = vi.fn()
      mocks.$clientService.webdav.moveFiles.mockReturnValue(new Promise(() => undefined))

      void unref(instance.actions)[0].handler({
        space,
        targetSpace: space,
        targetFolder,
        movedResources: [getMovedResource({ id: '1', name: 'a.txt' })],
        callback
      })

      await vi.waitFor(() => expect(mocks.$clientService.webdav.moveFiles).toHaveBeenCalled())
      expect(callback).toHaveBeenCalled()
    })

    it('limits the concurrent requests to the configured amount', async () => {
      const { instance, mocks } = getWrapper()
      useConfigStore().options.concurrentRequests.resourceBatchActions = 1
      mocks.$clientService.webdav.moveFiles.mockReturnValue(new Promise(() => undefined))

      void unref(instance.actions)[0].handler({
        space,
        targetSpace: space,
        targetFolder,
        movedResources: [
          getMovedResource({ id: '1', name: 'a.txt' }),
          getMovedResource({ id: '2', name: 'b.txt' })
        ]
      })

      await vi.waitFor(() => expect(mocks.$clientService.webdav.moveFiles).toHaveBeenCalled())
      await new Promise((resolve) => setTimeout(resolve))
      expect(mocks.$clientService.webdav.moveFiles).toHaveBeenCalledTimes(1)
    })

    it('removes the resources from the view if the target folder is the current folder', async () => {
      const { instance } = getWrapper({ currentFolder: targetFolder })
      const movedResource = getMovedResource({ id: '1', name: 'a.txt' })
      useResourcesStore().resources = [movedResource.moved]

      await unref(instance.actions)[0].handler({
        space,
        targetSpace: space,
        targetFolder,
        movedResources: [movedResource]
      })

      const { removeResources, upsertResource } = useResourcesStore()
      expect(removeResources).toHaveBeenCalledWith([movedResource.moved])
      expect(upsertResource).not.toHaveBeenCalled()
    })

    it('moves the resources back from another space', async () => {
      const { instance, mocks } = getWrapper({ currentFolder: targetFolder })
      const targetSpace = mock<SpaceResource>({ id: 'storage$space-2' })
      const movedResource = getMovedResource({ id: 'storage$space-1!1', name: 'a.txt' })
      const listed = {
        ...movedResource.moved,
        id: 'storage$space-2!1',
        fileId: 'storage$space-2!1'
      }
      resourcesAtPath.set(listed.path, listed)
      useResourcesStore().resources = [listed]

      await unref(instance.actions)[0].handler({
        space,
        targetSpace,
        targetFolder,
        movedResources: [movedResource]
      })

      const { getFileInfo, moveFiles } = mocks.$clientService.webdav
      expect(getFileInfo).toHaveBeenCalledWith(targetSpace, { path: '/target/a.txt' })
      expect(moveFiles).toHaveBeenCalledWith(targetSpace, { path: '/target/a.txt' }, space, {
        path: '/source/a.txt'
      })
      expect(useResourcesStore().removeResources).toHaveBeenCalledWith([listed])
    })

    it('adds the resources to the view if their original folder is the current folder', async () => {
      const { instance, mocks } = getWrapper({ currentFolder: sourceFolder })
      const movedResource = getMovedResource({ id: '1', name: 'a.txt' })
      const fetchedResource = mock<Resource>({ id: '1', path: '/source/a.txt' })
      resourcesAtPath.set('/source/a.txt', fetchedResource)

      await unref(instance.actions)[0].handler({
        space,
        targetSpace: space,
        targetFolder,
        movedResources: [movedResource]
      })

      const { removeResources, upsertResource } = useResourcesStore()
      expect(mocks.$clientService.webdav.getFileInfo).toHaveBeenCalledWith(space, {
        path: '/source/a.txt'
      })
      expect(upsertResource).toHaveBeenCalledWith(fetchedResource)
      expect(removeResources).not.toHaveBeenCalled()
    })

    it('does not add the resources to the view if the user navigated away meanwhile', async () => {
      const { instance, mocks } = getWrapper({ currentFolder: sourceFolder })
      const movedResource = getMovedResource({ id: '1', name: 'a.txt' })
      let resolveFetch: (resource: Resource) => void
      mocks.$clientService.webdav.getFileInfo.mockImplementation((_, { path }) => {
        if (path === '/source/a.txt') {
          return new Promise((resolve) => (resolveFetch = resolve))
        }
        return Promise.resolve(resourcesAtPath.get(path))
      })

      const pending = unref(instance.actions)[0].handler({
        space,
        targetSpace: space,
        targetFolder,
        movedResources: [movedResource]
      })
      await vi.waitFor(() => expect(resolveFetch).toBeDefined())
      useResourcesStore().currentFolder = mock<Resource>({ id: 'other', path: '/other' })
      resolveFetch(mock<Resource>({ id: '1', path: '/source/a.txt' }))
      await pending

      expect(useResourcesStore().upsertResource).not.toHaveBeenCalled()
    })

    it('does not move back a resource that has been replaced at the target meanwhile', async () => {
      const { instance, mocks } = getWrapper()
      const movedResource = getMovedResource({ id: '1', name: 'a.txt' })
      resourcesAtPath.set('/target/a.txt', getResource({ fileId: 'new', path: '/target/a.txt' }))
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      await unref(instance.actions)[0].handler({
        space,
        targetSpace: space,
        targetFolder,
        movedResources: [movedResource]
      })

      expect(mocks.$clientService.webdav.moveFiles).not.toHaveBeenCalled()
      expect(useMessages().showErrorMessage).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Failed to undo the move', errors: [expect.any(Error)] })
      )
    })

    it('navigates to the original location if the current folder was moved', async () => {
      const movedResource = getMovedResource({ id: '1', name: 'folder' })
      const { instance, mocks } = getWrapper({ currentFolder: movedResource.moved })
      space.getDriveAliasAndItem.mockImplementation(({ path }) => `personal${path}`)

      await unref(instance.actions)[0].handler({
        space,
        targetSpace: space,
        targetFolder,
        movedResources: [movedResource]
      })

      expect(mocks.$router.push).toHaveBeenCalledWith({
        params: { driveAliasAndItem: 'personal/source/folder' },
        query: { fileId: '1' }
      })
    })

    it('navigates to the new location of the current folder if a folder above it was moved', async () => {
      const movedResource = getMovedResource({ id: '1', name: 'folder' })
      movedResource.original.isFolder = movedResource.moved.isFolder = true
      movedResource.original.storageId = movedResource.moved.storageId = space.id
      const currentFolder = mock<Resource>({
        id: 'inner',
        fileId: 'inner',
        storageId: space.id,
        path: '/target/folder/inner'
      })
      const { instance, mocks } = getWrapper({ currentFolder })
      space.getDriveAliasAndItem.mockImplementation(({ path }) => `personal${path}`)

      await unref(instance.actions)[0].handler({
        space,
        targetSpace: space,
        targetFolder,
        movedResources: [movedResource]
      })

      expect(mocks.$router.push).toHaveBeenCalledWith({
        params: { driveAliasAndItem: 'personal/source/folder/inner' },
        query: { fileId: 'inner' }
      })
    })

    describe('reports the move back like any other move, e.g. for the sidebar folder trees', () => {
      let listener: Mock<(event: unknown) => void>
      let token: string
      beforeEach(() => {
        listener = vi.fn()
        token = eventBus.subscribe(transferFinishedEventTopic, listener)
      })
      afterEach(() => {
        eventBus.unsubscribe(transferFinishedEventTopic, token)
      })

      it('with every requested transfer and the resources that could be moved back', async () => {
        const { instance, mocks } = getWrapper()
        const movedA = getMovedResource({ id: '1', name: 'a' })
        const movedB = getMovedResource({ id: '2', name: 'b', movedName: 'b (1)' })
        movedA.original.storageId = movedB.original.storageId = space.id
        mocks.$clientService.webdav.moveFiles.mockImplementation((_, { path }) => {
          if (path === movedB.moved.path) {
            return Promise.reject(new Error('precondition failed'))
          }
          return Promise.resolve(undefined)
        })
        vi.spyOn(console, 'error').mockImplementation(() => undefined)

        await unref(instance.actions)[0].handler({
          space,
          targetSpace: space,
          targetFolder,
          movedResources: [movedA, movedB]
        })

        const originalFolder = {
          id: 'source',
          storageId: space.id,
          path: '/source',
          isFolder: true
        }
        expect(listener).toHaveBeenCalledOnce()
        expect(listener).toHaveBeenCalledWith({
          transferData: [
            {
              resource: movedA.moved,
              sourceSpace: space,
              targetSpace: space,
              targetFolder: originalFolder,
              path: '/source/a',
              overwrite: false,
              transferType: TransferType.MOVE
            },
            {
              resource: movedB.moved,
              sourceSpace: space,
              targetSpace: space,
              targetFolder: originalFolder,
              path: '/source/b',
              overwrite: false,
              transferType: TransferType.MOVE
            }
          ],
          successful: [movedA.original]
        })
      })

      it('not if nothing could be moved back', async () => {
        const { instance, mocks } = getWrapper()
        mocks.$clientService.webdav.moveFiles.mockRejectedValue(new Error('precondition failed'))
        vi.spyOn(console, 'error').mockImplementation(() => undefined)

        await unref(instance.actions)[0].handler({
          space,
          targetSpace: space,
          targetFolder,
          movedResources: [getMovedResource({ id: '1', name: 'a' })]
        })

        expect(useMessages().showErrorMessage).toHaveBeenCalled()
        expect(listener).not.toHaveBeenCalled()
      })
    })

    it('shows an error and only updates the view for resources that could be moved back', async () => {
      const { instance, mocks } = getWrapper({ currentFolder: targetFolder })
      const movedA = getMovedResource({ id: '1', name: 'a.txt' })
      const movedB = getMovedResource({ id: '2', name: 'b.txt' })
      useResourcesStore().resources = [movedA.moved, movedB.moved]
      const callback = vi.fn()
      const error = new Error('precondition failed')
      mocks.$clientService.webdav.moveFiles.mockImplementation((_, { path }) => {
        if (path === movedB.moved.path) {
          return Promise.reject(error)
        }
        return Promise.resolve(undefined)
      })
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      await unref(instance.actions)[0].handler({
        space,
        targetSpace: space,
        targetFolder,
        movedResources: [movedA, movedB],
        callback
      })

      const { removeResources } = useResourcesStore()
      const { showErrorMessage } = useMessages()
      expect(removeResources).toHaveBeenCalledWith([movedA.moved])
      expect(showErrorMessage).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Failed to undo the move', errors: [error] })
      )
      expect(callback).toHaveBeenCalled()
    })
  })
})

function getWrapper({
  currentFolder = mock<Resource>({ id: 'other', path: '/other' })
}: { currentFolder?: Resource } = {}) {
  const mocks = defaultComponentMocks({
    currentRoute: mock<RouteLocation>({ name: 'files-spaces-generic' })
  })
  mocks.$clientService.webdav.moveFiles.mockResolvedValue(undefined)
  mocks.$clientService.webdav.getFileInfo.mockImplementation((_, { path }) =>
    Promise.resolve(resourcesAtPath.get(path))
  )

  let instance: ReturnType<typeof useFileActionsUndoMove>
  const wrapper = getComposableWrapper(
    () => {
      instance = useFileActionsUndoMove()
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: { piniaOptions: { resourcesStore: { currentFolder } } }
    }
  )

  return { wrapper, mocks, instance }
}
