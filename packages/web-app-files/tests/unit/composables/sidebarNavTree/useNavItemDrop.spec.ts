import { unref } from 'vue'
import { mock } from 'vitest-mock-extended'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  ActionExtension,
  resourceDragDataType,
  useExtensionRegistry,
  useResourcesStore
} from '@opencloud-eu/web-pkg'
import {
  defaultComponentMocks,
  getComposableWrapper,
  RouteLocation
} from '@opencloud-eu/web-test-helpers'
import {
  usePersonalNavItemDrop,
  useSpacesNavItemDrop,
  useTrashNavItemDrop
} from '../../../../src/composables/sidebarNavTree'
import { useNavTreeLoader } from '../../../../src/composables/sidebarNavTree/useNavTreeLoader'
import { useResourcesMove } from '../../../../src/composables/resourcesMove'
import { deleteFileActionExtensionId } from '../../../../src/composables/extensions/useFileActions'
import { useFileActionsDelete } from '../../../../src/composables/actions'
import { useFileActionsDeleteResources } from '../../../../src/composables/actions/useFileActionsDeleteResources'
import { navTreeDragDataType } from '../../../../src/helpers/sidebarNavTreeDrop'
import { registerMoveAction } from '../../__fixtures__/sidebarNavTree'

vi.mock('../../../../src/composables/resourcesMove')
vi.mock('../../../../src/composables/sidebarNavTree/useNavTreeLoader')
vi.mock('../../../../src/composables/actions/useFileActionsDeleteResources')

const personalSpace = {
  id: 'personal-1',
  driveType: 'personal',
  type: 'space',
  path: '/',
  isOwner: () => true,
  canUpload: () => true
} as unknown as SpaceResource
const projectSpace = {
  id: 'project-1',
  driveType: 'project',
  type: 'space',
  path: '/',
  canUpload: () => true
} as unknown as SpaceResource

function resource(path: string, storageId = 'personal-1') {
  return { id: path, storageId, path, name: path.split('/').pop(), isFolder: true } as Resource
}

function getDragEvent(types: string[] = [resourceDragDataType]) {
  return { dataTransfer: { types } } as unknown as DragEvent
}

describe('usePersonalNavItemDrop', () => {
  it('moves items of the personal space into its root, expanding the Personal item', async () => {
    const dragged = [resource('/folder/a')]
    const { personalDrop, moveResources } = getWrapper({ currentSpace: personalSpace, dragged })
    const expand = vi.fn()

    expect(personalDrop.isAllowed(getDragEvent())).toBe(true)
    await personalDrop.handler(getDragEvent(), { expand })
    vi.mocked(moveResources).mock.calls[0][0].onMoved(dragged)

    expect(moveResources).toHaveBeenCalledWith(
      expect.objectContaining({
        resources: dragged,
        targetSpace: personalSpace,
        targetFolder: personalSpace
      })
    )
    expect(expand).toHaveBeenCalledOnce()
  })
  it('is no drop target before the spaces got loaded', () => {
    const { personalDrop } = getWrapper({ currentSpace: personalSpace, spaces: [] })
    expect(personalDrop).toBeUndefined()
  })
})

describe('drags out of favorites and search results', () => {
  it.each(['files-common-favorites', 'files-common-search'])(
    'expands and accepts at Personal for items of the personal space out of %s',
    (routeName) => {
      const { personalDrop, spacesDrop } = getWrapper({
        currentSpace: null,
        routeName,
        dragged: [resource('/a/x'), resource('/b/y')]
      })
      expect(personalDrop.expandsOnDragOver(getDragEvent())).toBe(true)
      expect(personalDrop.isAllowed(getDragEvent())).toBe(true)
      expect(spacesDrop.expandsOnDragOver(getDragEvent())).toBe(false)
    }
  )
  it('expands Spaces for items of one project space, Personal refuses them', () => {
    const { personalDrop, spacesDrop } = getWrapper({
      currentSpace: null,
      routeName: 'files-common-search',
      dragged: [resource('/a/x', 'project-1'), resource('/b/y', 'project-1')]
    })
    expect(spacesDrop.expandsOnDragOver(getDragEvent())).toBe(true)
    expect(personalDrop.expandsOnDragOver(getDragEvent())).toBe(false)
    expect(personalDrop.isAllowed(getDragEvent())).toBe(false)
    expect(personalDrop.notAllowedMessage(getDragEvent())).toBe(
      "Items can't be moved to another space"
    )
  })
  it('explains at Spaces that items of different spaces cannot go into one', () => {
    const otherProject = { ...projectSpace, id: 'project-2' } as SpaceResource
    const { spacesDrop } = getWrapper({
      currentSpace: null,
      routeName: 'files-common-search',
      spaces: [personalSpace, projectSpace, otherProject],
      dragged: [resource('/a/x', 'project-1'), resource('/b/y', 'project-2')]
    })
    expect(spacesDrop.expandsOnDragOver(getDragEvent())).toBe(false)
    expect(spacesDrop.notAllowedMessage(getDragEvent())).toBe(
      "Items can't be moved to another space"
    )
  })
})

describe('useSpacesNavItemDrop', () => {
  it('expands for items of a project space without accepting or explaining anything', () => {
    const { spacesDrop } = getWrapper({
      currentSpace: projectSpace,
      dragged: [resource('/folder/a', 'project-1')]
    })
    expect(spacesDrop.expandsOnDragOver(getDragEvent())).toBe(true)
    expect(spacesDrop.isAllowed(getDragEvent())).toBe(false)
    expect(spacesDrop.notAllowedMessage(getDragEvent())).toBe('')
  })
  it('explains that items of the personal space cannot go into a project space', () => {
    const { spacesDrop } = getWrapper({ currentSpace: personalSpace })
    expect(spacesDrop.expandsOnDragOver(getDragEvent())).toBe(false)
    expect(spacesDrop.isAllowed(getDragEvent())).toBe(false)
    expect(spacesDrop.notAllowedMessage(getDragEvent())).toBe(
      "Items can't be moved to another space"
    )
  })
  it('stays silent for drags out of other views', () => {
    const { spacesDrop } = getWrapper({
      currentSpace: personalSpace,
      routeName: 'files-trash-generic'
    })
    expect(spacesDrop.notAllowedMessage(getDragEvent())).toBe('')
    expect(spacesDrop.expandsOnDragOver(getDragEvent())).toBe(false)
  })
})

describe('files of the operating system', () => {
  function getOsFileDragEvent() {
    return { dataTransfer: { types: ['Files'] } } as unknown as DragEvent
  }

  it('uploads them into the root of the personal space at Personal, expanding it', () => {
    const { personalDrop, moveResources, uppyService } = getWrapper({
      currentSpace: null,
      routeName: 'files-trash-generic',
      dragged: []
    })
    const event = getOsFileDragEvent()

    expect(personalDrop.expandsOnDragOver(event)).toBe(true)
    expect(personalDrop.isAllowed(event)).toBe(true)
    personalDrop.handler(event)

    expect(uppyService.uploadDroppedItems).toHaveBeenCalledExactlyOnceWith(event.dataTransfer, {
      space: personalSpace,
      folder: personalSpace
    })
    expect(moveResources).not.toHaveBeenCalled()
  })
  it('expands Spaces without accepting or explaining anything', () => {
    const { spacesDrop } = getWrapper({ currentSpace: personalSpace, dragged: [] })
    const event = getOsFileDragEvent()

    expect(spacesDrop.expandsOnDragOver(event)).toBe(true)
    expect(spacesDrop.isAllowed(event)).toBe(false)
    expect(spacesDrop.notAllowedMessage(event)).toBe('')
  })
})

function getResource(resource: Partial<Resource> = {}) {
  return {
    id: 'file',
    type: 'file',
    storageId: 'space1',
    canBeDeleted: () => true,
    isShareRoot: () => false,
    ...resource
  } as Resource
}

describe('useTrashNavItemDrop', () => {
  it('allows dropping deletable resources', () => {
    getTrashWrapper({
      resources: [getResource(), getResource({ id: 'folder', type: 'folder' })],
      setup: (drop) => {
        expect(drop.isAllowed(getDragEvent())).toBe(true)
      }
    })
  })
  it('allows dropping a folder dragged out of a sidebar folder tree', () => {
    getTrashWrapper({
      resources: [getResource({ id: 'folder', type: 'folder' })],
      setup: (drop) => {
        expect(drop.isAllowed(getDragEvent([navTreeDragDataType]))).toBe(true)
      }
    })
  })
  it.each([
    { name: 'a share root', resource: getResource({ isShareRoot: () => true }) },
    {
      name: 'a resource without delete permission',
      resource: getResource({ canBeDeleted: () => false })
    },
    { name: 'a space', resource: getResource({ type: 'space' }) }
  ])('does not allow dropping when the dragged resources contain $name', ({ resource }) => {
    getTrashWrapper({
      resources: [getResource(), resource],
      setup: (drop) => {
        expect(drop.isAllowed(getDragEvent())).toBe(false)
      }
    })
  })
  it('does not allow dropping a single locked file', () => {
    getTrashWrapper({
      resources: [getResource({ locked: true })],
      setup: (drop) => {
        expect(drop.isAllowed(getDragEvent())).toBe(false)
      }
    })
  })
  it('ignores external file drags', () => {
    getTrashWrapper({
      resources: [getResource()],
      setup: (drop) => {
        expect(drop.isAllowed(getDragEvent(['Files']))).toBe(false)
      }
    })
  })
  it('ignores drags without resources', () => {
    getTrashWrapper({
      resources: [],
      setup: (drop) => {
        expect(drop.isAllowed(getDragEvent())).toBe(false)
      }
    })
  })
  it('explains why resources cannot be dropped', () => {
    getTrashWrapper({
      resources: [getResource()],
      setup: (drop) => {
        expect(drop.notAllowedMessage(getDragEvent())).toBe("One or more items can't be deleted")
      }
    })
  })
  it('explains nothing for external file drags', () => {
    getTrashWrapper({
      resources: [getResource()],
      setup: (drop) => {
        expect(drop.notAllowedMessage(getDragEvent(['Files']))).toBe('')
      }
    })
  })
  it('deletes the dragged resources via the delete action, also of different spaces', () => {
    const filesListDeleteMock = vi.fn()
    // like a drag out of favorites or search results
    const resources = [
      getResource(),
      getResource({ id: 'folder', type: 'folder', storageId: 'space2' })
    ]
    getTrashWrapper({
      resources,
      filesListDeleteMock,
      setup: (drop) => {
        expect(drop.isAllowed(getDragEvent())).toBe(true)
        drop.handler(getDragEvent())
        expect(filesListDeleteMock).toHaveBeenCalledWith(resources)
      }
    })
  })
})

function getTrashWrapper({
  resources,
  filesListDeleteMock = vi.fn(),
  setup
}: {
  resources: Resource[]
  filesListDeleteMock?: (resources: Resource[]) => Promise<void>[]
  setup: (drop: ReturnType<typeof useTrashNavItemDrop>) => void
}) {
  vi.mocked(useFileActionsDeleteResources).mockImplementation(() => ({
    filesList_delete: filesListDeleteMock,
    displayDialog: vi.fn()
  }))
  const mocks = defaultComponentMocks()

  return getComposableWrapper(
    () => {
      const deleteAction = unref(useFileActionsDelete().actions).find(
        ({ name }) => name === 'delete'
      )
      vi.mocked(useExtensionRegistry().requestExtensions).mockReturnValue([
        mock<ActionExtension>({ id: 'other-action' }),
        { id: deleteFileActionExtensionId, type: 'action', action: deleteAction } as ActionExtension
      ])
      useResourcesStore().draggedResources = resources

      setup(useTrashNavItemDrop())
    },
    { mocks, provide: mocks }
  )
}

function getWrapper({
  currentSpace,
  dragged = [resource('/folder/a')],
  spaces = [personalSpace, projectSpace],
  routeName = 'files-spaces-generic'
}: {
  currentSpace: SpaceResource
  dragged?: Resource[]
  spaces?: SpaceResource[]
  routeName?: string
}) {
  const moveResources = vi.fn().mockResolvedValue(undefined)
  vi.mocked(useResourcesMove).mockReturnValue({ moveResources })
  vi.mocked(useNavTreeLoader).mockReturnValue({
    loadFolders: vi.fn(),
    refreshFolder: vi.fn(),
    loadSpacePermissions: vi.fn()
  })
  const mocks = defaultComponentMocks({ currentRoute: mock<RouteLocation>({ name: routeName }) })

  let personalDrop: ReturnType<typeof usePersonalNavItemDrop>
  let spacesDrop: ReturnType<typeof useSpacesNavItemDrop>
  getComposableWrapper(
    () => {
      registerMoveAction()
      useResourcesStore().draggedResources = dragged
      personalDrop = usePersonalNavItemDrop()
      spacesDrop = useSpacesNavItemDrop()
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: { piniaOptions: { spacesState: { spaces, currentSpace } } }
    }
  )
  return {
    personalDrop: unref(personalDrop),
    spacesDrop,
    moveResources,
    uppyService: mocks.$uppyService
  }
}
