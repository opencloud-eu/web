<template>
  <div
    v-if="isSearchBarEnabled"
    id="files-global-search"
    ref="searchBar"
    class="flex"
    data-custom-key-bindings-disabled="true"
  >
    <oc-search-bar
      id="files-global-search-bar"
      ref="searchInputRef"
      :model-value="term"
      :label="$gettext('Enter search term')"
      :type-ahead="true"
      :placeholder="$gettext('Enter search term')"
      :button-hidden="true"
      :show-cancel-button="showCancelButton"
      :show-advanced-search-button="listProviderAvailable"
      cancel-button-appearance="raw-inverse"
      cancel-button-color-role="chrome"
      :cancel-handler="cancelSearch"
      :popup-id="showDrop ? resultsListId : undefined"
      :active-descendant-id="activeCellId"
      small
      class="mx-auto sm:mx-0 bg-role-chrome sm:bg-transparent w-[95vw] sm:w-2xs md:w-lg h-12 absolute inset-0 sm:relative invisible sm:visible z-90 sm:z-auto"
      @advanced-search="onKeyUpEnter"
      @update:model-value="updateTerm"
      @clear="onClear"
      @click="showPreview"
      @keyup.esc="onClear"
      @keyup.up="onKeyUpUp"
      @keyup.down="onKeyUpDown"
      @keyup.enter="onKeyUpEnter"
      @keydown.tab="hideOptionsDrop"
    >
      <template #locationFilter>
        <search-bar-filter
          v-if="locationFilterAvailable"
          id="files-global-search-filter"
          :current-folder-available="currentFolderAvailable"
          :current-folder-is-in-vault="currentFolderIsInVault"
          @update:model-value="locationFilterId = $event.value.id"
          @select="onLocationFilterSelect"
        />
      </template>
    </oc-search-bar>
    <oc-hidden-announcer ref="resultsAnnouncer" />
    <oc-button
      v-oc-tooltip="$gettext('Display search bar')"
      :aria-label="$gettext('Click to display and focus the search bar')"
      class="inline-flex sm:hidden p-0.5 -m-0.5 me-5.5"
      appearance="raw-inverse"
      color-role="chrome"
      no-hover
      :inert="showCancelButton"
      @click="showSearchBar"
    >
      <oc-icon name="search" fill-type="line"></oc-icon>
    </oc-button>
    <oc-drop
      v-if="showDrop"
      ref="optionsDropRef"
      drop-id="files-global-search-options"
      toggle="#files-global-search-bar .oc-search-input"
      mode="manual"
      popup-type="grid"
      class="w-[93vw] sm:w-2xs md:w-lg overflow-y-auto !max-w-none z-100"
      padding-size="remove"
      close-on-click
      enforce-drop-on-mobile
      :is-menu="false"
      @show-drop="isPreviewOpen = true"
      @hide-drop="isPreviewOpen = false"
    >
      <div
        :id="resultsListId"
        role="grid"
        :aria-label="$gettext('Search results')"
        class="p-2"
        @click.capture="onResultsClick"
      >
        <div v-if="loading || isSearchPending" role="row">
          <div
            role="gridcell"
            class="flex justify-center items-center text-role-on-surface-variant py-1 px-2 text-sm"
          >
            <oc-spinner size="small" :aria-hidden="true" aria-label="" />
            <span class="ms-2">{{ $gettext('Searching ...') }}</span>
          </div>
        </div>
        <div v-else-if="showNoResults" role="row">
          <div id="no-results" role="gridcell" class="flex justify-center py-1 px-2 text-sm">
            {{ $gettext('No results') }}
          </div>
        </div>
        <template v-else>
          <div
            v-for="provider in displayProviders"
            :key="provider.id"
            role="rowgroup"
            :aria-labelledby="getProviderLabelId(provider)"
            class="provider mb-1 last:mb-0 [&+&]:mt-2 [&+&]:pt-2 [&+&]:border-t"
          >
            <div
              role="row"
              class="truncate flex justify-between text-role-on-surface-variant provider-details py-1 px-2 text-xs mb-1 last:mb-0"
            >
              <span
                :id="getProviderLabelId(provider)"
                role="gridcell"
                class="display-name"
                v-text="$gettext(provider.displayName)"
              />
              <span
                v-if="!!provider.listSearch"
                :id="getMoreResultsId(provider)"
                role="gridcell"
                class="more-results-cell"
                :aria-selected="activeCellId === getMoreResultsId(provider)"
              >
                <router-link
                  class="more-results p-0"
                  :to="getSearchResultLocation(provider.id)"
                  :class="{
                    'outline-2 outline-role-outline rounded':
                      activeCellId === getMoreResultsId(provider)
                  }"
                >
                  <span>{{ getMoreResultsDetailsTextForProvider(provider) }}</span>
                </router-link>
              </span>
            </div>
            <div
              v-for="providerSearchResultValue in getSearchResultForProvider(provider).values"
              :key="providerSearchResultValue.id"
              role="row"
              class="mb-1 last:mb-0"
            >
              <div
                :id="getResultCellId(provider, providerSearchResultValue)"
                role="gridcell"
                :aria-selected="
                  activeCellId === getResultCellId(provider, providerSearchResultValue)
                "
                :aria-label="getResultCellLabel(provider, providerSearchResultValue)"
                :data-search-id="providerSearchResultValue.id"
                :class="{
                  'active bg-role-secondary-container':
                    activeCellId === getResultCellId(provider, providerSearchResultValue)
                }"
                class="preview flex items-center py-1 px-2 text-sm min-h-10 [&.disabled]:opacity-70 [&.disabled]:grayscale-60 [&.disabled]:pointer-events-none hover:bg-role-surface-container"
              >
                <component
                  :is="provider.previewSearch.component"
                  class="preview-component"
                  :provider="provider"
                  :search-result="providerSearchResultValue"
                  :term="term"
                />
              </div>
            </div>
          </div>
        </template>
      </div>
    </oc-drop>
  </div>
  <div v-else><!-- no search provider available --></div>
</template>

<script setup lang="ts">
import {
  Key,
  Modifier,
  SearchProvider,
  SearchResult,
  SearchResultValue,
  createLocationCommon,
  isLocationCommonActive,
  isLocationSpacesActive,
  queryItemAsString,
  ResourcePreview,
  useAuthStore,
  useIsAppActive,
  useKeyboardActions,
  useMessages,
  useResourcesStore
} from '@opencloud-eu/web-pkg'
import { storeToRefs } from 'pinia'
import { debounce } from 'lodash-es'
import { useRouteQuery, useRouter, useSearch } from '@opencloud-eu/web-pkg'
import { eventBus } from '@opencloud-eu/web-pkg'
import {
  ComponentPublicInstance,
  computed,
  ref,
  onBeforeUnmount,
  unref,
  useTemplateRef,
  watch,
  nextTick,
  onMounted,
  toRaw
} from 'vue'
import { SearchLocationFilterConstants } from '@opencloud-eu/web-pkg'
import { SearchBarFilter } from '@opencloud-eu/web-pkg'
import { useAvailableProviders } from '../composables'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import { OcDrop } from '@opencloud-eu/design-system/components'
import { useIsMobile } from '@opencloud-eu/design-system/composables'
import { useGettext } from 'vue3-gettext'
import omit from 'lodash-es/omit'

const router = useRouter()
const { buildSearchTerm } = useSearch()
const { $gettext, $ngettext } = useGettext()
const showCancelButton = ref(false)
const { isMobile } = useIsMobile()
const scopeQueryValue = useRouteQuery('scope')
const availableProviders = useAvailableProviders()
const isAppActive = useIsAppActive()
const { showErrorMessage } = useMessages()

const authStore = useAuthStore()
const { userContextReady, publicLinkContextReady } = storeToRefs(authStore)

const resourcesStore = useResourcesStore()
const { currentFolder } = storeToRefs(resourcesStore)

const locationFilterId = ref(SearchLocationFilterConstants.allFiles)
const optionsDropRef = useTemplateRef<ComponentPublicInstance<typeof OcDrop>>('optionsDropRef')
const searchBarRef = useTemplateRef<HTMLElement>('searchBar')
const resultsAnnouncer = useTemplateRef('resultsAnnouncer')
const activePreviewIndex = ref<number | null>(null)
const isPreviewOpen = ref(false)
const term = ref('')
const restoreSearchFromRoute = ref(false)
const searchResults = ref<
  {
    providerId: string
    result: SearchResult
  }[]
>([])
const loading = ref(false)
// true between a term change and the debounced search, so the preview doesn't show "No results" meanwhile
const isSearchPending = ref(false)
let latestSearchId = 0
const currentFolderAvailable = ref(false)

const listProviderAvailable = computed(() => unref(availableProviders).some((p) => !!p.listSearch))

const locationFilterAvailable = computed(() =>
  // FIXME: use capability as soon as we have one
  unref(availableProviders).some((p) => !!p.listSearch)
)

const currentFolderIsInVault = computed(() => !!unref(currentFolder)?.isInVault)

function updateLocationFilterInputPadding() {
  const inputElement = unref(searchBarRef)?.querySelector('.oc-search-input') as HTMLElement
  if (!inputElement) {
    return
  }

  if (!unref(locationFilterAvailable)) {
    inputElement.style.paddingInlineEnd = ''
    return
  }

  const locationFilterElement = unref(searchBarRef)?.querySelector(
    '#files-global-search-filter'
  ) as HTMLElement
  if (!locationFilterElement) {
    inputElement.style.paddingInlineEnd = ''
    return
  }

  if (locationFilterElement.offsetWidth <= 0) {
    inputElement.style.paddingInlineEnd = ''
    return
  }

  inputElement.style.paddingInlineEnd = `${Math.ceil(locationFilterElement.offsetWidth) + 36}px`
}

watch(isMobile, () => {
  const searchBarEl = document.getElementById('files-global-search-bar')
  if (!searchBarEl) {
    return
  }

  const optionDropVisible = !!document.querySelector('#files-global-search-options')

  if (!unref(isMobile)) {
    searchBarEl.style.visibility = 'visible'
    showCancelButton.value = false
  } else {
    if (optionDropVisible) {
      searchBarEl.style.visibility = 'visible'
      showCancelButton.value = true
    } else {
      searchBarEl.style.visibility = 'hidden'
      showCancelButton.value = false
    }
  }
})

const optionsDrop = computed(() => {
  return unref(optionsDropRef)
})

const scope = computed(() => {
  if (isLocationCommonActive(router, 'files-common-search')) {
    return queryItemAsString(unref(scopeQueryValue))
  }

  if (unref(currentFolderAvailable) && unref(currentFolder)?.fileId) {
    return unref(currentFolder).fileId
  }

  return queryItemAsString(unref(scopeQueryValue))
})

const useScope = computed(() => {
  return (
    unref(currentFolderAvailable) &&
    !unref(currentFolderIsInVault) &&
    unref(locationFilterId) === SearchLocationFilterConstants.currentFolder
  )
})

async function search() {
  const searchId = ++latestSearchId
  isSearchPending.value = false
  searchResults.value = []
  if (!unref(term)?.trim()) {
    loading.value = false
    unref(resultsAnnouncer)?.announce('')
    return
  }

  const query = buildSearchTerm({
    term: unref(term),
    scope: unref(scope),
    useScope: unref(useScope)
  })

  loading.value = true

  let searchError: Error
  for (const availableProvider of unref(availableProviders)) {
    if (!availableProvider.previewSearch?.available) {
      continue
    }
    let result: SearchResult = { values: [], totalResults: null }
    try {
      result = await availableProvider.previewSearch.search(query)
    } catch (e) {
      console.error(e)
      searchError = e
    }
    if (searchId !== latestSearchId) {
      // a newer search has started, its results must not be mixed with this one
      return
    }
    searchResults.value.push({ providerId: availableProvider.id, result })
  }
  loading.value = false

  // only report the preview the user is looking at, not searches in the background,
  // searches that settle after the preview got closed (e.g. by opening the results page)
  // or searches that are outdated by a pending one, while the preview shows "Searching ..."
  if (
    unref(isSearchPending) ||
    !unref(isPreviewOpen) ||
    !unref(searchBarRef)?.contains(document.activeElement)
  ) {
    return
  }
  if (searchError) {
    showErrorMessage({ title: $gettext('Failed to search'), errors: [searchError] })
  }
  // "No results" would be misleading if the search failed
  if (!searchError || !unref(showNoResults)) {
    unref(resultsAnnouncer)?.announce(getResultsAnnouncement())
  }
}

function getResultsAnnouncement() {
  if (unref(showNoResults)) {
    return $gettext('No results')
  }

  const totals = unref(displayProviders).map(
    (provider) => getSearchResultForProvider(provider).totalResults
  )
  if (totals.some((total) => !total)) {
    return $gettext('Results found')
  }

  const count = totals.reduce((sum, total) => sum + total, 0)
  return $ngettext('%{count} result', '%{count} results', count, { count: count.toString() })
}

function onKeyUpEnter() {
  if (!unref(listProviderAvailable)) {
    return
  }

  // the preview gets hidden, a pending preview search would only cancel the results search
  debouncedSearch.cancel()
  isSearchPending.value = false

  if (unref(optionsDrop)) {
    unref(optionsDrop)?.hide()
  }

  if (unref(activePreviewIndex) === null) {
    const location = getSearchResultLocation('files.sdk')
    // lets the results page search again if the search doesn't change, e.g. to retry it
    eventBus.publish('app.search.submit', location.query)
    router.push(location)
  }
  if (unref(activePreviewIndex) !== null) {
    const activeCell = getFocusableElements()[unref(activePreviewIndex)]
    activeCell?.querySelector<HTMLElement>('button, a')?.click()
  }
}

function getSearchResultLocation(providerId: string) {
  // keep the filters when searching again on the results page, but not the query of other views
  const currentQuery = isLocationCommonActive(router, 'files-common-search')
    ? unref(router.currentRoute).query
    : {}

  return createLocationCommon('files-common-search', {
    query: {
      ...omit(currentQuery, 'page'),
      term: unref(term),
      ...(unref(scope) && { scope: unref(scope) }),
      useScope: unref(useScope).toString(),
      provider: providerId
    }
  })
}

function onLocationFilterSelect() {
  if (isLocationCommonActive(router, 'files-common-search')) {
    onKeyUpEnter()
  }
}

async function showPreview() {
  if (!unref(term)) {
    return
  }
  showOptionsDrop()
  await search()
}

function updateTerm(input: string) {
  restoreSearchFromRoute.value = false
  term.value = input
  if (!unref(term)) {
    return unref(optionsDrop)?.hide()
  }
  return showOptionsDrop()
}

// the closing drop would hand focus inside it back to the input. Some browsers focus the drop, not the clicked result
function onResultsClick(event: MouseEvent) {
  const activeElement = document.activeElement
  const drop = (event.currentTarget as HTMLElement).closest('#files-global-search-options')
  if (activeElement instanceof HTMLElement && drop?.contains(activeElement)) {
    activeElement.blur()
  }
}

// anchored to the whole bar so clicks on the location filter don't count as outside the drop
function showOptionsDrop() {
  const anchorElement = document.getElementById('files-global-search-bar') ?? undefined
  return unref(optionsDrop)?.show({ noFocus: true, anchorElement })
}

const debouncedSearch = debounce(search, 500)

watch([term, scope, useScope], ([newTerm], [oldTerm]) => {
  // On the results page the results list follows scope changes, a preview search in the background
  // would only cancel it. The preview gets refreshed when it is opened or the term changes.
  if (newTerm === oldTerm && isLocationCommonActive(router, 'files-common-search')) {
    return
  }

  if (unref(restoreSearchFromRoute)) {
    restoreSearchFromRoute.value = false
    return
  }
  isSearchPending.value = !!unref(term)?.trim()
  // the active preview element belongs to the previous results, which are hidden while the search is pending
  activePreviewIndex.value = null
  debouncedSearch()
})

const showDrop = computed(() => {
  return unref(availableProviders).some((provider) => provider?.previewSearch?.available === true)
})

const clearTermEvent = eventBus.subscribe('app.search.term.clear', () => {
  updateTerm('')
})

const { bindKeyAction } = useKeyboardActions()

function onSearchShortcut() {
  const inputElement = unref(searchBarRef)?.querySelector('input') as HTMLElement
  inputElement?.focus()
}

bindKeyAction({ primary: Key.S }, onSearchShortcut)
bindKeyAction({ primary: Key.Slash }, onSearchShortcut)
bindKeyAction({ primary: Key.Slash, modifier: Modifier.Shift }, onSearchShortcut)

onMounted(() => {
  updateLocationFilterInputPadding()
})
watch([locationFilterId, locationFilterAvailable], updateLocationFilterInputPadding, {
  flush: 'post'
})
onBeforeUnmount(() => {
  eventBus.unsubscribe('app.search.term.clear', clearTermEvent)
  setTopBarInert(false)
})

function getFocusableElements() {
  const elements = [document.querySelector(`#${resultsListId} .more-results-cell`)]
  elements.push(...Array.from(document.querySelectorAll(`#${resultsListId} .preview`)))
  return elements.filter(Boolean) as HTMLElement[]
}

const showNoResults = computed(() => {
  return unref(searchResults).every(({ result }) => !result.values.length)
})

// We don't show the search provider in public link context,
// since we are not able to provide search in the public link yet.
// Enable as soon this feature is available.
const isSearchBarEnabled = computed(() => {
  return (
    unref(availableProviders).length &&
    unref(userContextReady) &&
    !unref(publicLinkContextReady) &&
    !unref(isAppActive)
  )
})

// Computed to filter and sort providers that will be displayed
// Only show providers which actually hold results
const displayProviders = computed(() => {
  return unref(availableProviders).filter(
    (provider) => getSearchResultForProvider(provider).values.length
  )
})

function onClear() {
  updateTerm('')
}

function findNextPreviewIndex(previous = false) {
  const elements = getFocusableElements()
  // the preview is loading or has no results, so there is nothing to navigate
  if (!elements.length) {
    return null
  }

  let index =
    activePreviewIndex.value !== null ? activePreviewIndex.value : previous ? elements.length : -1
  const increment = previous ? -1 : 1

  do {
    index += increment
    if (index < 0 || index > elements.length - 1) {
      return 0
    }
  } while (elements[index].classList.contains('disabled'))
  return index
}

function onKeyUpUp() {
  activePreviewIndex.value = findNextPreviewIndex(true)
}

function onKeyUpDown() {
  activePreviewIndex.value = findNextPreviewIndex(false)
}

function getSearchResultForProvider(provider: SearchProvider) {
  return unref(searchResults).find(({ providerId }) => providerId === provider.id)?.result
}

function parseRouteQuery(route: RouteLocationNormalizedLoaded, initialLoad = false) {
  const available =
    (isLocationSpacesActive(unref(router), 'files-spaces-generic') || !!unref(scopeQueryValue)) &&
    !isLocationSpacesActive(unref(router), 'files-spaces-projects')
  if (available !== unref(currentFolderAvailable)) {
    currentFolderAvailable.value = available
  }

  nextTick(() => {
    if (!unref(availableProviders).length) {
      return
    }
    const routeTerm = route?.query?.term
    if (!routeTerm) {
      return
    }
    restoreSearchFromRoute.value = initialLoad
    term.value = queryItemAsString(routeTerm)
  })
}

function getMoreResultsDetailsTextForProvider(provider: SearchProvider) {
  const searchResult = getSearchResultForProvider(provider)
  if (!searchResult?.totalResults) {
    return $gettext('Show all results')
  }

  return $ngettext(
    'Show %{totalResults} result',
    'Show %{totalResults} results',
    searchResult.totalResults,
    {
      totalResults: searchResult.totalResults.toString()
    }
  )
}

const resultsListId = 'files-global-search-results'

function getProviderLabelId(provider: SearchProvider) {
  return `files-global-search-provider-${provider.id}`
}

function getMoreResultsId(provider: SearchProvider) {
  return `files-global-search-more-${provider.id}`
}

function getResultCellId(provider: SearchProvider, { id }: SearchResultValue) {
  return `files-global-search-result-${provider.id}-${id}`
}

// a resource preview shows path and highlights too, which are too verbose to announce. Other
// previews' data isn't necessarily display text, so their cells stay named from content
function getResultCellLabel(provider: SearchProvider, { data }: SearchResultValue) {
  if (toRaw(provider.previewSearch.component) !== ResourcePreview) {
    return undefined
  }
  return data.name
}

// the focus stays in the input while navigating, so the active cell is announced via aria-activedescendant
const activeCellId = computed(() => {
  if (unref(activePreviewIndex) === null || !unref(isPreviewOpen)) {
    return undefined
  }
  return getFocusableElements()[unref(activePreviewIndex)]?.id
})

function showSearchBar() {
  document.getElementById('files-global-search-bar').style.visibility = 'visible'
  const inputElement = document.getElementsByClassName('oc-search-input')[0] as HTMLElement
  inputElement.focus()

  showCancelButton.value = true
}

function cancelSearch() {
  document.getElementById('files-global-search-bar').style.visibility = 'hidden'
  showCancelButton.value = false
}

function hideOptionsDrop() {
  unref(optionsDrop)?.hide()
}

// on phones the open search bar covers the whole top bar, so the controls behind it must not be focusable
function setTopBarInert(inert: boolean) {
  Array.from(document.getElementById('oc-topbar')?.children || [])
    .filter((column) => !column.contains(unref(searchBarRef)))
    .forEach((column) => column.toggleAttribute('inert', inert))
}

// a search bar that gets removed while open comes back closed
watch([showCancelButton, searchBarRef], ([overlayOpen, searchBar]) => {
  if (!searchBar) {
    showCancelButton.value = false
  }
  setTopBarInert(overlayOpen && !!searchBar)
})

parseRouteQuery(unref(router.currentRoute), true)

watch(
  () => unref(router.currentRoute),
  (newRoute) => {
    parseRouteQuery(newRoute)
  }
)

watch(
  () => unref(searchResults),
  () => {
    activePreviewIndex.value = null
  },
  { deep: true }
)
</script>
<style>
@reference '@opencloud-eu/design-system/tailwind';

@layer utilities {
  #files-global-search #files-global-search-bar input,
  #files-global-search #files-global-search-bar input:not(:placeholder-shown) {
    @apply z-[var(--z-index-modal)] sm:z-auto;
  }

  #files-global-search-options {
    max-height: calc(100vh - 60px);
  }
  #files-global-search .oc-search-input {
    @apply inline sm:block transition-none bg-role-surface;
  }

  #files-global-search-options .preview-component button,
  #files-global-search-options .preview-component a {
    @apply p-0 w-auto gap-0;
  }
}
</style>
