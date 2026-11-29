import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  ActionExtension,
  eventBus,
  FileAction,
  ResourceIcon,
  resourceDragDataType,
  transferFinishedEventTopic,
  TransferType,
  useExtensionRegistry,
  useMessages,
  useResourcesStore
} from '@opencloud-eu/web-pkg'
import { defaultComponentMocks, defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { flushPromises, RouterLinkStub } from '@vue/test-utils'
import { mock } from 'vitest-mock-extended'
import { defineComponent, h } from 'vue'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import NavTreeNode from '../../../../src/components/SidebarNavTree/NavTreeNode.vue'
import NavTreeRoot from '../../../../src/components/SidebarNavTree/NavTreeRoot.vue'
import { moveFileActionExtensionId } from '../../../../src/composables/extensions/useFileActions'
import type { MoveResourcesOptions } from '../../../../src/composables/resourcesMove'
import { useSidebarNavTreeStore } from '../../../../src/composables/piniaStores'
import { useNavTreeSync } from '../../../../src/composables/sidebarNavTree'
import { getNavTreeIndent, getNavTreeNodeKey } from '../../../../src/helpers/sidebarNavTree'
import { navTreeDragDataType } from '../../../../src/helpers/sidebarNavTreeDrop'

const { moveResources } = vi.hoisted(() => ({ moveResources: vi.fn() }))
vi.mock('../../../../src/composables/resourcesMove', () => ({
  useResourcesMove: () => ({ moveResources })
}))

const space = {
  id: 'space-1',
  driveType: 'personal',
  driveAlias: 'personal/admin',
  getDriveAliasAndItem: ({ path }: Resource) => `personal/admin${path === '/' ? '' : path}`
} as SpaceResource

function folder(path: string) {
  return {
    id: `space-1!${path}`,
    storageId: 'space-1',
    fileId: `space-1!${path}`,
    name: path.split('/').pop(),
    path,
    isFolder: true,
    type: 'folder',
    canUpload: () => true
  } as unknown as Resource
}

function key(path: string) {
  return getNavTreeNodeKey('space-1', path)
}

function dispatchDrag(element: Element, type: string) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', { value: { types: [resourceDragDataType] } })
  element.dispatchEvent(event)
  return event
}

function prepareDrag(draggedResources: Resource[], { isMovable = true } = {}) {
  useResourcesStore().draggedResources = draggedResources
  vi.spyOn(useExtensionRegistry(), 'requestExtensions').mockReturnValue([
    {
      id: moveFileActionExtensionId,
      type: 'action',
      action: mock<FileAction>({ isVisible: () => isMovable, isDisabled: undefined })
    } as ActionExtension
  ])
}

const selectors = {
  row: '.oc-nav-tree-node-row',
  toggle: '.oc-nav-tree-node-toggle',
  children: '.oc-nav-tree-node-children',
  item: '[role="treeitem"]'
}

type Wrapper = ReturnType<typeof getWrapper>['wrapper']
type Mocks = ReturnType<typeof getWrapper>['mocks']

function mockListing(mocks: Mocks, children?: Resource[]) {
  mocks.$clientService.webdav.listFiles.mockResolvedValue({ resource: mock<Resource>(), children })
}

async function toggle(wrapper: Wrapper) {
  await wrapper.find(selectors.toggle).trigger('click')
  await flushPromises()
}

// keeps the tree up to date after transfers like the files app does, removed after each test
const unsubscribes: (() => void)[] = []
const TransferSync = defineComponent({
  setup() {
    unsubscribes.push(useNavTreeSync().subscribe())
    return (): null => null
  }
})

describe('NavTreeNode', () => {
  afterEach(() => {
    unsubscribes.splice(0).forEach((unsubscribe) => unsubscribe())
  })
  it('links to the folder and shows its resource icon and full name as title', () => {
    const resource = folder('/Documents')
    const { wrapper } = getWrapper({ resource })
    expect(wrapper.findComponent(ResourceIcon).props('resource')).toEqual(resource)
    const link = wrapper.findComponent(RouterLinkStub)
    expect(link.props('to')).toMatchObject({
      name: 'files-spaces-generic',
      params: { driveAliasAndItem: 'personal/admin/Documents' },
      query: { fileId: 'space-1!/Documents' }
    })
    const name = link.find('.truncate')
    expect(name.attributes('title')).toBe('Documents')
    expect(name.text()).toBe('Documents')
  })
  it.each([
    { name: 'the node of the current location', location: 'Documents', current: 'location' },
    { name: 'no folder above the current location', location: 'Documents/a/b', current: undefined },
    { name: 'no other node', location: 'Other/Documents', current: undefined }
  ])('highlights $name, without a selection state', ({ location, current }) => {
    const driveAliasAndItem = `personal/admin/${location}`
    const { wrapper } = getWrapper({ resource: folder('/Documents'), driveAliasAndItem })
    const link = wrapper.findComponent(RouterLinkStub)
    expect(link.attributes('aria-current')).toBe(current)
    expect(link.attributes('aria-selected')).toBeUndefined()
    expect(wrapper.find(selectors.row).classes().includes('active')).toBe(!!current)
  })
  it('loads and shows the subfolders when expanded', async () => {
    const { wrapper, mocks } = getWrapper({ resource: folder('/Documents') })
    mockListing(mocks, [folder('/Documents/b'), folder('/Documents/a')])

    await toggle(wrapper)

    expect(mocks.$clientService.webdav.listFiles).toHaveBeenCalledWith(
      space,
      { path: '/Documents' },
      expect.objectContaining({ depth: 1 })
    )
    expect(wrapper.find(selectors.item).attributes('aria-expanded')).toBe('true')
    const children = wrapper
      .findAllComponents(NavTreeNode)
      .filter((node) => node.props('resource').path !== '/Documents')
    expect(children.map((child) => child.props('resource').name)).toEqual(['a', 'b'])
    expect(children[0].props('level')).toBe(1)
  })
  it('shows a loading state while loading the subfolders for the first time', async () => {
    const { wrapper, mocks } = getWrapper({ resource: folder('/Documents') })
    mocks.$clientService.webdav.listFiles.mockReturnValue(new Promise(() => undefined))

    await wrapper.find(selectors.toggle).trigger('click')

    expect(wrapper.find(selectors.toggle).find('.oc-spinner').exists()).toBe(true)
  })
  it('hides the subfolders when collapsed and reloads them when expanded again', async () => {
    const { wrapper, mocks } = getWrapper({ resource: folder('/Documents') })
    mockListing(mocks, [folder('/Documents/a')])
    await toggle(wrapper)

    await toggle(wrapper)
    expect(wrapper.find(selectors.children).exists()).toBe(false)

    await toggle(wrapper)
    expect(mocks.$clientService.webdav.listFiles).toHaveBeenCalledTimes(2)
  })
  it('keeps the chevron of a folder without subfolders, an end node without a group', async () => {
    const { wrapper, mocks } = getWrapper({ resource: folder('/Documents') })
    mockListing(mocks)

    await toggle(wrapper)

    expect(wrapper.find(selectors.toggle).exists()).toBe(true)
    expect(useSidebarNavTreeStore().isExpanded(key('/Documents'))).toBe(true)
    expect(wrapper.find(selectors.children).exists()).toBe(false)
    expect(wrapper.find(selectors.item).attributes('aria-expanded')).toBeUndefined()
    expect(wrapper.find(selectors.item).attributes('aria-owns')).toBeUndefined()
  })
  it('keeps the chevron out of the keyboard and focus order, it is for the mouse', () => {
    const { wrapper } = getWrapper({ resource: folder('/Documents') })
    const toggle = wrapper.find(selectors.toggle)
    const mousedown = new Event('mousedown', { bubbles: true, cancelable: true })
    toggle.element.dispatchEvent(mousedown)

    expect(toggle.attributes('tabindex')).toBe('-1')
    expect(toggle.attributes('aria-hidden')).toBe('true')
    expect(mousedown.defaultPrevented).toBe(true)
  })
  it('stays expandable if loading the subfolders failed, so the next expand retries', async () => {
    const { wrapper, mocks } = getWrapper({ resource: folder('/Documents') })
    mocks.$clientService.webdav.listFiles.mockRejectedValue(new Error('forbidden'))

    await toggle(wrapper)

    expect(wrapper.find(selectors.item).attributes('aria-expanded')).toBe('false')
    expect(useMessages().showErrorMessage).toHaveBeenCalledOnce()
  })
  it('is an end node without chevron as a locked vault, it gets unlocked by opening it', async () => {
    const { wrapper } = getWrapper({ resource: folder('/Documents') })
    useSidebarNavTreeStore().setLocked(key('/Documents'))
    await flushPromises()
    expect(wrapper.find(selectors.toggle).classes()).toContain('invisible')
    expect(wrapper.find(selectors.item).attributes('aria-expanded')).toBeUndefined()
  })
  it('indents the row by its level', () => {
    const { wrapper } = getWrapper({ resource: folder('/a'), level: 6 })
    expect(wrapper.find<HTMLElement>(selectors.row).element.getAttribute('style')).toContain(
      getNavTreeIndent(6)
    )
  })
  describe('aria', () => {
    it('makes the link the treeitem with its level and position, starting collapsed', () => {
      const { wrapper, mocks } = getWrapper({
        resource: folder('/a/b'),
        level: 1,
        posinset: 2,
        setsize: 3
      })
      const item = wrapper.find(selectors.item)
      expect(item.element).toBe(wrapper.findComponent(RouterLinkStub).element)
      expect(item.attributes()).toMatchObject({
        'aria-level': '2',
        'aria-posinset': '2',
        'aria-setsize': '3',
        'aria-expanded': 'false'
      })
      expect(item.attributes('aria-selected')).toBeUndefined()
      expect(wrapper.find('li').attributes('role')).toBe('none')
      // it never drags along the selection of the files view
      expect(item.attributes('draggable')).toBe('false')
      expect(mocks.$clientService.webdav.listFiles).not.toHaveBeenCalled()
    })
    it('puts the subfolders into a group owned by the treeitem', async () => {
      const { wrapper, mocks } = getWrapper({ resource: folder('/Documents') })
      mockListing(mocks, [folder('/Documents/a')])
      await toggle(wrapper)

      const group = wrapper.find(selectors.children)
      expect(group.attributes('role')).toBe('group')
      expect(wrapper.find(selectors.item).attributes('aria-owns')).toBe(group.attributes('id'))
    })
  })

  describe('drag source', () => {
    function startDrag(element: Element) {
      const dataTransfer = { setData: vi.fn(), setDragImage: vi.fn(), types: [] as string[] }
      const event = new Event('dragstart', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'dataTransfer', { value: dataTransfer })
      element.dispatchEvent(event)
      return { event, dataTransfer }
    }

    it('lets a folder be dragged with the ghost element, as a drag out of a folder tree', async () => {
      const resource = folder('/Documents')
      const { wrapper } = getWrapper({ resource, attachTo: document.body })
      const row = wrapper.find(selectors.row)
      expect(row.attributes('draggable')).toBe('true')

      const { dataTransfer } = startDrag(row.element)

      expect(dataTransfer.setData).toHaveBeenCalledWith(navTreeDragDataType, resource.id)
      expect(useResourcesStore().draggedResources).toEqual([resource])
      await flushPromises()
      const ghost = document.querySelector('#ghost-element .resource-ghost-element-name')
      expect(ghost.textContent).toBe('Documents')
      expect(dataTransfer.setDragImage).toHaveBeenCalled()

      row.element.dispatchEvent(new Event('dragend'))
      await flushPromises()
      expect(useResourcesStore().draggedResources).toEqual([])
      expect(document.querySelector('#ghost-element')).toBeNull()
      wrapper.unmount()
    })
    it('does not start a drag on its link or chevron, only the row is the drag source', () => {
      const { wrapper } = getWrapper({ resource: folder('/Documents') })

      const { event, dataTransfer } = startDrag(wrapper.find(selectors.item).element)

      expect(event.defaultPrevented).toBe(true)
      expect(dataTransfer.setData).not.toHaveBeenCalled()
      expect(useResourcesStore().draggedResources).toEqual([])
    })
    it('does not let the root of a space be dragged', () => {
      const root = { ...space, type: 'space', path: '/', name: 'Marketing' } as SpaceResource
      const { wrapper } = getWrapper({ resource: root })
      expect(wrapper.find(selectors.row).attributes('draggable')).toBe('false')
    })
    it('is no drop target for its own drag, which starts on it', async () => {
      const resource = folder('/Documents')
      const { wrapper } = getWrapper({ resource })
      prepareDrag([resource])
      const row = wrapper.find(selectors.row).element
      startDrag(row)
      await flushPromises()

      const event = new Event('dragover', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'dataTransfer', { value: { types: [navTreeDragDataType] } })
      row.dispatchEvent(event)
      await flushPromises()

      expect(event.defaultPrevented).toBe(false)
      expect(wrapper.find('.oc-nav-tree-announcer').text()).toBe('')
      wrapper.unmount()
    })
  })

  describe('drop target', () => {
    it('announces its hints with the one announcer of the tree', async () => {
      const { wrapper, mocks } = getWrapper({ resource: folder('/target') })
      mockListing(mocks, [folder('/target/a'), folder('/target/b')])
      await toggle(wrapper)

      expect(wrapper.findAll('.oc-hidden-announcer')).toHaveLength(1)
    })
    // Vue ignores a bubbled event in listeners attached in the same millisecond, so time passes
    // between mounting and dragging, like it does for real drags
    async function hover(wrapper: Wrapper) {
      vi.advanceTimersByTime(1)
      const event = dispatchDrag(wrapper.find(selectors.row).element, 'dragover')
      await flushPromises()
      vi.runOnlyPendingTimers()
      await flushPromises()
      return event
    }

    function hint(wrapper: Wrapper) {
      return wrapper.find('.oc-nav-tree-announcer').text()
    }

    async function drop(wrapper: Wrapper) {
      vi.advanceTimersByTime(1)
      const row = wrapper.find(selectors.row).element
      dispatchDrag(row, 'dragover')
      dispatchDrag(row, 'drop')
      await flushPromises()
    }

    // like the paste worker: the view callback first, then the finished transfer gets reported
    function mockMove(moved: Resource[]) {
      moveResources.mockImplementation((options: MoveResourcesOptions) => {
        const { resources, onMoved, ...target } = options
        onMoved(moved)
        const transferType = TransferType.MOVE
        const transferData = resources.map((resource) => {
          return { resource, sourceSpace: space, transferType, ...target }
        })
        eventBus.publish(transferFinishedEventTopic, { transferData, successful: moved })
        return Promise.resolve()
      })
    }

    beforeEach(() => {
      vi.useFakeTimers()
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it('expands a collapsed folder and shows a folder that got moved into it', async () => {
      mockMove([folder('/source/a')])
      const { wrapper, mocks } = getWrapper({ resource: folder('/target') })
      mockListing(mocks, [folder('/target/a')])
      prepareDrag([folder('/source/a')])

      await drop(wrapper)

      expect(wrapper.find(selectors.item).attributes('aria-expanded')).toBe('true')
      expect(wrapper.findAll(selectors.item).map((item) => item.text())).toEqual(['target', 'a'])
      wrapper.unmount()
    })
    it.each([
      { isTargetExpanded: true, loaded: ['/target'] },
      { isTargetExpanded: false, loaded: ['/target', '/target/dst', '/target/src'] }
    ])(
      'loads $loaded after a drop (target expanded: $isTargetExpanded), no old paths of moved folders',
      async ({ isTargetExpanded, loaded }) => {
        const { wrapper, mocks } = getWrapper({ resource: folder('/target') })
        const navTreeStore = useSidebarNavTreeStore()
        const moved = folder('/target/src/k1')
        const below = ['/target/src', moved.path, '/target/src/k1/sub', '/target/dst']
        navTreeStore.setFolders(key('/target'), [folder('/target/src'), folder('/target/dst')])
        navTreeStore.setFolders(key('/target/src'), [moved])
        navTreeStore.setFolders(key(moved.path), [folder('/target/src/k1/sub')])
        navTreeStore.setFolders(key('/target/dst'), [])
        below.forEach((path) => navTreeStore.setExpanded(key(path), true))
        navTreeStore.setExpanded(key('/target'), isTargetExpanded)
        mockListing(mocks, [])
        mockMove([moved])
        prepareDrag([moved])

        await drop(wrapper)

        const paths = mocks.$clientService.webdav.listFiles.mock.calls.map(([, { path }]) => path)
        expect(paths.sort()).toEqual(loaded)
        const keys = [...Object.keys(navTreeStore.nodes), ...navTreeStore.expandedKeys]
        expect(keys.filter((k) => k.includes('/k1'))).toEqual([])
        wrapper.unmount()
      }
    )
    it('highlights the folder for resources that can be moved into it', async () => {
      const { wrapper } = getWrapper({ resource: folder('/target') })
      prepareDrag([folder('/source/a')])

      const event = dispatchDrag(wrapper.find(selectors.row).element, 'dragover')
      await wrapper.vm.$nextTick()

      expect(event.defaultPrevented).toBe(true)
      expect(wrapper.find(selectors.row).classes()).toContain('drop-target')
      wrapper.unmount()
    })
    it('announces why resources cannot be moved into the folder', async () => {
      const { wrapper } = getWrapper({ resource: folder('/target') })
      prepareDrag([folder('/source/a')], { isMovable: false })

      const event = await hover(wrapper)

      expect(event.defaultPrevented).toBe(false)
      expect(wrapper.find(selectors.row).classes()).not.toContain('drop-target')
      expect(hint(wrapper)).toBe("One or more items can't be moved")
      wrapper.unmount()
    })
    it('expands the folder once an allowed drag rested on it', async () => {
      const { wrapper, mocks } = getWrapper({ resource: folder('/target') })
      mockListing(mocks, [folder('/target/sub')])
      prepareDrag([folder('/source/a')])

      await hover(wrapper)

      expect(mocks.$clientService.webdav.listFiles).toHaveBeenCalledOnce()
      expect(wrapper.find(selectors.item).attributes('aria-expanded')).toBe('true')
      wrapper.unmount()
    })
    it('reloads the remembered expanded subfolders of a folder it expands', async () => {
      const { wrapper, mocks } = getWrapper({ resource: folder('/target') })
      const navTreeStore = useSidebarNavTreeStore()
      navTreeStore.setFolders(key('/target'), [folder('/target/sub')])
      navTreeStore.setFolders(key('/target/sub'), [])
      navTreeStore.setExpanded(key('/target/sub'), true)
      mocks.$clientService.webdav.listFiles.mockImplementation((_space, { path }) =>
        Promise.resolve({
          resource: mock<Resource>(),
          children: path === '/target' ? [folder('/target/sub')] : []
        })
      )
      prepareDrag([folder('/source/a')])

      await hover(wrapper)

      const paths = mocks.$clientService.webdav.listFiles.mock.calls.map(([, { path }]) => path)
      expect(paths.sort()).toEqual(['/target', '/target/sub'])
      wrapper.unmount()
    })
  })
})

function getWrapper({
  resource,
  level = 0,
  driveAliasAndItem = 'personal/admin',
  attachTo = undefined,
  posinset = 1,
  setsize = 1
}: {
  resource: Resource
  level?: number
  driveAliasAndItem?: string
  attachTo?: HTMLElement
  posinset?: number
  setsize?: number
}) {
  const mocks = defaultComponentMocks({
    currentRoute: {
      name: 'files-spaces-generic',
      params: { driveAliasAndItem }
    } as unknown as RouteLocationNormalizedLoaded
  })

  return {
    mocks,
    // in a tree, which provides the drops and the keyboard
    wrapper: mount(NavTreeRoot, {
      slots: {
        default: () => [
          h(TransferSync),
          h(NavTreeNode, { space, resource, level, posinset, setsize })
        ]
      },
      attachTo,
      global: {
        plugins: [
          ...defaultPlugins({
            piniaOptions: {
              stubActions: false,
              spacesState: { currentSpace: space },
              resourcesStore: { resources: [] }
            }
          })
        ],
        mocks,
        provide: mocks,
        stubs: { RouterLink: RouterLinkStub }
      }
    })
  }
}
