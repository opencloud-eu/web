import { OcTreeItem } from '@opencloud-eu/design-system/components'
import { Resource } from '@opencloud-eu/web-client'
import {
  eventBus,
  resourcesChangedEventTopic,
  useMessages,
  useResourcesStore
} from '@opencloud-eu/web-pkg'
import { defaultComponentMocks, defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { flushPromises, RouterLinkStub } from '@vue/test-utils'
import { mock } from 'vitest-mock-extended'
import { defineComponent, h, reactive } from 'vue'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import PersonalNavTree from '../../../../src/components/SidebarNavTree/PersonalNavTree.vue'
import { folder, NavTreeSync, personalSpace } from '../../__fixtures__/sidebarNavTree'

describe('PersonalNavTree', () => {
  it('loads and shows the folders of the personal space', async () => {
    const { wrapper } = getWrapper({ folders: { '/': [folder('/b'), folder('/a')] } })
    await flushPromises()

    const nodes = wrapper.findAllComponents(OcTreeItem)
    expect(nodes.map((node) => node.find('[role="treeitem"]').text())).toEqual(['a', 'b'])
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
  it('reveals the current location, the tree loads the folders above it level by level', async () => {
    const { wrapper, mocks } = getWrapper({
      driveAliasAndItem: 'personal/admin/a/b',
      folders: { '/': [folder('/a')], '/a': [folder('/a/b')] }
    })
    expect(mocks.$clientService.webdav.listFiles.mock.calls.map(([, { path }]) => path)).toEqual([
      '/'
    ])
    await flushPromises()

    const current = wrapper.find('[aria-current="location"]')
    expect(current.text()).toBe('b')
    expect(mocks.$clientService.webdav.listFiles.mock.calls.map(([, { path }]) => path)).toEqual([
      '/',
      '/a'
    ])
  })
  it('reloads the folder open in the main view when its folders change there', async () => {
    const folders = { '/': [folder('/a')], '/a': [folder('/a/existing')] }
    const { wrapper, resourcesStore } = getWrapper({
      driveAliasAndItem: 'personal/admin/a',
      folders,
      currentFolder: folder('/a'),
      resources: [folder('/a/existing')],
      followChanges: true
    })
    await flushPromises()
    await wrapper.find('.oc-tree-item-toggle').trigger('click')
    await flushPromises()

    // like "New folder": the folder exists on the server and the list in the main view shows it
    folders['/a'].push(folder('/a/created'))
    resourcesStore.resources.push(folder('/a/created'))
    await flushPromises()

    expect(linkNames(wrapper)).toEqual(['a', 'created', 'existing'])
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
  it('shows a folder created at the top level, also after navigating into another folder', async () => {
    const folders = { '/': [folder('/Photos')], '/Photos': [] as Resource[] }
    const { wrapper, route, resourcesStore } = getWrapper({
      folders,
      currentFolder: folder('/'),
      resources: [folder('/Photos')],
      followChanges: true
    })
    await flushPromises()

    folders['/'].push(folder('/New folder'))
    resourcesStore.resources.push(folder('/New folder'))
    await flushPromises()
    await navigate({ route, resourcesStore, path: '/Photos', resources: [] })
    await flushPromises()

    expect(linkNames(wrapper)).toEqual(['New folder', 'Photos'])
  })
  it('shows the new name of the current folder renamed via the breadcrumb, still revealed', async () => {
    const folders = { '/': [folder('/a')], '/a': [folder('/a/b')] }
    const { wrapper, route, resourcesStore } = getWrapper({
      driveAliasAndItem: 'personal/admin/a/b',
      folders,
      currentFolder: folder('/a/b'),
      followChanges: true
    })
    await flushPromises()
    expect(linkNames(wrapper)).toEqual(['a', 'b'])

    // like the rename action: the current folder gets its new name, then the route follows
    const renamed = { ...folder('/a/b'), name: 'c', path: '/a/c' } as Resource
    folders['/a'] = [renamed]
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
      const { wrapper, mocks, remount } = getWrapper({ folders: nested })
      await flushPromises()
      await expandNested(wrapper)
      wrapper.unmount()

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
    render: () => [followChanges ? h(NavTreeSync) : null, h(PersonalNavTree)]
  })
  const wrapper = mount(TreeInApp, options)

  return {
    wrapper,
    // like expanding the tree again, with the same stores
    remount: () => mount(PersonalNavTree, options),
    mocks,
    route,
    resourcesStore: useResourcesStore()
  }
}
