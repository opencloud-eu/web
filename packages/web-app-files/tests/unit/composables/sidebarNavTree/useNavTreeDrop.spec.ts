import { mock } from 'vitest-mock-extended'
import { HttpError, Resource, SpaceResource } from '@opencloud-eu/web-client'
import { resourceDragDataType, useResourcesStore } from '@opencloud-eu/web-pkg'
import {
  defaultComponentMocks,
  getComposableWrapper,
  RouteLocation
} from '@opencloud-eu/web-test-helpers'
import { useNavTreeDrop } from '../../../../src/composables/sidebarNavTree'
import { useNavTreeLoader } from '../../../../src/composables/sidebarNavTree/useNavTreeLoader'
import { useResourcesMove } from '../../../../src/composables/resourcesMove'
import { navTreeDragDataType } from '../../../../src/helpers/sidebarNavTreeDrop'
import {
  folder,
  getDragEvent,
  getMoveAction,
  registerMoveAction
} from '../../__fixtures__/sidebarNavTree'

vi.mock('../../../../src/composables/resourcesMove')
vi.mock('../../../../src/composables/sidebarNavTree/useNavTreeLoader')

const personalSpace = { id: 'space-1', driveType: 'personal' } as SpaceResource
const shareSpace = { id: 'share-1', driveType: 'share' } as SpaceResource

function projectSpaceRoot(graphPermissions: string[] | undefined) {
  return {
    id: 'space-1',
    driveType: 'project',
    type: 'space',
    path: '/',
    graphPermissions,
    canUpload: () => !!graphPermissions?.length
  } as unknown as SpaceResource
}

describe('useNavTreeDrop', () => {
  describe('drag sources', () => {
    it('accepts resources dragged out of the folder view of a personal or project space', () => {
      const { drop } = getWrapper()
      expect(drop.isAllowed(getDragEvent())).toBe(true)
    })
    it.each(['files-common-favorites', 'files-common-search'])(
      'accepts resources dragged out of %s, without a current space',
      (routeName) => {
        const { drop } = getWrapper({ routeName, currentSpace: null })
        expect(drop.isAllowed(getDragEvent())).toBe(true)
      }
    )
    it.each(['files-spaces-generic', 'files-trash-generic', 'files-shares-with-me'])(
      'accepts folders dragged out of a folder tree, whatever view is open (%s)',
      (routeName) => {
        const { drop } = getWrapper({ routeName, currentSpace: null })
        expect(drop.isAllowed(getDragEvent([navTreeDragDataType]))).toBe(true)
      }
    )
    it.each([
      { name: 'drags without resources', options: { draggedResources: [] }, event: undefined },
      ...['files-shares-with-me', 'files-trash-generic', 'files-public-link'].map((routeName) => ({
        name: `drags out of ${routeName}`,
        options: { routeName, currentSpace: null as SpaceResource },
        event: undefined as DragEvent
      }))
    ])('ignores $name without a hint', ({ options, event }) => {
      const { drop } = getWrapper(options)
      expect(drop.isAllowed(event || getDragEvent())).toBe(false)
      expect(drop.notAllowedMessage(event || getDragEvent())).toBe('')
    })
    it('moves resources dragged out of a share, with paths relative to the share', async () => {
      const share = { id: 'storage$owner!shared', driveType: 'share' } as SpaceResource
      const personal = { id: 'storage$personal', driveType: 'personal' } as SpaceResource
      // stored in the space of the owner, its path is the one in the share
      const draggedResources = [{ ...folder('/target/a'), storageId: 'storage$personal' }]
      const target = { ...folder('/target'), storageId: personal.id } as Resource
      const { drop, moveResources } = getWrapper({
        currentSpace: share,
        targetSpace: personal,
        draggedResources,
        target
      })

      expect(drop.isAllowed(getDragEvent())).toBe(true)
      await drop.handler(getDragEvent())

      expect(moveResources).toHaveBeenCalledWith(
        expect.objectContaining({ resources: draggedResources, sourceSpace: share })
      )
    })
    it('refuses resources dragged out of a share of another storage provider', () => {
      const { drop } = getWrapper({ currentSpace: shareSpace })
      expect(drop.isAllowed(getDragEvent())).toBe(false)
      expect(drop.notAllowedMessage(getDragEvent())).toBe("Items can't be moved to another space")
    })
  })

  describe('refusals', () => {
    it.each([
      {
        name: 'not movable resources',
        options: { isMoveVisible: false },
        message: "One or more items can't be moved"
      },
      {
        name: 'a move action that is not registered',
        options: { isMoveRegistered: false },
        message: "One or more items can't be moved"
      },
      {
        name: 'a folder without upload permission',
        options: { target: folder('/target', { canUpload: false }) },
        message: "You don't have permission to move items here"
      }
    ])('refuses $name with a hint', ({ options, message }) => {
      const { drop } = getWrapper(options)
      expect(drop.isAllowed(getDragEvent())).toBe(false)
      expect(drop.notAllowedMessage(getDragEvent())).toBe(message)
    })
    it('asks the move action about the dragged resources, it resolves their spaces itself', () => {
      const draggedResources = [folder('/source/a')]
      const { drop, moveAction } = getWrapper({ draggedResources })
      drop.isAllowed(getDragEvent())
      expect(moveAction.isVisible).toHaveBeenCalledWith({
        space: null,
        resources: draggedResources
      })
    })
  })

  describe('drop', () => {
    it('moves the dragged resources into the folder', async () => {
      const draggedResources = [folder('/source/a')]
      const target = folder('/target')
      const { drop, moveResources } = getWrapper({ draggedResources, target })

      await drop.handler(getDragEvent())

      expect(moveResources).toHaveBeenCalledWith(
        expect.objectContaining({
          resources: draggedResources,
          targetSpace: personalSpace,
          targetFolder: target
        })
      )
    })

    async function dropAndFail(status: number) {
      const wrapper = getWrapper()
      await wrapper.drop.handler(getDragEvent())
      const error = new HttpError('failed', undefined, status)
      vi.mocked(wrapper.moveResources).mock.calls[0][0].onFailed([{ resourceName: 'a', error }])
      return wrapper
    }

    it.each([
      { status: 404, refreshes: true },
      { status: 409, refreshes: true },
      { status: 403, refreshes: false }
    ])(
      'refreshes the parent of the target after the move failed with $status: $refreshes',
      async ({ status, refreshes }) => {
        const { refreshFolder } = await dropAndFail(status)

        expect(refreshFolder.mock.calls).toEqual(refreshes ? [[personalSpace, '/']] : [])
      }
    )
    describe('after the move', () => {
      async function dropAndMove(successful: Resource[], context = {}) {
        const wrapper = getWrapper()
        await wrapper.drop.handler(getDragEvent(), context)
        vi.mocked(wrapper.moveResources).mock.calls[0][0].onMoved(successful)
        return wrapper
      }

      it('expands what it got dropped onto when a folder got moved into it', async () => {
        const expand = vi.fn()
        await dropAndMove([folder('/source/a')], { expand })
        expect(expand).toHaveBeenCalledOnce()
      })
      it('does not expand it when only files got moved', async () => {
        const expand = vi.fn()
        const file = { ...folder('/source/a.txt'), isFolder: false, type: 'file' } as Resource
        await dropAndMove([file], { expand })
        expect(expand).not.toHaveBeenCalled()
      })
    })
  })

  describe('files of the operating system', () => {
    const osFileDrag = () => getDragEvent(['Files'])

    it.each(['files-spaces-generic', 'files-trash-generic', 'files-shares-with-me'])(
      'accepts them into a folder the user can upload into, whatever view is open (%s)',
      (routeName) => {
        const { drop } = getWrapper({ routeName, currentSpace: null, draggedResources: [] })
        const event = osFileDrag()

        expect(drop.isAllowed(event)).toBe(true)
        expect(drop.notAllowedMessage(event)).toBe('')
        expect(drop.expandsOnDragOver(event)).toBe(true)
      }
    )
    it('refuses them with a hint where the user must not upload, without expanding', () => {
      const { drop } = getWrapper({
        draggedResources: [],
        target: folder('/target', { canUpload: false })
      })
      const event = osFileDrag()

      expect(drop.isAllowed(event)).toBe(false)
      expect(drop.notAllowedMessage(event)).toBe("You don't have permission to upload here")
      expect(drop.expandsOnDragOver(event)).toBe(false)
    })
    it.each([
      { name: 'a folder', target: folder('/target'), targetSpace: personalSpace },
      { name: 'the root of a project space', target: projectSpaceRoot(['createUpload']) }
    ])('uploads them into $name, without moving anything', ({ target, targetSpace }) => {
      // the root of a space is the space itself
      const space = targetSpace || (target as SpaceResource)
      const { drop, moveResources, uppyService } = getWrapper({ target, targetSpace: space })
      const event = osFileDrag()

      expect(drop.isAllowed(event)).toBe(true)
      drop.handler(event)

      expect(uppyService.uploadDroppedItems).toHaveBeenCalledExactlyOnceWith(event.dataTransfer, {
        space,
        folder: target
      })
      expect(moveResources).not.toHaveBeenCalled()
    })
    it.each([
      { name: 'expands it right away when folders got dropped', isDirectory: true, expands: 1 },
      { name: 'does not expand it when only files got dropped', isDirectory: false, expands: 0 }
    ])('$name', ({ isDirectory, expands }) => {
      const { drop } = getWrapper({ draggedResources: [] })
      const entries = [{ isDirectory: false }, { isDirectory }]
      const event = {
        dataTransfer: {
          types: ['Files'],
          items: entries.map((entry) => ({ kind: 'file', webkitGetAsEntry: () => entry }))
        }
      } as unknown as DragEvent
      const expand = vi.fn()

      drop.handler(event, { expand })

      expect(expand).toHaveBeenCalledTimes(expands)
    })
    it('moves resources dragged inside the app that carry files as well', async () => {
      const { drop, moveResources, uppyService } = getWrapper()
      const event = getDragEvent([resourceDragDataType, 'Files'])

      expect(drop.isAllowed(event)).toBe(true)
      await drop.handler(event)

      expect(moveResources).toHaveBeenCalledOnce()
      expect(uppyService.uploadDroppedItems).not.toHaveBeenCalled()
    })
  })

  describe('expandsOnDragOver', () => {
    it('expands for an allowed drag', () => {
      const { drop } = getWrapper()
      expect(drop.expandsOnDragOver(getDragEvent())).toBe(true)
    })
    it('expands the folder the items already are in', () => {
      const { drop } = getWrapper({ draggedResources: [folder('/target/a')] })
      expect(drop.isAllowed(getDragEvent())).toBe(false)
      expect(drop.expandsOnDragOver(getDragEvent())).toBe(true)
    })
    it.each([
      { name: 'other drag sources', options: { routeName: 'files-trash-generic' } },
      { name: 'not movable resources', options: { isMoveVisible: false } },
      {
        name: 'another space',
        options: { targetSpace: { id: 'space-2', driveType: 'project' } as SpaceResource }
      },
      { name: 'a folder dragged onto itself', options: { draggedResources: [folder('/target')] } }
    ])('does not expand for $name', ({ options }) => {
      const { drop } = getWrapper(options)
      expect(drop.expandsOnDragOver(getDragEvent())).toBe(false)
    })
    describe('the root of a project space', () => {
      it.each([
        { name: 'resources', draggedResources: [folder('/source/a')], types: undefined },
        { name: 'files of the operating system', draggedResources: [], types: ['Files'] }
      ])(
        'expands for $name while its permissions are unknown, without taking the drop or a hint, and asks for them once',
        ({ draggedResources, types }) => {
          const root = projectSpaceRoot(undefined)
          const { drop, loadSpacePermissions } = getWrapper({
            draggedResources,
            target: root,
            targetSpace: root
          })
          const event = getDragEvent(types)

          expect(drop.expandsOnDragOver(event)).toBe(true)
          expect(drop.isAllowed(event)).toBe(false)
          expect(drop.notAllowedMessage(event)).toBe('')
          drop.isAllowed(getDragEvent(types))
          expect(loadSpacePermissions).toHaveBeenCalledExactlyOnceWith(root)
        }
      )
      it('does not expand when the user must not move items into the space', () => {
        const root = projectSpaceRoot([])
        const { drop, loadSpacePermissions } = getWrapper({ target: root, targetSpace: root })
        const event = getDragEvent()

        expect(drop.expandsOnDragOver(event)).toBe(false)
        expect(drop.notAllowedMessage(event)).toBe("You don't have permission to move items here")
        expect(loadSpacePermissions).not.toHaveBeenCalled()
      })
    })
  })
})

function getWrapper({
  draggedResources = [folder('/source/a')],
  target = folder('/target'),
  targetSpace = personalSpace,
  currentSpace = personalSpace,
  routeName = 'files-spaces-generic',
  isMoveVisible = true,
  isMoveRegistered = true
}: {
  draggedResources?: Resource[]
  target?: Resource
  targetSpace?: SpaceResource
  currentSpace?: SpaceResource
  routeName?: string
  isMoveVisible?: boolean
  isMoveRegistered?: boolean
} = {}) {
  const moveResources = vi.fn().mockResolvedValue(undefined)
  vi.mocked(useResourcesMove).mockReturnValue({ moveResources })
  const refreshFolder = vi.fn()
  const loadSpacePermissions = vi.fn()
  vi.mocked(useNavTreeLoader).mockReturnValue({
    loadFolders: vi.fn(),
    refreshFolder,
    loadSpacePermissions
  })
  const moveAction = getMoveAction({ isMovable: isMoveVisible })

  const mocks = defaultComponentMocks({ currentRoute: mock<RouteLocation>({ name: routeName }) })
  let result: ReturnType<typeof useNavTreeDrop>
  getComposableWrapper(
    () => {
      registerMoveAction(isMoveRegistered ? moveAction : null)
      useResourcesStore().draggedResources = draggedResources
      result = useNavTreeDrop()
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: { piniaOptions: { spacesState: { currentSpace } } }
    }
  )
  return {
    drop: result.getDropTarget({ space: targetSpace, resource: target }),
    moveAction,
    moveResources,
    refreshFolder,
    loadSpacePermissions,
    uppyService: mocks.$uppyService
  }
}
