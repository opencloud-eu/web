import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  eventBus,
  ResourceIcon,
  resourceDragDataType,
  transferFinishedEventTopic,
  TransferType,
  useMessages,
  useResourcesStore
} from '@opencloud-eu/web-pkg'
import { OcTreeItem } from '@opencloud-eu/design-system/components'
import { defaultComponentMocks, defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { enableAutoUnmount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import { mock } from 'vitest-mock-extended'
import { defineComponent, h, ref, unref } from 'vue'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import NavTree from '../../../../src/components/SidebarNavTree/NavTree.vue'
import type { MoveResourcesOptions } from '../../../../src/composables/resourcesMove'
import { useSidebarNavTreeStore } from '../../../../src/composables/piniaStores'
import { getNavTreeNodeKey } from '../../../../src/helpers/sidebarNavTree'
import { navTreeDragDataType } from '../../../../src/helpers/sidebarNavTreeDrop'
import {
  folder,
  NavTreeSync,
  personalSpace as space,
  registerMoveAction
} from '../../__fixtures__/sidebarNavTree'

const { moveResources } = vi.hoisted(() => ({ moveResources: vi.fn() }))
vi.mock('../../../../src/composables/resourcesMove', () => ({
  useResourcesMove: () => ({ moveResources })
}))

function key(path: string) {
  return getNavTreeNodeKey('space-1', path)
}

function dispatchDrag(
  element: Element,
  type: string,
  types = [resourceDragDataType],
  items: unknown[] = []
) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', { value: { types, items } })
  element.dispatchEvent(event)
  return event as DragEvent
}

function prepareDrag(draggedResources: Resource[]) {
  useResourcesStore().draggedResources = draggedResources
  registerMoveAction()
}

const selectors = {
  row: '.oc-tree-item-row',
  toggle: '.oc-tree-item-toggle',
  children: '.oc-tree-item-children',
  item: '[role="treeitem"]',
  announcer: '.oc-tree-announcer'
}

type Wrapper = ReturnType<typeof getWrapper>['wrapper']
type Mocks = ReturnType<typeof getWrapper>['mocks']

function mockListing(mocks: Mocks, children?: Resource[]) {
  mocks.$clientService.webdav.listFiles.mockResolvedValue({ resource: mock<Resource>(), children })
}

function treeItem(wrapper: Wrapper) {
  return wrapper.findComponent(OcTreeItem)
}

async function toggle(wrapper: Wrapper) {
  await wrapper.find(selectors.toggle).trigger('click')
  await flushPromises()
}

// the tree follows transfers while mounted, see NavTreeSync
enableAutoUnmount(afterEach)

describe('NavTree', () => {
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
    { name: 'the node of the current location', location: 'Documents', isCurrent: true },
    { name: 'no folder above the current location', location: 'Documents/a/b', isCurrent: false },
    { name: 'no other node', location: 'Other/Documents', isCurrent: false }
  ])('marks $name as current', ({ location, isCurrent }) => {
    const driveAliasAndItem = `personal/admin/${location}`
    const { wrapper } = getWrapper({ resource: folder('/Documents'), driveAliasAndItem })
    expect(treeItem(wrapper).props('isCurrent')).toBe(isCurrent)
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
    const children = wrapper.findAllComponents(OcTreeItem).slice(1)
    expect(children.map((child) => child.find(selectors.item).text())).toEqual(['a', 'b'])
  })
  it('shows a loading state while loading the subfolders for the first time', async () => {
    const { wrapper, mocks } = getWrapper({ resource: folder('/Documents') })
    mocks.$clientService.webdav.listFiles.mockReturnValue(new Promise(() => undefined))

    await wrapper.find(selectors.toggle).trigger('click')

    expect(treeItem(wrapper).props('isLoading')).toBe(true)
  })
  it('refreshes known subfolders silently, without a loading state', async () => {
    const { wrapper, mocks } = getWrapper({ resource: folder('/Documents') })
    mockListing(mocks, [folder('/Documents/a')])
    await toggle(wrapper)
    await toggle(wrapper)
    mocks.$clientService.webdav.listFiles.mockReturnValue(new Promise(() => undefined))

    await wrapper.find(selectors.toggle).trigger('click')

    expect(mocks.$clientService.webdav.listFiles).toHaveBeenCalledTimes(2)
    expect(treeItem(wrapper).props('isLoading')).toBe(false)
    expect(wrapper.findAll(selectors.item).map((item) => item.text())).toContain('a')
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
  it('makes a folder without subfolders an end node', async () => {
    const { wrapper, mocks } = getWrapper({ resource: folder('/Documents') })
    expect(treeItem(wrapper).props('isExpandable')).toBe(true)
    mockListing(mocks)

    await toggle(wrapper)

    expect(useSidebarNavTreeStore().isExpanded(key('/Documents'))).toBe(true)
    expect(treeItem(wrapper).props('isExpandable')).toBe(false)
    expect(treeItem(wrapper).props('hasToggle')).toBe(true)
  })
  it('stays expandable if loading the subfolders failed, so the next expand retries', async () => {
    const { wrapper, mocks } = getWrapper({ resource: folder('/Documents') })
    mocks.$clientService.webdav.listFiles.mockRejectedValue(new Error('forbidden'))

    await toggle(wrapper)

    expect(wrapper.find(selectors.item).attributes('aria-expanded')).toBe('false')
    expect(useMessages().showErrorMessage).toHaveBeenCalledOnce()
  })
  it('does not tell about failing to refresh a folder the user did not expand', async () => {
    const { wrapper, mocks } = getWrapper({ resource: folder('/Documents') })
    const navTreeStore = useSidebarNavTreeStore()
    navTreeStore.setFolders(key('/Documents/a'), [])
    navTreeStore.setExpanded(key('/Documents/a'), true)
    mocks.$clientService.webdav.listFiles.mockImplementation((_, { path }) => {
      return path === '/Documents/a'
        ? Promise.reject(new Error('forbidden'))
        : Promise.resolve({ resource: mock<Resource>(), children: [folder('/Documents/a')] })
    })

    await toggle(wrapper)

    const paths = mocks.$clientService.webdav.listFiles.mock.calls.map(([, { path }]) => path)
    expect(paths).toEqual(['/Documents', '/Documents/a'])
    expect(navTreeStore.isExpanded(key('/Documents/a'))).toBe(false)
    expect(useMessages().showErrorMessage).not.toHaveBeenCalled()
  })
  it('does not load an expanded folder again that got renamed', async () => {
    const { wrapper, mocks, roots } = getWrapper({ resource: folder('/Documents') })
    mockListing(mocks, [folder('/Documents/a')])
    await toggle(wrapper)
    mocks.$clientService.webdav.listFiles.mockClear()

    const renamed = folder('/Papers')
    useSidebarNavTreeStore().renameFolder(space, '/Documents', renamed)
    roots.value = [{ space, resource: renamed }]
    await flushPromises()

    expect(wrapper.findAll(selectors.item).map((item) => item.text())).toEqual(['Papers', 'a'])
    expect(mocks.$clientService.webdav.listFiles).not.toHaveBeenCalled()
  })
  it('keeps the link and drop target of the folders when the list of them gets replaced', async () => {
    const { wrapper, roots } = getWrapper({ resource: folder('/a'), siblings: [folder('/b')] })
    const before = wrapper
      .findAllComponents(OcTreeItem)
      .map((item) => ({ to: item.props('to'), drop: item.props('drop') }))

    roots.value = unref(roots).map((root) => ({ ...root }))
    useResourcesStore().currentFolder = folder('/b')
    await flushPromises()

    const items = wrapper.findAllComponents(OcTreeItem)
    items.forEach((item, index) => {
      expect(item.props('to')).toBe(before[index].to)
      expect(item.props('drop')).toBe(before[index].drop)
    })
  })
  it('is a drop target without an id as long as nothing else is dragged', () => {
    const { wrapper } = getWrapper({ resource: { ...folder('/a'), id: undefined } as Resource })
    expect(wrapper.findComponent(OcTreeItem).props('drop')).toBeDefined()
  })
  it('keeps the link and drop target of a folder while it stays the same', async () => {
    const { wrapper, mocks } = getWrapper({ resource: folder('/a') })
    const child = folder('/a/x')
    mockListing(mocks, [child])
    await toggle(wrapper)
    const { to, drop } = wrapper.findAllComponents(OcTreeItem)[1].props()

    useSidebarNavTreeStore().setFolders(key('/a'), [child])
    await flushPromises()

    const item = wrapper.findAllComponents(OcTreeItem)[1]
    expect(item.props('to')).toBe(to)
    expect(item.props('drop')).toBe(drop)
  })
  it('follows a space that got loaded again', async () => {
    const { wrapper, roots } = getWrapper({ resource: folder('/a') })
    const reloaded = { ...space, driveAlias: 'personal/renamed' } as SpaceResource
    reloaded.getDriveAliasAndItem = ({ path }: Resource) => `personal/renamed${path}`

    roots.value = [{ space: reloaded, resource: unref(roots)[0].resource }]
    await flushPromises()

    expect(wrapper.findComponent(RouterLinkStub).props('to')).toMatchObject({
      params: { driveAliasAndItem: 'personal/renamed/a' }
    })
  })
  it('starts collapsed without loading anything', () => {
    const { wrapper, mocks } = getWrapper({
      resource: folder('/a'),
      siblings: [folder('/b'), folder('/c')]
    })
    expect(wrapper.findAllComponents(OcTreeItem)[1].props('isExpanded')).toBe(false)
    expect(wrapper.findAll(selectors.item)[1].attributes('draggable')).toBe('false')
    expect(mocks.$clientService.webdav.listFiles).not.toHaveBeenCalled()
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
      expect(wrapper.find(selectors.announcer).text()).toBe('')
    })
    it('keeps the other folders of the tree drop targets for a drag of one of them', async () => {
      const { wrapper } = getWrapper({ resource: folder('/a'), siblings: [folder('/b')] })
      startDrag(wrapper.findAll(selectors.row)[0].element)
      await flushPromises()

      const [a, b] = wrapper.findAllComponents(OcTreeItem)
      expect(a.props('drop')).toBeUndefined()
      expect(b.props('drop')).toBeDefined()
    })
  })

  describe('drop target', () => {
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

    async function drop(wrapper: Wrapper) {
      vi.advanceTimersByTime(1)
      const row = wrapper.find(selectors.row).element
      dispatchDrag(row, 'dragover')
      dispatchDrag(row, 'drop')
      await flushPromises()
    }

    // like the paste worker: the finished transfer gets reported, then the view callback runs
    function mockMove(moved: Resource[]) {
      moveResources.mockImplementation((options: MoveResourcesOptions) => {
        const { resources, onMoved, ...target } = options
        const transferType = TransferType.MOVE
        const transferData = resources.map((resource) => {
          return { resource, sourceSpace: space, transferType, ...target }
        })
        eventBus.publish(transferFinishedEventTopic, { transferData, successful: moved })
        onMoved(moved)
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
        // the tree shows the state before the drag starts, and loaded what it shows expanded
        await flushPromises()
        mocks.$clientService.webdav.listFiles.mockClear()

        await drop(wrapper)

        const paths = mocks.$clientService.webdav.listFiles.mock.calls.map(([, { path }]) => path)
        expect(paths.sort()).toEqual(loaded)
        const keys = [...Object.keys(navTreeStore.nodes), ...navTreeStore.expandedKeys]
        expect(keys.filter((k) => k.includes('/k1'))).toEqual([])
      }
    )
    it('accepts resources that can be moved into the folder', async () => {
      const { wrapper } = getWrapper({ resource: folder('/target') })
      prepareDrag([folder('/source/a')])

      const event = dispatchDrag(wrapper.find(selectors.row).element, 'dragover')
      await wrapper.vm.$nextTick()

      expect(event.defaultPrevented).toBe(true)
    })
    describe('files of the operating system', () => {
      function dragFiles(wrapper: Wrapper, type: string) {
        return dispatchDrag(wrapper.find(selectors.row).element, type, ['Files'])
      }

      // a folder of the operating system, as the browser lists it while handling the drop
      function dropFolder(wrapper: Wrapper) {
        const folderItem = { kind: 'file', webkitGetAsEntry: () => ({ isDirectory: true }) }
        const row = wrapper.find(selectors.row).element
        dispatchDrag(row, 'dragover', ['Files'], [folderItem])
        dispatchDrag(row, 'drop', ['Files'], [folderItem])
      }

      it.each([
        { canUpload: true, expanded: 'true' },
        { canUpload: false, expanded: 'false' }
      ])(
        'expands the folder right away when folders get dropped onto it, if it takes them (can upload: $canUpload)',
        async ({ canUpload, expanded }) => {
          const { wrapper, mocks } = getWrapper({ resource: folder('/target', { canUpload }) })
          mockListing(mocks, [folder('/target/sub')])
          vi.advanceTimersByTime(1)

          dropFolder(wrapper)
          await flushPromises()

          expect(wrapper.find(selectors.item).attributes('aria-expanded')).toBe(expanded)
        }
      )

      it('uploads them into the folder', () => {
        const { wrapper, mocks } = getWrapper({ resource: folder('/target') })
        vi.advanceTimersByTime(1)

        expect(dragFiles(wrapper, 'dragover').defaultPrevented).toBe(true)
        const event = dragFiles(wrapper, 'drop')

        expect(mocks.$uppyService.uploadDroppedItems).toHaveBeenCalledExactlyOnceWith(
          event.dataTransfer,
          { space, folder: expect.objectContaining({ path: '/target' }) }
        )
        expect(moveResources).not.toHaveBeenCalled()
      })
      it('refuses them with a hint where the user must not upload', async () => {
        const { wrapper, mocks } = getWrapper({
          resource: folder('/target', { canUpload: false })
        })
        vi.advanceTimersByTime(1)

        expect(dragFiles(wrapper, 'dragover').defaultPrevented).toBe(false)
        await flushPromises()
        vi.runOnlyPendingTimers()
        await flushPromises()
        expect(wrapper.find(selectors.announcer).text()).toContain(
          "You don't have permission to upload here"
        )
        dragFiles(wrapper, 'drop')

        expect(mocks.$uppyService.uploadDroppedItems).not.toHaveBeenCalled()
      })
      it('expands the folder once they rested on it', async () => {
        const { wrapper, mocks } = getWrapper({ resource: folder('/target') })
        mockListing(mocks, [folder('/target/sub')])
        vi.advanceTimersByTime(1)

        dragFiles(wrapper, 'dragover')
        await flushPromises()
        vi.runOnlyPendingTimers()
        await flushPromises()

        expect(wrapper.find(selectors.item).attributes('aria-expanded')).toBe('true')
      })
    })
    it('expands the folder once an allowed drag rested on it', async () => {
      const { wrapper, mocks } = getWrapper({ resource: folder('/target') })
      mockListing(mocks, [folder('/target/sub')])
      prepareDrag([folder('/source/a')])

      await hover(wrapper)

      expect(mocks.$clientService.webdav.listFiles).toHaveBeenCalledOnce()
      expect(wrapper.find(selectors.item).attributes('aria-expanded')).toBe('true')
    })
  })
})

function getWrapper({
  resource,
  siblings = [],
  driveAliasAndItem = 'personal/admin',
  attachTo = undefined
}: {
  resource: Resource
  /** further folders of the first level, listed after the folder */
  siblings?: Resource[]
  driveAliasAndItem?: string
  attachTo?: HTMLElement
}) {
  const mocks = defaultComponentMocks({
    currentRoute: {
      name: 'files-spaces-generic',
      params: { driveAliasAndItem }
    } as unknown as RouteLocationNormalizedLoaded
  })

  const roots = ref([resource, ...siblings].map((root) => ({ space, resource: root })))

  return {
    mocks,
    roots,
    wrapper: mount(
      defineComponent({ render: () => [h(NavTreeSync), h(NavTree, { roots: unref(roots) })] }),
      {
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
      }
    )
  }
}
