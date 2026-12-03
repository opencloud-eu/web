import { useResourcesViewDefaults } from '../../src/composables'
import { computed, readonly, ref } from 'vue'
import { mock, mockDeep } from 'vitest-mock-extended'
import { Task } from 'vue-concurrency'
import { SpaceResource } from '@opencloud-eu/web-client'
import { FolderView, ResourceTable } from '@opencloud-eu/web-pkg'

export const useResourcesViewDefaultsMock = (
  options: Partial<ReturnType<typeof useResourcesViewDefaults>> = {}
): ReturnType<typeof useResourcesViewDefaults<any, any, any>> => {
  const folderView = {
    name: 'resource-table',
    label: 'Switch to default view',
    icon: {
      name: 'menu-line',
      fillType: 'none'
    },
    component: ResourceTable
  } satisfies FolderView

  const viewDefaults: ReturnType<typeof useResourcesViewDefaults<any, any, any>> = {
    fileListHeaderY: ref(0),
    refreshFileListHeaderPosition: vi.fn(),
    loadResourcesTask: mockDeep<Task<any, any>>({
      isRunning: false
    }),
    areResourcesLoading: ref(false),
    storeItems: ref([]),
    sortFields: ref([]),
    sortedResources: ref([]),
    paginatedResources: ref([]),
    paginationPages: readonly(ref(0)),
    paginationPage: readonly(ref(0)),
    isInfiniteScrollEnabled: readonly(ref(false)),
    allLoaded: readonly(ref(true)),
    loadMore: vi.fn(),
    handleSort: vi.fn(),
    sortBy: readonly(ref('name')),
    sortDir: undefined,
    selectedResources: ref([]),
    selectedResourcesIds: ref([]),
    selectedResourceSpace: ref(mock<SpaceResource>()),
    isResourceInSelection: vi.fn(() => false),
    scrollToResource: vi.fn(),
    scrollToResourceFromRoute: vi.fn(),
    viewMode: ref('resource-table'),
    viewSize: ref(1),
    viewModes: computed(() => [folderView]),
    folderView: computed(() => folderView),
    // like the real view defaults, so specs can assert on the task
    loadResources: vi.fn(async (...args: any[]) => {
      return await viewDefaults.loadResourcesTask.perform(...args)
    }),
    ...options
  }
  return viewDefaults
}
