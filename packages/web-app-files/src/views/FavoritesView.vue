<template>
  <div class="flex">
    <files-view-wrapper>
      <app-bar :view-modes="viewModes" :has-bulk-actions="true" :breadcrumbs="breadcrumbs">
        <template #actions>
          <div v-if="displayFilter" class="files-favorites-filter flex flex-wrap my-2">
            <item-filter
              v-if="availableMediaTypeValues.length"
              ref="mediaTypeFilter"
              :allow-multiple="true"
              :filter-label="$gettext('Type')"
              :filterable-attributes="['label']"
              :items="availableMediaTypeValues"
              class="me-2"
              display-name-attribute="label"
              filter-name="mediaType"
            >
              <template #image="{ item }">
                <div
                  class="flex items-center"
                  :data-test-id="`media-type-${item.id.toLowerCase()}`"
                >
                  <resource-icon
                    :resource="getFakeResourceForIcon(item as SearchMediaTypeFilterOption)"
                  />
                  <span class="ms-2">{{ item.label }}</span>
                </div>
              </template>
            </item-filter>
            <item-filter
              v-if="capabilityStore.filesTags"
              :allow-multiple="true"
              :filter-label="$gettext('Tags')"
              :filterable-attributes="['label']"
              :items="availableTags"
              :loading="loadAvailableTagsTask.isRunning || !loadAvailableTagsTask.last"
              :option-filter-label="$gettext('Filter tags')"
              :show-option-filter="true"
              :no-items-message="
                $gettext(
                  'No tags yet. Add tags to files and folders in the details panel to filter by them.'
                )
              "
              class="files-favorites-filter-tags me-2"
              display-name-attribute="label"
              filter-name="tags"
            >
              <template #image="{ item }">
                <oc-icon
                  name="price-tag-3"
                  size-class="size-4"
                  class="flex"
                  :color="getTagColorVars(getTagColorIndex(item.label))?.fill"
                />
              </template>
              <template #item="{ item, term }">
                <span class="ms-2"><oc-filter-highlight :text="item.label" :term="term" /></span>
              </template>
            </item-filter>
            <item-filter
              v-if="availableLastModifiedValues.length"
              ref="lastModifiedFilter"
              :filter-label="$gettext('Last Modified')"
              :filterable-attributes="['label']"
              :items="availableLastModifiedValues"
              :show-option-filter="false"
              :close-on-click="true"
              class="files-favorites-filter-last-modified me-2"
              display-name-attribute="label"
              filter-name="lastModified"
            >
              <template #item="{ item }">
                <span v-text="item.label" />
              </template>
            </item-filter>
          </div>
        </template>
      </app-bar>
      <app-loading-spinner v-if="areResourcesLoading" />
      <template v-else>
        <no-content-message
          v-if="isEmpty"
          id="files-favorites-empty"
          img-src="images/illustrations/favorites.svg"
        >
          <template #message>
            <span v-text="emptyStateMessage" />
          </template>
          <template #callToAction>
            <span v-text="emptyStateDescription" />
          </template>
        </no-content-message>
        <component
          :is="folderView.component"
          v-else
          :are-paths-displayed="true"
          :resources="paginatedResources"
          :fields-displayed="['name', 'size', 'tags', 'mdate']"
          :view-mode="viewMode"
          :is-draggable="true"
          :header-position="fileListHeaderY"
          :sort-by="sortBy"
          :sort-dir="sortDir"
          :sort-fields="sortFields"
          :view-size="viewSize"
          v-bind="folderView.componentAttrs?.()"
          @file-click="triggerDefaultAction"
          @item-visible="
            loadPreview({
              space: getMatchingSpace($event),
              resource: $event,
              ...(isProjectSpaceResource($event) && { processor: ProcessorType.enum.fit })
            })
          "
          @item-hidden="dropPreview($event)"
          @sort="handleSort"
          @update:selected-ids="selectedResourcesIds = $event"
        >
          <template #quickActions="props">
            <quick-actions class="hidden sm:block" :item="props.resource" />
          </template>
          <template #contextMenu="{ resource }">
            <context-actions
              v-if="isResourceInSelection(resource)"
              :action-options="{ space: getMatchingSpace(resource), resources: selectedResources }"
            />
          </template>
          <template #footer>
            <more-items-spacer
              v-if="isInfiniteScrollEnabled"
              :all-loaded="allLoaded"
              :recheck-key="paginatedResources.length"
              @load-more="loadMore"
            />
            <pagination v-else :pages="paginationPages" :current-page="paginationPage" />
            <list-info v-if="paginatedResources.length > 0" class="w-full my-2" />
          </template>
        </component>
      </template>
    </files-view-wrapper>
    <file-side-bar :space="selectedResourceSpace" />
  </div>
</template>

<script setup lang="ts">
import {
  ComponentPublicInstance,
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  unref,
  useTemplateRef,
  watch
} from 'vue'
import { useTask } from 'vue-concurrency'
import { call, isProjectSpaceResource, Resource } from '@opencloud-eu/web-client'
import { OcFilterHighlight } from '@opencloud-eu/design-system/components'
import { getTagColorIndex, getTagColorVars } from '@opencloud-eu/design-system/helpers'
import {
  useClientService,
  useSpacesStore,
  useResourcesStore,
  useLoadPreview,
  AppLoadingSpinner,
  FileSideBar,
  MoreItemsSpacer,
  NoContentMessage,
  Pagination,
  eventBus,
  AppBar,
  useGetMatchingSpace,
  ContextActions,
  useFileActions,
  ItemFilter,
  ResourceIcon,
  ProcessorType,
  useCapabilityStore,
  useRouteQuery,
  getLastModifiedFilterOptions,
  getMediaTypeFilterOptions,
  SearchMediaTypeFilterOption,
  useKeyboardActions,
  sortTags,
  filesSortFields
} from '@opencloud-eu/web-pkg'
import QuickActions from '../components/FilesList/QuickActions.vue'
import ListInfo from '../components/FilesList/ListInfo.vue'
import FilesViewWrapper from '../components/FilesViewWrapper.vue'
import { useResourcesViewDefaults } from '../composables'
import {
  useKeyboardFileNavigation,
  useKeyboardFileMouseActions,
  useKeyboardFileActions
} from '../composables/keyboardActions'
import { folderViewsFavoritesExtensionPoint } from '../extensionPoints'
import { useGettext } from 'vue3-gettext'

const { getMatchingSpace } = useGetMatchingSpace()
const { loadGraphPermissions } = useSpacesStore()
const clientService = useClientService()
const language = useGettext()
const { $gettext } = language
const capabilityStore = useCapabilityStore()

const resourcesStore = useResourcesStore()

const mediaTypeFilter =
  useTemplateRef<ComponentPublicInstance<typeof ItemFilter>>('mediaTypeFilter')
const lastModifiedFilter =
  useTemplateRef<ComponentPublicInstance<typeof ItemFilter>>('lastModifiedFilter')

const lastModifiedParam = useRouteQuery('q_lastModified')
const mediaTypeParam = useRouteQuery('q_mediaType')
const tagParam = useRouteQuery('q_tags')

const availableTags = ref<{ id: string; label: string }[]>([])
const loadAvailableTagsTask = useTask(function* (signal) {
  const tags = sortTags(
    yield* call(clientService.graphAuthenticated.tags.listTags({ signal })),
    language.current
  )
  availableTags.value = tags.map((tag) => ({ id: tag, label: tag }))
})

const availableLastModifiedValues = computed(() =>
  getLastModifiedFilterOptions(capabilityStore.searchLastMofifiedDate.keywords, $gettext)
)

const availableMediaTypeValues = computed(() => {
  return getMediaTypeFilterOptions(capabilityStore.searchMediaType.keywords, $gettext)
})

function getFakeResourceForIcon(item: SearchMediaTypeFilterOption) {
  return { type: 'file', extension: item.icon, isFolder: item.icon === 'folder' } as Resource
}

const displayFilter = computed(() => {
  return (
    unref(availableLastModifiedValues).length ||
    capabilityStore.searchMediaType.keywords?.length ||
    capabilityStore.filesTags
  )
})

const hasActiveFilter = computed(() => {
  return !!(unref(lastModifiedParam) || unref(mediaTypeParam) || unref(tagParam))
})

const emptyStateMessage = computed(() => {
  if (unref(hasActiveFilter)) {
    return $gettext('No favorites found')
  }
  return $gettext('Nothing marked as favorite, yet')
})

const emptyStateDescription = computed(() => {
  if (unref(hasActiveFilter)) {
    return $gettext('Try refining the search term or filters to get results')
  }
  return $gettext('All your favorites will show up here')
})

const {
  sortedResources,
  paginatedResources,
  selectedResources,
  selectedResourcesIds,
  viewMode,
  viewModes,
  areResourcesLoading,
  sortBy,
  sortDir,
  sortFields,
  viewSize,
  folderView,
  fileListHeaderY,
  paginationPages,
  paginationPage,
  isInfiniteScrollEnabled,
  allLoaded,
  loadMore,
  loadResources,
  selectedResourceSpace,
  handleSort,
  isResourceInSelection,
  scrollToResourceFromRoute
} = useResourcesViewDefaults<Resource, any, any[]>({
  folderViewExtensionPoint: folderViewsFavoritesExtensionPoint,
  infiniteScrollResetOn: [lastModifiedParam, mediaTypeParam, tagParam],
  sortFields: filesSortFields
})

const keyActions = useKeyboardActions()
useKeyboardFileNavigation(keyActions, paginatedResources, viewMode)
useKeyboardFileMouseActions(keyActions, viewMode)
useKeyboardFileActions(keyActions)

const { triggerDefaultAction } = useFileActions()

const { loadPreview, dropPreview } = useLoadPreview(viewMode)

const breadcrumbs = computed(() => {
  return [
    {
      id: crypto.randomUUID(),
      text: $gettext('Favorites'),
      onClick: () => loadResources(),
      isStaticNav: true
    }
  ]
})

let loadResourcesEventToken: string
onMounted(async () => {
  loadResourcesEventToken = eventBus.subscribe(
    'app.files.list.removeFromFavorites',
    (resourceId: string) => {
      resourcesStore.removeResources([{ id: resourceId }] as Resource[])
    }
  )

  if (capabilityStore.filesTags) {
    loadAvailableTagsTask.perform()
  }

  await loadResources()
  scrollToResourceFromRoute(unref(sortedResources), 'files-app-bar')
})

onBeforeUnmount(() => {
  eventBus.unsubscribe('app.files.list.removeFromFavorites', loadResourcesEventToken)
})

watch(selectedResourcesIds, async (ids) => {
  if (!ids.length) {
    return
  }

  const projectSpaceIds = unref(selectedResources)
    .filter(isProjectSpaceResource)
    .map((space) => space.id)
  if (!projectSpaceIds.length) {
    return
  }

  await loadGraphPermissions({
    ids: projectSpaceIds,
    graphClient: clientService.graphAuthenticated
  })
})

watch(
  [lastModifiedParam, mediaTypeParam, tagParam],
  async () => {
    await loadResources()
  },
  { deep: true }
)

const isEmpty = computed(() => {
  return unref(paginatedResources).length < 1
})
</script>
