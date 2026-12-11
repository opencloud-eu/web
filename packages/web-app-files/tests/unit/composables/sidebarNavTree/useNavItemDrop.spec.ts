import { mock } from 'vitest-mock-extended'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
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
import {
  usePersonalNavItemDrop,
  useSpacesNavItemDrop
} from '../../../../src/composables/sidebarNavTree'
import { useNavTreeLoader } from '../../../../src/composables/sidebarNavTree/useNavTreeLoader'
import { useResourcesMove } from '../../../../src/composables/resourcesMove'
import { moveFileActionExtensionId } from '../../../../src/composables/extensions/useFileActions'

vi.mock('../../../../src/composables/resourcesMove')
vi.mock('../../../../src/composables/sidebarNavTree/useNavTreeLoader')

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

function getDragEvent() {
  return { dataTransfer: { types: [resourceDragDataType] } } as unknown as DragEvent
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
    expect(personalDrop.isAllowed(getDragEvent())).toBe(false)
    expect(personalDrop.expandsOnDragOver(getDragEvent())).toBe(false)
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
      vi.mocked(useExtensionRegistry().requestExtensions).mockReturnValue([
        {
          id: moveFileActionExtensionId,
          type: 'action',
          action: mock<FileAction>({ isVisible: () => true, isDisabled: undefined })
        } as ActionExtension
      ])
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
  return { personalDrop, spacesDrop, moveResources, uppyService: mocks.$uppyService }
}
