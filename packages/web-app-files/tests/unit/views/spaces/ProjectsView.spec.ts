import ProjectsView from '../../../../src/views/spaces/ProjectsView.vue'
import { mock } from 'vitest-mock-extended'
import { nextTick } from 'vue'
import {
  queryItemAsString,
  useExtensionRegistry,
  FolderViewExtension,
  ResourceTable,
  ResourceTiles,
  FileSideBar,
  eventBus,
  useMessages,
  useResourcesStore,
  useSpacesStore,
  SpacesStore,
  SortField
} from '@opencloud-eu/web-pkg'

import {
  defaultPlugins,
  mount,
  defaultComponentMocks,
  defaultStubs,
  RouteLocation,
  PiniaMockOptions
} from '@opencloud-eu/web-test-helpers'
import { AbilityRule, SpaceResource } from '@opencloud-eu/web-client'
import { folderViewsProjectSpacesExtensionPoint } from '../../../../src/extensionPoints'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  queryItemAsString: vi.fn(),
  appDefaults: vi.fn(),
  useFileActions: vi.fn()
}))

enableAutoUnmount(afterEach)

const spacesResources = [
  {
    id: '1',
    name: 'Some space',
    driveType: 'project',
    description: 'desc',
    path: '',
    type: 'space',
    isFolder: true,
    disabled: false,
    getDriveAliasAndItem: () => '1'
  },
  {
    id: '2',
    name: 'Some other space',
    driveType: 'project',
    description: 'desc',
    path: '',
    type: 'space',
    isFolder: true,
    disabled: false,
    getDriveAliasAndItem: () => '2'
  },
  {
    id: '3',
    name: 'Some disabled space',
    driveType: 'project',
    description: 'desc',
    path: '',
    type: 'space',
    isFolder: true,
    disabled: true,
    getDriveAliasAndItem: () => '2'
  }
] as unknown as SpaceResource[]

const manySpaces = Array.from({ length: 130 }, (_, i) => {
  const id = String(i + 1).padStart(3, '0')
  return { ...spacesResources[0], id, name: `Space ${id}`, getDriveAliasAndItem: () => id }
}) as unknown as SpaceResource[]

describe('Projects view', () => {
  it('appBar always present', () => {
    const { wrapper } = getMountedWrapper()
    expect(wrapper.find('app-bar-stub').exists()).toBeTruthy()
  })
  it('sideBar always present', () => {
    const { wrapper } = getMountedWrapper()
    expect(wrapper.find('file-side-bar-stub').exists()).toBeTruthy()
  })
  describe('different files view states', () => {
    it('shows the loading spinner during loading', () => {
      const { wrapper } = getMountedWrapper()
      expect(wrapper.find('oc-spinner-stub').exists()).toBeTruthy()
    })
    it('shows the no-content-message after loading', async () => {
      const { wrapper } = getMountedWrapper()
      await flushPromises()
      expect(wrapper.find('oc-spinner-stub').exists()).toBeFalsy()
      expect(wrapper.find('.no-content-message').exists()).toBeTruthy()
    })
    it('lists all available project spaces', async () => {
      const spaces = spacesResources
      const { wrapper } = getMountedWrapper({ spaces })
      await flushPromises()
      expect(wrapper.html()).toMatchSnapshot()
      expect(wrapper.find('.no-content-message').exists()).toBeFalsy()
      expect(wrapper.find('.spaces-table').exists()).toBeTruthy()
    })
    it('shows only filtered spaces if filter applied', async () => {
      const { wrapper } = getMountedWrapper({ spaces: spacesResources, stubAppBar: false })
      await flushPromises()
      wrapper.find('input').setValue('Some other space')
      await nextTick()
      expect(wrapper.findAll('tbody tr').length).toEqual(1)
    })
    it('shows only enabled spaces if includeDisabled filter is not applied', async () => {
      const { wrapper } = getMountedWrapper({ spaces: spacesResources })
      await flushPromises()
      await nextTick()
      expect(wrapper.findAll('tbody tr').length).toEqual(2)
    })
    it('shows all spaces if includeDisabled filter is applied', async () => {
      const { wrapper } = getMountedWrapper({ spaces: spacesResources, includeDisabled: true })
      await flushPromises()
      await nextTick()
      expect(wrapper.findAll('tbody tr').length).toEqual(3)
    })
  })
  describe('sorting', () => {
    afterEach(() => {
      window.localStorage.clear()
    })

    it('renders the filtered spaces sorted by name', async () => {
      const { wrapper } = getMountedWrapper({ spaces: spacesResources })
      await flushPromises()
      const resources = wrapper.findComponent(ResourceTable).props('resources')
      expect(resources.map(({ id }) => id)).toEqual(['2', '1'])
    })
    it('sorts unrestricted spaces as the largest total quota', async () => {
      const spaces = [
        { ...spacesResources[0], id: 'small', spaceQuota: { total: 10 } },
        { ...spacesResources[0], id: 'unrestricted', spaceQuota: { total: 0 } },
        { ...spacesResources[0], id: 'large', spaceQuota: { total: 1000 } }
      ] as unknown as SpaceResource[]
      window.localStorage.setItem('oc-options_files-spaces-projects_sort-by', 'totalQuota')
      window.localStorage.setItem('oc-options_files-spaces-projects_sort-dir', 'desc')
      const { wrapper } = getMountedWrapper({ spaces })
      await flushPromises()
      const resources = wrapper.findComponent(ResourceTable).props('resources')
      expect(resources.map(({ id }) => id)).toEqual(['unrestricted', 'large', 'small'])
    })
    describe('members', () => {
      const spaces = [
        { ...spacesResources[0], id: 'few', name: 'A', root: { permissions: [{}] } },
        { ...spacesResources[0], id: 'many', name: 'B', root: { permissions: [{}, {}, {}] } }
      ] as unknown as SpaceResource[]

      it.each(['resource-table', 'resource-tiles'])(
        'offers no members sorting in the %s view',
        async (viewMode) => {
          const { wrapper } = getMountedWrapper({ spaces, viewMode })
          await flushPromises()
          const view = viewMode === 'resource-tiles' ? ResourceTiles : ResourceTable
          const sortFields = wrapper.findComponent(view).props('sortFields') as SortField[]
          expect(sortFields.length).toBeGreaterThan(0)
          expect(sortFields.map(({ name }) => name)).not.toContain('members')
        }
      )
      it('does not sort by members if sorting by members is stored', async () => {
        window.localStorage.setItem('oc-options_files-spaces-projects_sort-by', 'members')
        window.localStorage.setItem('oc-options_files-spaces-projects_sort-dir', 'desc')
        const { wrapper } = getMountedWrapper({ spaces, viewMode: 'resource-tiles' })
        await flushPromises()
        const tiles = wrapper.findComponent(ResourceTiles)
        expect(tiles.props('resources').map(({ id }) => id)).toEqual(['few', 'many'])
      })
    })
  })
  describe('failed load', () => {
    beforeEach(() => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
    })

    it('shows an error message and keeps listing the known spaces', async () => {
      const error = new Error('Request failed with status code 500')
      getMountedWrapper({
        spaces: spacesResources,
        reloadProjectSpaces: () => Promise.reject(error)
      })
      await flushPromises()
      const { showErrorMessage } = useMessages()
      expect(showErrorMessage).toHaveBeenCalledWith({
        title: 'Failed to load spaces',
        errors: [error]
      })
      const { initResourceList } = useResourcesStore()
      expect(initResourceList).toHaveBeenCalledWith({
        currentFolder: null,
        resources: spacesResources
      })
    })
    it('stays silent when leaving the view cancels the load', async () => {
      const { wrapper } = getMountedWrapper({
        spaces: spacesResources,
        reloadProjectSpaces: ({ signal }) =>
          new Promise((_, reject) => {
            signal.addEventListener('abort', () =>
              reject(new DOMException('The operation was aborted.', 'AbortError'))
            )
          })
      })
      await flushPromises()
      wrapper.unmount()
      await flushPromises()
      const { showErrorMessage } = useMessages()
      expect(showErrorMessage).not.toHaveBeenCalled()
    })
  })
  it('switches only once to the page of a space that is on another page', async () => {
    const { mocks } = getMountedWrapper({ spaces: manySpaces, query: {} })
    await flushPromises()
    mocks.$router.push.mockClear()
    mocks.$router.push.mockReturnValue(new Promise(() => undefined))

    eventBus.publish('app.files.navigate.page', {
      resourceId: '121',
      forceScroll: true,
      topbarElement: 'files-app-bar'
    })

    expect(mocks.$router.push).toHaveBeenCalledTimes(1)
    expect(mocks.$router.push).toHaveBeenCalledWith(
      expect.objectContaining({ query: expect.objectContaining({ page: 2 }) })
    )
  })
  describe('keyboard navigation', () => {
    it('selects only the spaces of the current page on select all', async () => {
      getMountedWrapper({ spaces: manySpaces, query: {} })
      await flushPromises()
      const resourcesStore = useResourcesStore()

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true }))

      const visibleIds = manySpaces.slice(0, 100).map(({ id }) => id)
      expect(resourcesStore.setSelection).toHaveBeenCalledWith(visibleIds)
    })
    it('does not move the selection beyond the last space of the current page', async () => {
      getMountedWrapper({ spaces: manySpaces, query: {} })
      await flushPromises()
      const resourcesStore = useResourcesStore()
      resourcesStore.latestSelectedId = '100'

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))

      expect(resourcesStore.setSelection).not.toHaveBeenCalled()
    })
  })
  it('should not pass selected resource as space to sidebar when driveType is not "project"', () => {
    const resource = mock<SpaceResource>({
      id: 'selected-resource',
      name: 'Personal',
      driveType: 'personal'
    })
    const { wrapper } = getMountedWrapper({
      store: { resourcesStore: { resources: [resource], selectedIds: ['selected-resource'] } }
    })

    const fileSideBar = wrapper.findComponent<typeof FileSideBar>('file-side-bar-stub')
    expect(fileSideBar.props('space')).toStrictEqual(null)
  })
  it('should pass selected resource as space to sidebar when driveType is "project"', () => {
    const resource = mock<SpaceResource>({
      id: 'selected-resource',
      name: 'Project',
      driveType: 'project'
    })
    const { wrapper } = getMountedWrapper({
      store: { resourcesStore: { resources: [resource], selectedIds: ['selected-resource'] } }
    })

    const fileSideBar = wrapper.findComponent<typeof FileSideBar>('file-side-bar-stub')
    expect(fileSideBar.props('space')).not.toStrictEqual(null)
  })
})

function getMountedWrapper({
  mocks = {},
  spaces = [],
  abilities = [],
  stubAppBar = true,
  includeDisabled = false,
  query,
  store = {},
  reloadProjectSpaces,
  viewMode = 'resource-table'
}: {
  mocks?: Record<string, unknown>
  spaces?: SpaceResource[]
  abilities?: AbilityRule[]
  stubAppBar?: boolean
  includeDisabled?: boolean
  query?: Record<string, string>
  store?: PiniaMockOptions
  reloadProjectSpaces?: SpacesStore['reloadProjectSpaces']
  viewMode?: string
} = {}) {
  window.localStorage.setItem('oc-options_view-mode', viewMode)
  window.localStorage.setItem('oc-options_tiles-size', '1')
  const plugins = defaultPlugins({
    abilities,
    piniaOptions: {
      spacesState: { spaces },
      resourcesStore: { resources: spaces, areDisabledSpacesShown: includeDisabled },
      ...store
    }
  })

  if (reloadProjectSpaces) {
    vi.mocked(useSpacesStore().reloadProjectSpaces).mockImplementation(reloadProjectSpaces)
  }

  vi.mocked(queryItemAsString).mockImplementation(() => includeDisabled.toString())
  vi.mocked(queryItemAsString).mockImplementation(() => 'resource-table')

  const extensions = [
    {
      id: 'com.github.opencloud-eu.web.files.folder-view.resource-table',
      type: 'folderView',
      extensionPointIds: [folderViewsProjectSpacesExtensionPoint.id],
      folderView: {
        name: 'resource-table',
        label: 'Switch to default view',
        icon: {
          name: 'menu-line',
          fillType: 'none'
        },
        component: ResourceTable
      }
    },
    {
      id: 'com.github.opencloud-eu.web.files.folder-view.resource-tiles',
      type: 'folderView',
      extensionPointIds: [folderViewsProjectSpacesExtensionPoint.id],
      folderView: {
        name: 'resource-tiles',
        label: 'Switch to tiles view',
        icon: {
          name: 'menu-line',
          fillType: 'none'
        },
        component: ResourceTiles
      }
    }
  ] satisfies FolderViewExtension[]
  const { requestExtensions } = useExtensionRegistry()
  vi.mocked(requestExtensions).mockImplementation((extensionPoint) =>
    extensions.filter((e) => e.type === extensionPoint.extensionType)
  )

  const defaultMocks = {
    ...defaultComponentMocks({
      currentRoute: mock<RouteLocation>({
        name: 'files-spaces-projects',
        path: '/',
        ...(query && { query })
      })
    }),
    ...(mocks && mocks)
  }

  return {
    mocks: defaultMocks,
    wrapper: mount(ProjectsView, {
      global: {
        plugins,
        mocks: defaultMocks,
        provide: defaultMocks,
        stubs: {
          ...defaultStubs,
          'context-actions': true,
          'app-bar': stubAppBar,
          'resource-table': false,
          'resource-tiles': true,
          CreateSpace: true
        }
      }
    })
  }
}
