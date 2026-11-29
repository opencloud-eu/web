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
  usePersonalNavItemDrag,
  useSpacesNavItemDrag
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

describe('usePersonalNavItemDrag', () => {
  it('moves items of the personal space into its root', async () => {
    const dragged = [resource('/folder/a')]
    const { personalDrag, moveResources } = getWrapper({ currentSpace: personalSpace, dragged })

    expect(personalDrag.drop.isAllowed(getDragEvent())).toBe(true)
    await personalDrag.drop.handler(getDragEvent())

    expect(moveResources).toHaveBeenCalledWith(
      expect.objectContaining({
        resources: dragged,
        targetSpace: personalSpace,
        targetFolder: personalSpace
      })
    )
  })
  it('expands the collapsed Personal item when a folder got moved into the personal space', async () => {
    const { personalDrag, moveResources } = getWrapper({ currentSpace: personalSpace })
    const expand = vi.fn()

    await personalDrag.drop.handler(getDragEvent(), { expand })
    vi.mocked(moveResources).mock.calls[0][0].onMoved([resource('/folder/a')])

    expect(expand).toHaveBeenCalledOnce()
  })
  it('refuses items of a project space with a hint, without expanding', () => {
    const { personalDrag } = getWrapper({
      currentSpace: projectSpace,
      dragged: [resource('/folder/a', 'project-1')]
    })
    expect(personalDrag.drop.isAllowed(getDragEvent())).toBe(false)
    expect(personalDrag.drop.notAllowedMessage(getDragEvent())).toBe(
      "Items can't be moved to another space"
    )
    expect(personalDrag.expandOnDragOver(getDragEvent())).toBe(false)
  })
  it('is no drop target before the spaces got loaded', () => {
    const { personalDrag } = getWrapper({ currentSpace: personalSpace, spaces: [] })
    expect(personalDrag.drop.isAllowed(getDragEvent())).toBe(false)
    expect(personalDrag.expandOnDragOver(getDragEvent())).toBe(false)
  })
})

describe('drags out of favorites and search results', () => {
  it.each(['files-common-favorites', 'files-common-search'])(
    'expands and accepts at Personal for items of the personal space out of %s',
    (routeName) => {
      const { personalDrag, spacesDrag } = getWrapper({
        currentSpace: null,
        routeName,
        dragged: [resource('/a/x'), resource('/b/y')]
      })
      expect(personalDrag.expandOnDragOver(getDragEvent())).toBe(true)
      expect(personalDrag.drop.isAllowed(getDragEvent())).toBe(true)
      expect(spacesDrag.expandOnDragOver(getDragEvent())).toBe(false)
    }
  )
  it('expands Spaces for items of one project space', () => {
    const { personalDrag, spacesDrag } = getWrapper({
      currentSpace: null,
      routeName: 'files-common-search',
      dragged: [resource('/a/x', 'project-1'), resource('/b/y', 'project-1')]
    })
    expect(spacesDrag.expandOnDragOver(getDragEvent())).toBe(true)
    expect(personalDrag.expandOnDragOver(getDragEvent())).toBe(false)
  })
  it('explains at Spaces that items of different spaces cannot go into one', () => {
    const otherProject = { ...projectSpace, id: 'project-2' } as SpaceResource
    const { spacesDrag } = getWrapper({
      currentSpace: null,
      routeName: 'files-common-search',
      spaces: [personalSpace, projectSpace, otherProject],
      dragged: [resource('/a/x', 'project-1'), resource('/b/y', 'project-2')]
    })
    expect(spacesDrag.expandOnDragOver(getDragEvent())).toBe(false)
    expect(spacesDrag.drop.notAllowedMessage(getDragEvent())).toBe(
      "Items can't be moved to another space"
    )
  })
})

describe('useSpacesNavItemDrag', () => {
  it('expands for items of a project space without accepting or explaining anything', () => {
    const { spacesDrag } = getWrapper({
      currentSpace: projectSpace,
      dragged: [resource('/folder/a', 'project-1')]
    })
    expect(spacesDrag.expandOnDragOver(getDragEvent())).toBe(true)
    expect(spacesDrag.drop.isAllowed(getDragEvent())).toBe(false)
    expect(spacesDrag.drop.notAllowedMessage(getDragEvent())).toBe('')
  })
  it('explains that items of the personal space cannot go into a project space', () => {
    const { spacesDrag } = getWrapper({ currentSpace: personalSpace })
    expect(spacesDrag.expandOnDragOver(getDragEvent())).toBe(false)
    expect(spacesDrag.drop.isAllowed(getDragEvent())).toBe(false)
    expect(spacesDrag.drop.notAllowedMessage(getDragEvent())).toBe(
      "Items can't be moved to another space"
    )
  })
  it('stays silent for drags out of other views', () => {
    const { spacesDrag } = getWrapper({
      currentSpace: personalSpace,
      routeName: 'files-trash-generic'
    })
    expect(spacesDrag.drop.notAllowedMessage(getDragEvent())).toBe('')
    expect(spacesDrag.expandOnDragOver(getDragEvent())).toBe(false)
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

  let personalDrag: ReturnType<typeof usePersonalNavItemDrag>
  let spacesDrag: ReturnType<typeof useSpacesNavItemDrag>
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
      personalDrag = usePersonalNavItemDrag()
      spacesDrag = useSpacesNavItemDrag()
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: { piniaOptions: { spacesState: { spaces, currentSpace } } }
    }
  )
  return { personalDrag, spacesDrag, moveResources }
}
