import { mock } from 'vitest-mock-extended'
import { HttpError, Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  ActionExtension,
  FileAction,
  resourceDragDataType,
  useExtensionRegistry,
  useResourcesStore
} from '@opencloud-eu/web-pkg'
import {
  defaultComponentMocks,
  getComposableWrapper,
  RouteLocation
} from '@opencloud-eu/web-test-helpers'
import { useNavTreeDrop } from '../../../../src/composables/sidebarNavTree'
import { useNavTreeLoader } from '../../../../src/composables/sidebarNavTree/useNavTreeLoader'
import { useResourcesMove } from '../../../../src/composables/resourcesMove'
import { useSidebarNavTreeStore } from '../../../../src/composables/piniaStores'
import { moveFileActionExtensionId } from '../../../../src/composables/extensions/useFileActions'
import { navTreeDragDataType } from '../../../../src/helpers/sidebarNavTreeDrop'

vi.mock('../../../../src/composables/resourcesMove')
vi.mock('../../../../src/composables/sidebarNavTree/useNavTreeLoader')

const personalSpace = { id: 'space-1', driveType: 'personal' } as SpaceResource
const shareSpace = { id: 'share-1', driveType: 'share' } as SpaceResource

function folder(path: string, { canUpload = true } = {}) {
  return {
    id: `space-1!${path}`,
    storageId: 'space-1',
    path,
    name: path.split('/').pop(),
    isFolder: true,
    type: 'folder',
    canUpload: () => canUpload
  } as unknown as Resource
}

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

function getDragEvent(types: string[] = [resourceDragDataType]) {
  return { dataTransfer: { types } } as unknown as DragEvent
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
    it('accepts search results of different folders', () => {
      const { drop } = getWrapper({
        routeName: 'files-common-search',
        currentSpace: null,
        draggedResources: [folder('/source/a'), folder('/other/b')]
      })
      expect(drop.isAllowed(getDragEvent())).toBe(true)
    })
    it.each([
      { name: 'external file drags', options: {}, event: getDragEvent(['Files']) },
      { name: 'drags without resources', options: { draggedResources: [] }, event: undefined },
      ...['files-shares-with-me', 'files-trash-generic', 'files-public-link'].map((routeName) => ({
        name: `drags out of ${routeName}`,
        options: { routeName, currentSpace: null as SpaceResource },
        event: undefined as DragEvent
      })),
      {
        name: 'drags out of a share',
        options: { currentSpace: shareSpace },
        event: undefined
      }
    ])('ignores $name without a hint', ({ options, event }) => {
      const { drop } = getWrapper(options)
      expect(drop.isAllowed(event || getDragEvent())).toBe(false)
      expect(drop.notAllowedMessage(event || getDragEvent())).toBe('')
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
        name: 'a disabled move action',
        options: { isMoveRegistered: false },
        message: "One or more items can't be moved"
      },
      {
        name: 'a folder without upload permission',
        options: { target: folder('/target', { canUpload: false }) },
        message: "You don't have permission to move items here"
      },
      {
        name: 'another space',
        options: { targetSpace: { id: 'space-2', driveType: 'project' } as SpaceResource },
        message: "Items can't be moved to another space"
      }
    ])('refuses $name with a hint', ({ options, message }) => {
      const { drop } = getWrapper(options)
      expect(drop.isAllowed(getDragEvent())).toBe(false)
      expect(drop.notAllowedMessage(getDragEvent())).toBe(message)
    })
    it('asks the move action with the source space and the dragged resources', () => {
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
    it('does not move on a drop that is not allowed', async () => {
      const { drop, moveResources } = getWrapper({ isMoveVisible: false })
      await drop.handler(getDragEvent())
      expect(moveResources).not.toHaveBeenCalled()
    })

    async function dropAndFail(status: number | undefined, started: boolean) {
      const wrapper = getWrapper()
      await wrapper.drop.handler(getDragEvent())
      const error = new HttpError('failed', undefined, status)
      vi.mocked(wrapper.moveResources).mock.calls[0][0].onFailed([{ resourceName: 'a', error }], {
        started
      })
      return wrapper
    }

    it('forgets the target when it is gone, e.g. deleted by someone else', async () => {
      const { navTreeStore, refreshFolder } = await dropAndFail(404, false)

      expect(navTreeStore.removeFolder).toHaveBeenCalledWith('space-1', '/target')
      expect(refreshFolder).toHaveBeenCalledExactlyOnceWith(personalSpace, '/')
    })
    it.each([
      { status: 409, refreshes: true },
      { status: 403, refreshes: false },
      { status: 423, refreshes: false },
      { status: undefined, refreshes: false }
    ])(
      'keeps the target when the move failed otherwise ($status), refreshing its parent: $refreshes',
      async ({ status, refreshes }) => {
        const { navTreeStore, refreshFolder } = await dropAndFail(status, false)

        expect(navTreeStore.removeFolder).not.toHaveBeenCalled()
        expect(refreshFolder).toHaveBeenCalledTimes(refreshes ? 1 : 0)
      }
    )
    it.each([
      { status: 409, refreshes: true },
      { status: 404, refreshes: true },
      { status: 507, refreshes: false }
    ])(
      'keeps the target when the move itself failed with $status, refreshing its parent: $refreshes',
      async ({ status, refreshes }) => {
        const { navTreeStore, refreshFolder } = await dropAndFail(status, true)

        expect(navTreeStore.removeFolder).not.toHaveBeenCalled()
        expect(refreshFolder).toHaveBeenCalledTimes(refreshes ? 1 : 0)
        if (refreshes) {
          expect(refreshFolder).toHaveBeenCalledWith(personalSpace, '/')
        }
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

  it('makes the root of the own space a drop target', () => {
    const rootOfSpace = {
      ...personalSpace,
      type: 'space',
      path: '/',
      canUpload: () => true
    } as unknown as SpaceResource
    const { drop } = getWrapper({ target: rootOfSpace, targetSpace: rootOfSpace })
    expect(drop.isAllowed(getDragEvent())).toBe(true)
  })
  describe('canExpandOnDragOver', () => {
    it('expands for an allowed drag', () => {
      const { canExpandOnDragOver } = getWrapper()
      expect(canExpandOnDragOver(getDragEvent())).toBe(true)
    })
    it('expands the folder the items already are in', () => {
      const { drop, canExpandOnDragOver } = getWrapper({
        draggedResources: [folder('/target/a')]
      })
      expect(drop.isAllowed(getDragEvent())).toBe(false)
      expect(canExpandOnDragOver(getDragEvent())).toBe(true)
      // the nodes of the trees expand by their drop target
      expect(drop.expandsOnDragOver(getDragEvent())).toBe(true)
    })
    it('does not expand for other drag sources', () => {
      const { canExpandOnDragOver } = getWrapper({ routeName: 'files-trash-generic' })
      expect(canExpandOnDragOver(getDragEvent())).toBe(false)
    })
    describe('the root of a project space', () => {
      it('expands while its permissions are unknown, and loads them', () => {
        const root = projectSpaceRoot(undefined)
        const { drop, canExpandOnDragOver, loadSpacePermissions } = getWrapper({
          target: root,
          targetSpace: root
        })
        const event = getDragEvent()

        expect(canExpandOnDragOver(event)).toBe(true)
        expect(drop.isAllowed(event)).toBe(false)
        expect(drop.notAllowedMessage(event)).toBe('')
        canExpandOnDragOver(getDragEvent())
        expect(loadSpacePermissions).toHaveBeenCalledExactlyOnceWith(root)
      })
      it('asks for them again with the next drag, e.g. after the request failed', () => {
        const root = projectSpaceRoot(undefined)
        const { canExpandOnDragOver, loadSpacePermissions } = getWrapper({
          target: root,
          targetSpace: root
        })

        canExpandOnDragOver(getDragEvent())
        document.dispatchEvent(new Event('dragstart'))
        canExpandOnDragOver(getDragEvent())

        expect(loadSpacePermissions).toHaveBeenCalledTimes(2)
      })
      it('does not expand when the user must not move items into the space', () => {
        const root = projectSpaceRoot([])
        const { drop, canExpandOnDragOver, loadSpacePermissions } = getWrapper({
          target: root,
          targetSpace: root
        })
        const event = getDragEvent()

        expect(canExpandOnDragOver(event)).toBe(false)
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
  const moveAction = mock<FileAction>({ isVisible: vi.fn(() => isMoveVisible) })
  moveAction.isDisabled = undefined

  const mocks = defaultComponentMocks({ currentRoute: mock<RouteLocation>({ name: routeName }) })
  let result: ReturnType<typeof useNavTreeDrop>
  let navTreeStore: ReturnType<typeof useSidebarNavTreeStore>
  getComposableWrapper(
    () => {
      vi.mocked(useExtensionRegistry().requestExtensions).mockReturnValue([
        mock<ActionExtension>({ id: 'other-action' }),
        ...(isMoveRegistered
          ? [
              {
                id: moveFileActionExtensionId,
                type: 'action',
                action: moveAction
              } as ActionExtension
            ]
          : [])
      ])
      useResourcesStore().draggedResources = draggedResources
      navTreeStore = useSidebarNavTreeStore()
      result = useNavTreeDrop()
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: { piniaOptions: { spacesState: { currentSpace } } }
    }
  )
  const dropTarget = { space: targetSpace, resource: target }
  return {
    drop: result.getDropTarget(dropTarget),
    canExpandOnDragOver: (event: DragEvent) => result.canExpandOnDragOver(event, dropTarget),
    moveAction,
    moveResources,
    refreshFolder,
    loadSpacePermissions,
    navTreeStore
  }
}
