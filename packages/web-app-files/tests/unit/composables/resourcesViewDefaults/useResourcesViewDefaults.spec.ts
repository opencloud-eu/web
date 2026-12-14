import { mock } from 'vitest-mock-extended'
import { flushPromises } from '@vue/test-utils'
import { Task, useTask } from 'vue-concurrency'
import { nextTick, Ref, ref, unref } from 'vue'
import { Router } from 'vue-router'
import { IncomingShareResource, Resource } from '@opencloud-eu/web-client'
import {
  ExtensionPoint,
  filesSortFields,
  FolderViewExtension,
  FolderViewModeConstants,
  SortFieldsPreset,
  useIsInfiniteScrollEnabled,
  useExtensionRegistry,
  useItemsPerPage,
  useResourcesStore
} from '@opencloud-eu/web-pkg'
import { SortDir } from '@opencloud-eu/design-system/helpers'
import {
  defaultComponentMocks,
  createRouter,
  getComposableWrapper,
  RouteLocation
} from '@opencloud-eu/web-test-helpers'
import { useResourcesViewDefaults } from '../../../../src/composables/resourcesViewDefaults'
import { accentuateItem } from '../../../../src/helpers/ui/filesList'

vi.mock('../../../../src/helpers/ui/filesList', () => ({ accentuateItem: vi.fn() }))

describe('useResourcesViewDefaults', () => {
  afterEach(() => {
    window.localStorage.clear()
  })

  describe('scrollTo param on selection changes', () => {
    it('removes the param when a selection gets reset', async () => {
      const { mocks } = getWrapper()
      const resourcesStore = useResourcesStore()
      resourcesStore.setSelection(['1'])
      vi.mocked(mocks.$router.replace).mockClear()

      resourcesStore.resetSelection()
      await vi.waitFor(() =>
        expect(mocks.$router.replace).toHaveBeenCalledWith(
          expect.objectContaining({ query: expect.objectContaining({ scrollTo: undefined }) })
        )
      )
    })
    it('removes the param when the last selected resource gets removed from the selection', async () => {
      const { mocks } = getWrapper()
      const resourcesStore = useResourcesStore()
      resourcesStore.setSelection(['1'])
      vi.mocked(mocks.$router.replace).mockClear()

      resourcesStore.removeSelection('1')
      await vi.waitFor(() =>
        expect(mocks.$router.replace).toHaveBeenCalledWith(
          expect.objectContaining({ query: expect.objectContaining({ scrollTo: undefined }) })
        )
      )
    })
    it('removes the param when the last selected resource gets removed from the list', async () => {
      const resource = { id: '1', name: 'file.txt' } as Resource
      const { mocks } = getWrapper({ resources: [resource] })
      const resourcesStore = useResourcesStore()
      resourcesStore.setSelection(['1'])
      vi.mocked(mocks.$router.replace).mockClear()

      resourcesStore.removeResources([resource])
      resourcesStore.resetSelection()
      await vi.waitFor(() =>
        expect(mocks.$router.replace).toHaveBeenCalledWith(
          expect.objectContaining({ query: expect.objectContaining({ scrollTo: undefined }) })
        )
      )
    })
    it('keeps the param when an unselected resource gets removed from the list', async () => {
      const resources = [
        { id: '1', name: 'file.txt' },
        { id: '2', name: 'other.txt' }
      ] as Resource[]
      const { mocks } = getWrapper({ resources })
      const resourcesStore = useResourcesStore()
      resourcesStore.setSelection(['1'])

      resourcesStore.removeResources([resources[1]])
      await new Promise((resolve) => setTimeout(resolve))
      expect(mocks.$router.replace).not.toHaveBeenCalledWith(
        expect.objectContaining({ query: expect.objectContaining({ scrollTo: undefined }) })
      )
    })
    it('removes the param when another resource gets selected', async () => {
      const { mocks } = getWrapper()
      const resourcesStore = useResourcesStore()
      resourcesStore.setSelection(['1'])
      vi.mocked(mocks.$router.replace).mockClear()

      resourcesStore.setSelection(['2'])
      await vi.waitFor(() =>
        expect(mocks.$router.replace).toHaveBeenCalledWith(
          expect.objectContaining({ query: expect.objectContaining({ scrollTo: undefined }) })
        )
      )
    })
    it('keeps the param when the resource from the param gets selected', async () => {
      const { mocks } = getWrapper()
      const resourcesStore = useResourcesStore()

      resourcesStore.setSelection(['1'])
      await new Promise((resolve) => setTimeout(resolve))
      expect(mocks.$router.replace).not.toHaveBeenCalledWith(
        expect.objectContaining({ query: expect.objectContaining({ scrollTo: undefined }) })
      )
    })
    it('keeps the param when the incoming share from the param gets selected', async () => {
      const share = {
        id: 'share-id',
        remoteItemId: 'remote-item-id',
        name: 'file.txt',
        sharedWith: [],
        outgoing: false
      } as IncomingShareResource
      const { mocks } = getWrapper({ query: { scrollTo: 'remote-item-id' }, resources: [share] })
      const resourcesStore = useResourcesStore()

      resourcesStore.setSelection(['share-id'])
      await new Promise((resolve) => setTimeout(resolve))
      expect(mocks.$router.replace).not.toHaveBeenCalledWith(
        expect.objectContaining({ query: expect.objectContaining({ scrollTo: undefined }) })
      )
    })
    it('stays in the current folder when its name contains a hash', async () => {
      const $router = createRouter({
        routes: [
          { name: 'files-public-link', path: '/files/link/:driveAliasAndItem(.*)?', component: {} }
        ]
      })
      await $router.push('/files/link/public/token/Doc%23A?scrollTo=1')
      getWrapper({ router: $router })
      await flushPromises()
      const resourcesStore = useResourcesStore()
      resourcesStore.setSelection(['1'])
      const pushSpy = vi.spyOn($router, 'push')

      resourcesStore.resetSelection()
      await vi.waitFor(() => expect(unref($router.currentRoute).query.scrollTo).toBeUndefined())
      expect(unref($router.currentRoute).path).toBe('/files/link/public/token/Doc%23A')
      expect(pushSpy).not.toHaveBeenCalled()
    })
    it('keeps the param when there was no selection to reset', async () => {
      const { mocks } = getWrapper()
      const resourcesStore = useResourcesStore()

      resourcesStore.resetSelection()
      await new Promise((resolve) => setTimeout(resolve))
      expect(mocks.$router.replace).not.toHaveBeenCalledWith(
        expect.objectContaining({ query: expect.objectContaining({ scrollTo: undefined }) })
      )
    })
  })
  describe('accentuation of upserted resources', () => {
    // the store keeps and changes the given list, hence a fresh one for every test
    let resources: Resource[]

    beforeEach(() => {
      resources = [
        { id: '1', name: 'file.txt', path: '/file.txt' },
        { id: '2', name: 'other.txt', path: '/other.txt' }
      ] as Resource[]
      vi.mocked(accentuateItem).mockClear()
    })

    it('accentuates a resource that is new in the list', async () => {
      getWrapper({ resources })
      useResourcesStore().upsertResource({ id: '3', name: 'new.txt' } as Resource)
      await vi.waitFor(() => expect(accentuateItem).toHaveBeenCalledWith('3'))
    })
    it('accentuates a resource that got renamed', async () => {
      getWrapper({ resources })
      useResourcesStore().upsertResource({ ...resources[0], name: 'renamed.txt' })
      await vi.waitFor(() => expect(accentuateItem).toHaveBeenCalledWith('1'))
    })
    it('does not accentuate a resource that got updated in place', async () => {
      getWrapper({ resources })
      useResourcesStore().upsertResource({ ...resources[0], etag: 'new-etag' } as Resource)
      await flushPromises()
      expect(accentuateItem).not.toHaveBeenCalled()
    })
    it('only accentuates the new ones of several upserted resources', async () => {
      getWrapper({ resources })
      useResourcesStore().upsertResources([
        { ...resources[0] },
        { id: '3', name: 'new.txt', path: '/new.txt' } as Resource
      ])
      await vi.waitFor(() => expect(accentuateItem).toHaveBeenCalledWith('3'))
      expect(accentuateItem).toHaveBeenCalledTimes(1)
    })
  })
  describe('filterResources', () => {
    const resources = Array.from(
      { length: 30 },
      (_, i) => ({ id: `${i + 1}`, name: `file-${i + 1}`, type: 'file' }) as Resource
    )

    beforeEach(() => {
      window.localStorage.setItem('oc-options_items-per-page', '20')
    })

    it('filters all resources before paginating them', () => {
      const { result } = getWrapper({
        query: { page: '1' },
        resources,
        filterResources: (items) => items.filter(({ name }) => name === 'file-30')
      })

      expect(unref(result.paginatedResources).map(({ name }) => name)).toEqual(['file-30'])
      expect(unref(result.paginationPages)).toBe(1)
    })
    it('paginates the filtered resources', () => {
      const { result } = getWrapper({
        query: { page: '2' },
        resources,
        filterResources: (items) => items.filter(({ name }) => name !== 'file-1')
      })

      expect(unref(result.paginatedResources).length).toBe(9)
      expect(unref(result.paginationPages)).toBe(2)
      expect(unref(result.sortedResources).length).toBe(29)
    })
  })
  describe('sortFields', () => {
    const sortFields: SortFieldsPreset = {
      table: [{ name: 'largest', prop: 'size', sortable: true, sortDir: SortDir.Desc }],
      tiles: [
        { label: 'Smallest', name: 'smallest', prop: 'size', sortable: true, sortDir: SortDir.Asc }
      ]
    }
    const resources = [
      { id: '1', name: 'a', type: 'file', size: 1 },
      { id: '2', name: 'b', type: 'file', size: 3 },
      { id: '3', name: 'c', type: 'file', size: 2 }
    ] as Resource[]

    it('sorts with the table fields of the view in the table view mode', () => {
      window.localStorage.setItem('oc-options_view-mode', FolderViewModeConstants.name.table)
      const { result } = getWrapper({ resources, sortFields })

      expect(unref(result.sortFields)).toEqual(sortFields.table)
      expect(unref(result.sortedResources).map(({ id }) => id)).toEqual(['2', '3', '1'])
    })
    it('sorts with the tiles fields of the view in the tiles view mode', () => {
      window.localStorage.setItem('oc-options_view-mode', FolderViewModeConstants.name.tiles)
      const { result } = getWrapper({ resources, sortFields })

      expect(unref(result.sortFields)).toEqual(sortFields.tiles)
      expect(unref(result.sortedResources).map(({ id }) => id)).toEqual(['1', '3', '2'])
    })
    it.each([FolderViewModeConstants.name.table, FolderViewModeConstants.name.tiles])(
      'keeps the fields of the view if a space comes first (%s)',
      (viewMode) => {
        window.localStorage.setItem('oc-options_view-mode', viewMode)
        window.localStorage.setItem('oc-options_files-common-favorites_sort-by', 'size')
        window.localStorage.setItem('oc-options_files-common-favorites_sort-dir', 'desc')
        const { result } = getWrapper({
          routeName: 'files-common-favorites',
          resources: [
            { id: 'space', name: 'space', type: 'space', size: 2 },
            { id: 'small', name: 'small', type: 'file', size: 1 },
            { id: 'large', name: 'large', type: 'file', size: 3 }
          ] as Resource[],
          sortFields: filesSortFields
        })

        expect(unref(result.sortBy)).toBe('size')
        expect(unref(result.sortedResources).map(({ id }) => id)).toEqual([
          'large',
          'space',
          'small'
        ])
      }
    )
    it('uses the fields of the view that gets shown if the stored view mode is unknown', () => {
      window.localStorage.setItem('oc-options_view-mode', 'resource-table-condensed')
      const { result } = getWrapper({
        resources,
        sortFields,
        folderViews: [FolderViewModeConstants.name.tiles, FolderViewModeConstants.name.table]
      })

      expect(unref(result.folderView)?.name).toBe(FolderViewModeConstants.name.tiles)
      expect(unref(result.viewMode)).toBe(FolderViewModeConstants.name.tiles)
      expect(unref(result.sortFields)).toEqual(sortFields.tiles)
    })
  })

  describe('infinite scroll mode', () => {
    const resources = Array.from(
      { length: 250 },
      (_, i) => ({ id: `${i + 1}`, name: `file-${i + 1}`, type: 'file' }) as Resource
    )
    const routes = [{ path: '/files/:folder?', component: {} }]

    const setInfiniteScroll = (enabled: boolean) => {
      useIsInfiniteScrollEnabled().value = enabled
    }

    const mountWithRoute = async (url: string, list: Resource[] = resources) => {
      const $router = createRouter({ routes })
      await $router.push(url)
      const { wrapper, result } = getWrapper({ router: $router, resources: list })
      // let the pending navigation writes from the initial mount settle
      await flushPromises()
      return { $router, result, wrapper }
    }

    it('renders one chunk cumulatively when infinite scrolling is enabled', async () => {
      setInfiniteScroll(true)
      const { result } = await mountWithRoute('/files')
      expect(unref(result.isInfiniteScrollEnabled)).toBe(true)
      expect(unref(result.paginatedResources)).toEqual(resources.slice(0, 100))
      expect(unref(result.allLoaded)).toBe(false)
    })
    it('keeps numbered pagination for numeric items per page values', async () => {
      useItemsPerPage().value = 100
      const { result } = await mountWithRoute('/files?page=2')
      expect(unref(result.isInfiniteScrollEnabled)).toBe(false)
      expect(unref(result.paginatedResources)).toEqual(resources.slice(100, 200))
    })
    it('appends chunks via loadMore until everything is rendered', async () => {
      setInfiniteScroll(true)
      const { result } = await mountWithRoute('/files')

      result.loadMore()
      expect(unref(result.paginatedResources)).toEqual(resources.slice(0, 200))

      result.loadMore()
      expect(unref(result.paginatedResources)).toEqual(resources)
      expect(unref(result.allLoaded)).toBe(true)
    })
    it('honors a legacy page param once and strips it from the url', async () => {
      setInfiniteScroll(true)
      const { $router, result } = await mountWithRoute('/files?page=3')

      await flushPromises()

      expect(unref($router.currentRoute).query.page).toBeUndefined()
      expect(unref(result.paginatedResources)).toEqual(resources)
      expect(unref(result.allLoaded)).toBe(true)
    })
    it('honors a legacy page param with the own page size if it exceeds the chunk', async () => {
      const manyResources = Array.from(
        { length: 1000 },
        (_, i) => ({ id: `${i + 1}`, name: `file-${i + 1}`, type: 'file' }) as Resource
      )
      useItemsPerPage().value = 250
      setInfiniteScroll(true)
      const { result } = await mountWithRoute('/files?page=3', manyResources)

      await flushPromises()

      expect(unref(result.paginatedResources)).toHaveLength(750)
    })
    it('honors a legacy page param after resources have been loaded', async () => {
      setInfiniteScroll(true)
      const $router = createRouter({ routes })
      await $router.push('/files?page=3')
      const initialResources: Resource[] = []
      const { result } = getWrapper({ router: $router, resources: initialResources })
      await flushPromises()

      useResourcesStore().initResourceList({ currentFolder: null, resources })
      await nextTick()

      expect(unref(result.paginatedResources)).toEqual(resources)
      expect(unref(result.allLoaded)).toBe(true)
      expect(unref($router.currentRoute).query.page).toBeUndefined()
    })
    it('honors a legacy page param across an asynchronously changing reset key', async () => {
      setInfiniteScroll(true)
      const $router = createRouter({ routes })
      await $router.push('/files?page=3')
      const infiniteScrollResetKey = ref<unknown>(undefined)
      const { result } = getWrapper({
        router: $router,
        resources: [] as Resource[],
        infiniteScrollResetKey
      })
      await flushPromises()

      useResourcesStore().initResourceList({
        currentFolder: { id: 'folder-1' } as unknown as Resource,
        resources
      })
      infiniteScrollResetKey.value = 'folder-1'
      await nextTick()

      expect(unref(result.paginatedResources)).toEqual(resources)
      expect(unref(result.allLoaded)).toBe(true)
    })
    it('honors a legacy page param for an initially empty list', async () => {
      setInfiniteScroll(true)
      const { $router, result } = await mountWithRoute('/files?page=3', [])
      await flushPromises()

      expect(unref($router.currentRoute).query.page).toBeUndefined()
      expect(unref(result.paginatedResources)).toEqual([])
      expect(unref(result.allLoaded)).toBe(true)
    })
    it('strips a legacy page param of 1', async () => {
      setInfiniteScroll(true)
      const { $router, result } = await mountWithRoute('/files?page=1')
      await flushPromises()

      expect(unref($router.currentRoute).query.page).toBeUndefined()
      expect(unref(result.paginatedResources)).toEqual(resources.slice(0, 100))
    })
    it('strips a page param carried into another folder', async () => {
      setInfiniteScroll(true)
      const $router = createRouter({ routes })
      await $router.push('/files')
      getWrapper({ router: $router, resources })
      await flushPromises()

      await $router.push('/files/subfolder?page=5')
      await flushPromises()

      expect(unref($router.currentRoute).query.page).toBeUndefined()
    })
    it('does not apply a pending legacy page to another folder', async () => {
      setInfiniteScroll(true)
      const $router = createRouter({ routes })
      await $router.push('/files/parent?page=3')
      const infiniteScrollResetKey = ref('parent')
      const { result } = getWrapper({
        router: $router,
        resources: [] as Resource[],
        infiniteScrollResetKey
      })
      await flushPromises()

      await $router.push('/files/child?page=3')
      useResourcesStore().initResourceList({
        currentFolder: { id: 'child' } as unknown as Resource,
        resources
      })
      infiniteScrollResetKey.value = 'child'
      await flushPromises()

      expect(unref($router.currentRoute).query.page).toBeUndefined()
      expect(unref(result.paginatedResources)).toEqual(resources.slice(0, 100))
    })
    it('keeps the rendered items when handing over from numbered pagination', async () => {
      useItemsPerPage().value = 50
      const { $router, result } = await mountWithRoute('/files?page=3')

      setInfiniteScroll(true)
      await flushPromises()

      expect(unref($router.currentRoute).query.page).toBeUndefined()
      expect(unref(result.isInfiniteScrollEnabled)).toBe(true)
      expect(unref(result.paginatedResources)).toEqual(resources.slice(0, 150))
    })
    it('writes the equivalent page back when handing over to numbered pagination', async () => {
      setInfiniteScroll(true)
      const { $router, result } = await mountWithRoute('/files')

      result.loadMore()
      result.loadMore()
      expect(unref(result.paginatedResources)).toEqual(resources)

      useItemsPerPage().value = 50
      setInfiniteScroll(false)
      await flushPromises()

      expect(unref($router.currentRoute).query.page).toBe('5')
      expect(unref(result.paginatedResources)).toEqual(resources.slice(200, 250))
    })
    it('does not write an out-of-range page back for lists shorter than a chunk', async () => {
      setInfiniteScroll(true)
      const { $router } = await mountWithRoute('/files', resources.slice(0, 30))

      useItemsPerPage().value = 20
      setInfiniteScroll(false)
      await flushPromises()

      expect(unref($router.currentRoute).query.page).toBe('2')
    })
    it('resets the rendered items when the reset key changes', async () => {
      setInfiniteScroll(true)
      const $router = createRouter({ routes })
      await $router.push('/files')
      const infiniteScrollResetKey = ref('folder-1')
      const { result } = getWrapper({
        router: $router,
        resources,
        infiniteScrollResetKey
      })

      result.loadMore()
      expect(unref(result.paginatedResources).length).toBe(200)

      infiniteScrollResetKey.value = 'folder-2'
      await nextTick()

      expect(unref(result.paginatedResources).length).toBe(100)
    })
    it('resets the rendered items when a resetOn value changes', async () => {
      setInfiniteScroll(true)
      const $router = createRouter({ routes })
      await $router.push('/files')
      const filterTerm = ref('')
      const { result } = getWrapper({
        router: $router,
        resources,
        infiniteScrollResetOn: [filterTerm]
      })

      result.loadMore()
      expect(unref(result.paginatedResources).length).toBe(200)

      filterTerm.value = 'test'
      await nextTick()

      expect(unref(result.paginatedResources).length).toBe(100)
    })
    it('resets the rendered items when any of several resetOn values changes', async () => {
      setInfiniteScroll(true)
      const $router = createRouter({ routes })
      await $router.push('/files')
      const filterTerm = ref('')
      const shareType = ref('')
      const { result } = getWrapper({
        router: $router,
        resources,
        infiniteScrollResetOn: [filterTerm, shareType]
      })

      result.loadMore()
      expect(unref(result.paginatedResources).length).toBe(200)

      filterTerm.value = 'test'
      await nextTick()
      expect(unref(result.paginatedResources).length).toBe(100)

      result.loadMore()
      expect(unref(result.paginatedResources).length).toBe(200)

      shareType.value = 'user'
      await nextTick()
      expect(unref(result.paginatedResources).length).toBe(100)
    })
  })
  describe('loadResources', () => {
    it('resolves when the load gets canceled by a newer one', async () => {
      const loadResourcesTask = useTask(function* () {
        yield new Promise(() => undefined)
      }).restartable()
      const { result } = getWrapper({ loadResourcesTask })

      const olderLoad = result.loadResources()
      result.loadResources()

      await expect(olderLoad).resolves.toBeUndefined()
    })

    it('rejects when the load fails', async () => {
      const loadResourcesTask = useTask(function* () {
        yield Promise.reject(new Error('load failed'))
      })
      const { result } = getWrapper({ loadResourcesTask })

      await expect(result.loadResources()).rejects.toThrow('load failed')
    })
  })
})

function getWrapper({
  query = { scrollTo: '1' },
  resources = [],
  filterResources,
  sortFields = filesSortFields,
  routeName,
  router,
  loadResourcesTask = mock<Task<unknown, unknown[]>>(),
  infiniteScrollResetKey = undefined,
  infiniteScrollResetOn = undefined,
  folderViews = []
}: {
  query?: Record<string, string>
  resources?: Resource[]
  loadResourcesTask?: Task<unknown, unknown[]>
  filterResources?: (resources: Resource[]) => Resource[]
  sortFields?: SortFieldsPreset
  routeName?: string
  router?: Router
  infiniteScrollResetKey?: Ref<unknown>
  infiniteScrollResetOn?: Array<Ref<unknown>>
  folderViews?: string[]
} = {}) {
  const mocks = {
    ...defaultComponentMocks({
      currentRoute: mock<RouteLocation>({ path: '/files', query, name: routeName })
    }),
    ...(router && { $router: router })
  }
  let result: ReturnType<typeof useResourcesViewDefaults>
  const wrapper = getComposableWrapper(
    () => {
      useResourcesStore().initResourceList({ currentFolder: null, resources })
      useExtensionRegistry().registerExtensions(
        ref(
          folderViews.map(
            (name) =>
              ({ id: name, type: 'folderView', folderView: { name } }) as FolderViewExtension
          )
        )
      )
      result = useResourcesViewDefaults({
        folderViewExtensionPoint: mock<ExtensionPoint<FolderViewExtension>>({
          id: 'folder-views',
          extensionType: 'folderView'
        }),
        loadResourcesTask,
        filterResources,
        sortFields,
        infiniteScrollResetKey,
        infiniteScrollResetOn
      })
      return result
    },
    { mocks, provide: mocks, pluginOptions: { piniaOptions: { stubActions: false } } }
  )
  return { wrapper, mocks, result }
}
