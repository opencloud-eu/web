import { OcTreeItem } from '@opencloud-eu/design-system/components'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  eventBus,
  resourcesChangedEventTopic,
  useMessages,
  useResourcesStore
} from '@opencloud-eu/web-pkg'
import { defaultComponentMocks, defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { flushPromises, RouterLinkStub } from '@vue/test-utils'
import { mock } from 'vitest-mock-extended'
import { defineComponent, h, onUnmounted, reactive } from 'vue'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import PersonalNavTree from '../../../../src/components/SidebarNavTree/PersonalNavTree.vue'
import { useSidebarNavTreeStore } from '../../../../src/composables/piniaStores'
import { useNavTreeSync } from '../../../../src/composables/sidebarNavTree'

const personalSpace = {
  id: 'space-1',
  driveType: 'personal',
  driveAlias: 'personal/admin',
  isOwner: () => true,
  getDriveAliasAndItem: ({ path }: Resource) => `personal/admin${path === '/' ? '' : path}`
} as unknown as SpaceResource

function folder(path: string) {
  return {
    id: `space-1!${path}`,
    storageId: 'space-1',
    name: path.split('/').pop(),
    path,
    isFolder: true
  } as Resource
}

describe('PersonalNavTree', () => {
  it('loads and shows the folders of the personal space', async () => {
    const { wrapper } = getWrapper({ folders: { '/': [folder('/b'), folder('/a')] } })
    await flushPromises()

    const nodes = wrapper.findAllComponents(OcTreeItem)
    expect(nodes.map((node) => node.find('[role="treeitem"]').text())).toEqual(['a', 'b'])
    expect(nodes.every((node) => node.props('level') === 0)).toBe(true)
    expect(wrapper.find('[role="tree"]').attributes('aria-label')).toBe('Personal folders')
  })
  it('shows a loading state while loading', () => {
    const { wrapper } = getWrapper()
    expect(wrapper.find('.oc-nav-tree-status .oc-spinner').exists()).toBe(true)
  })
  it('tells if there are no folders', async () => {
    const { wrapper } = getWrapper({ folders: { '/': [] } })
    await flushPromises()
    expect(wrapper.find('.oc-nav-tree-status-message').text()).toBe('No folders yet')
    expect(wrapper.find('.oc-nav-tree-status-hint').text()).toBe(
      'Folders you create will show up here'
    )
  })
  it('tells about a failing load instead of claiming there are no folders', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { wrapper } = getWrapper({ folders: null })
    await flushPromises()

    expect(wrapper.find('.oc-nav-tree-status').exists()).toBe(false)
    expect(useMessages().showErrorMessage).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Failed to load folders' })
    )
  })
  it('reveals the current location, loading the folders above it in parallel', async () => {
    const { wrapper, mocks } = getWrapper({
      driveAliasAndItem: 'personal/admin/a/b',
      folders: { '/': [folder('/a')], '/a': [folder('/a/b')] }
    })
    expect(mocks.$clientService.webdav.listFiles.mock.calls.map(([, { path }]) => path)).toEqual([
      '/',
      '/a'
    ])
    await flushPromises()

    const current = wrapper.find('[aria-current="location"]')
    expect(current.text()).toBe('b')
    expect(mocks.$clientService.webdav.listFiles).toHaveBeenCalledTimes(2)
  })
  it('keeps the subfolders of the folder open in the main view up to date', async () => {
    const { wrapper, resourcesStore } = getWrapper({
      driveAliasAndItem: 'personal/admin/a',
      folders: { '/': [folder('/a')], '/a': [folder('/a/existing')] },
      currentFolder: folder('/a'),
      resources: [folder('/a/existing')]
    })
    await flushPromises()
    await wrapper.find('.oc-tree-item-toggle').trigger('click')
    await flushPromises()

    resourcesStore.resources.push(folder('/a/created'))
    await wrapper.vm.$nextTick()

    const children = wrapper
      .findAllComponents(OcTreeItem)
      .filter((node) => node.props('level') === 1)
    expect(children.map((node) => node.find('[role="treeitem"]').text())).toEqual([
      'created',
      'existing'
    ])
  })
  it('keeps the subfolders of a folder expanded while open in the main view after leaving it', async () => {
    const { wrapper, route, resourcesStore } = getWrapper({
      driveAliasAndItem: 'personal/admin/a',
      folders: { '/': [folder('/a')], '/a': [folder('/a/sub')] },
      currentFolder: folder('/a'),
      resources: [folder('/a/sub')]
    })
    await flushPromises()
    await wrapper.find('.oc-tree-item-toggle').trigger('click')
    await flushPromises()

    await navigate({ route, resourcesStore, path: '/', resources: [folder('/a')] })
    await flushPromises()

    expect(linkNames(wrapper)).toEqual(['a', 'sub'])
  })
  it('reveals a subfolder that got opened from the folder open in the main view', async () => {
    const { wrapper, route, resourcesStore } = getWrapper({
      driveAliasAndItem: 'personal/admin/a',
      folders: { '/': [folder('/a')], '/a': [folder('/a/sub')] },
      currentFolder: folder('/a'),
      resources: [folder('/a/sub')]
    })
    await flushPromises()

    await navigate({ route, resourcesStore, path: '/a/sub', resources: [] })
    await flushPromises()

    expect(linkNames(wrapper)).toEqual(['a', 'sub'])
    expect(wrapper.find('[aria-current="location"]').text()).toBe('sub')
  })
  it('keeps changes made in a folder after leaving it', async () => {
    const sub1 = folder('/x/sub1')
    const { wrapper, route, resourcesStore } = getWrapper({
      driveAliasAndItem: 'personal/admin/x',
      folders: { '/': [folder('/x')], '/x': [folder('/x/sub1')] },
      currentFolder: folder('/x'),
      resources: [sub1]
    })
    await flushPromises()
    await wrapper.find('.oc-tree-item-toggle').trigger('click')
    await flushPromises()

    resourcesStore.resources.push(folder('/x/sub0'))
    resourcesStore.resources.splice(resourcesStore.resources.indexOf(sub1), 1, folder('/x/sub9'))
    await flushPromises()
    await navigate({ route, resourcesStore, path: '/x/sub9', resources: [] })
    await flushPromises()

    expect(linkNames(wrapper)).toEqual(['x', 'sub0', 'sub9'])
    expect(wrapper.find('[aria-current="location"]').text()).toBe('sub9')
  })
  it('keeps a folder created at the top level after navigating into another folder', async () => {
    const { wrapper, route, resourcesStore } = getWrapper({
      folders: { '/': [folder('/Photos')], '/Photos': [] },
      currentFolder: folder('/'),
      resources: [folder('/Photos')]
    })
    await flushPromises()

    resourcesStore.resources.push(folder('/New folder'))
    await flushPromises()
    await navigate({ route, resourcesStore, path: '/Photos', resources: [] })
    await flushPromises()

    expect(linkNames(wrapper)).toEqual(['New folder', 'Photos'])
  })
  it('shows the new name of the current folder renamed via the breadcrumb, still revealed', async () => {
    const { wrapper, route, resourcesStore } = getWrapper({
      driveAliasAndItem: 'personal/admin/a/b',
      folders: { '/': [folder('/a')], '/a': [folder('/a/b')] },
      currentFolder: folder('/a/b'),
      followChanges: true
    })
    await flushPromises()
    expect(linkNames(wrapper)).toEqual(['a', 'b'])

    // like the rename action: the current folder gets its new name, then the route follows
    const renamed = { ...folder('/a/b'), name: 'c', path: '/a/c' } as Resource
    resourcesStore.setCurrentFolder(renamed)
    eventBus.publish(resourcesChangedEventTopic, {
      kind: 'renamed',
      space: personalSpace,
      resource: renamed,
      oldPath: '/a/b'
    })
    route.params.driveAliasAndItem = 'personal/admin/a/c'
    await flushPromises()

    expect(linkNames(wrapper)).toEqual(['a', 'c'])
    expect(wrapper.find('[aria-current="location"]').text()).toBe('c')
  })
  describe('collapsing and expanding again', () => {
    const nested = {
      '/': [folder('/a')],
      '/a': [folder('/a/b')],
      '/a/b': [folder('/a/b/c')]
    }

    async function expandNested(wrapper: ReturnType<typeof getWrapper>['wrapper']) {
      await wrapper.find('.oc-tree-item-toggle').trigger('click')
      await flushPromises()
      await wrapper.findAll('.oc-tree-item-toggle')[1].trigger('click')
      await flushPromises()
    }

    function requestedPaths(mocks: ReturnType<typeof getWrapper>['mocks']) {
      return mocks.$clientService.webdav.listFiles.mock.calls.map(([, { path }]) => path)
    }

    it('keeps the expanded folders of the tree and reloads them', async () => {
      const { wrapper, mocks, remount } = getWrapper({ folders: nested })
      await flushPromises()
      await expandNested(wrapper)
      expect(linkNames(wrapper)).toEqual(['a', 'b', 'c'])

      wrapper.unmount()
      mocks.$clientService.webdav.listFiles.mockClear()
      const expandedAgain = remount()
      await flushPromises()

      expect(linkNames(expandedAgain)).toEqual(['a', 'b', 'c'])
      expect(requestedPaths(mocks).sort()).toEqual(['/', '/a', '/a/b'])
      expandedAgain.unmount()
    })
    it('keeps the expanded subfolders of a folder and reloads them', async () => {
      const { wrapper, mocks } = getWrapper({ folders: nested })
      await flushPromises()
      await expandNested(wrapper)

      await wrapper.find('.oc-tree-item-toggle').trigger('click')
      await flushPromises()
      expect(linkNames(wrapper)).toEqual(['a'])
      mocks.$clientService.webdav.listFiles.mockClear()

      await wrapper.find('.oc-tree-item-toggle').trigger('click')
      await flushPromises()

      expect(linkNames(wrapper)).toEqual(['a', 'b', 'c'])
      expect(requestedPaths(mocks).sort()).toEqual(['/a', '/a/b'])
    })
    it('does not bring back a folder that got moved away meanwhile', async () => {
      const { wrapper, mocks, navTreeStore, remount } = getWrapper({ folders: nested })
      await flushPromises()
      await expandNested(wrapper)
      wrapper.unmount()

      navTreeStore.removeFolder('space-1', '/a/b')
      mocks.$clientService.webdav.listFiles.mockImplementation((_space, { path }) =>
        Promise.resolve({
          resource: mock<Resource>(),
          children: path === '/' ? [folder('/a')] : []
        })
      )
      const expandedAgain = remount()
      await flushPromises()

      expect(linkNames(expandedAgain)).toEqual(['a'])
      expandedAgain.unmount()
    })
  })
})

function linkNames(wrapper: ReturnType<typeof getWrapper>['wrapper']) {
  return wrapper.findAll('.oc-tree-item-link').map((link) => link.text())
}

// the route changes first, the main view clears its list and loads the folder afterwards
async function navigate({
  route,
  resourcesStore,
  path,
  resources
}: {
  route: { params: { driveAliasAndItem: string } }
  resourcesStore: ReturnType<typeof useResourcesStore>
  path: string
  resources: Resource[]
}) {
  route.params.driveAliasAndItem = `personal/admin${path === '/' ? '' : path}`
  await flushPromises()
  resourcesStore.clearResourceList()
  await flushPromises()
  resourcesStore.initResourceList({ currentFolder: folder(path), resources })
}

function getWrapper({
  driveAliasAndItem = 'personal/admin',
  folders = {},
  currentFolder = undefined,
  resources = [],
  followChanges = false
}: {
  driveAliasAndItem?: string
  /** null makes loading fail */
  folders?: Record<string, Resource[]> | null
  currentFolder?: Resource
  resources?: Resource[]
  /** like the files app, which follows own changes for the lifetime of the app */
  followChanges?: boolean
} = {}) {
  const route = reactive({ name: 'files-spaces-generic', params: { driveAliasAndItem } })
  const mocks = defaultComponentMocks({
    currentRoute: route as unknown as RouteLocationNormalizedLoaded
  })
  mocks.$clientService.webdav.listFiles.mockImplementation((_space, { path }) => {
    if (!folders) {
      return Promise.reject(new Error('server error'))
    }
    return Promise.resolve({ resource: mock<Resource>(), children: folders[path] || [] })
  })

  const options = {
    global: {
      plugins: [
        ...defaultPlugins({
          piniaOptions: {
            stubActions: false,
            spacesState: { spaces: [personalSpace], currentSpace: personalSpace },
            resourcesStore: { currentFolder, resources }
          }
        })
      ],
      mocks,
      provide: mocks,
      stubs: { RouterLink: RouterLinkStub }
    }
  }
  const TreeInApp = defineComponent({
    setup() {
      if (followChanges) {
        onUnmounted(useNavTreeSync().subscribe())
      }
      return () => h(PersonalNavTree)
    }
  })
  const wrapper = mount(TreeInApp, options)

  return {
    wrapper,
    // like expanding the tree again, with the same stores
    remount: () => mount(PersonalNavTree, options),
    mocks,
    route,
    navTreeStore: useSidebarNavTreeStore(),
    resourcesStore: useResourcesStore()
  }
}
