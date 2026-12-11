import SearchBar from '../../../src/portals/SearchBar.vue'
import { enableAutoUnmount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import { mock } from 'vitest-mock-extended'
import { Component, h, markRaw, nextTick, ref, shallowRef } from 'vue'
import { defineComponent } from 'vue'
import {
  defaultPlugins,
  mount,
  defaultComponentMocks,
  ocDropStub,
  writable
} from '@opencloud-eu/web-test-helpers'
import { useAvailableProviders } from '../../../src/composables'
import {
  eventBus,
  SearchBarFilter,
  SearchLocationFilterConstants,
  SearchList,
  SearchResult,
  useAuthStore,
  useMessages,
  useResourcesStore
} from '@opencloud-eu/web-pkg'
import { OcFilterChip } from '@opencloud-eu/design-system/components'
import { Resource } from '@opencloud-eu/web-client'
import { Router, RouteLocationNormalizedLoaded } from 'vue-router'
import { debounce } from 'lodash-es'
import type { MockInstance } from 'vitest'

const component = defineComponent({
  emits: ['click', 'keyup'],
  setup(props, ctx) {
    const onClick = (event: Event) => {
      ctx.emit('click', event)
    }
    return { onClick }
  },
  template: '<div @click="onClick"></div>'
})

const { resourcePreviewStub } = vi.hoisted(() => ({
  resourcePreviewStub: { name: 'ResourcePreviewStub', template: '<div></div>' } as Component
}))

const providerFiles = {
  id: 'files',
  displayName: 'Files',
  available: true,
  previewSearch: {
    available: true,
    search: vi.fn(),
    component: markRaw(resourcePreviewStub)
  },
  listSearch: {} as SearchList
}

const providerContacts = {
  id: 'contacts',
  displayName: 'Contacts',
  available: true,
  previewSearch: {
    available: true,
    search: vi.fn(),
    component: markRaw(component)
  }
}

const announceMock = vi.fn()
// exposes a spy as the announce method, so the tests can check what gets announced
const OcHiddenAnnouncerStub = defineComponent({
  setup(_, { expose }) {
    expose({ announce: announceMock })
    return () => h('span')
  }
})

// emits the show and hide events like the real drop, so the component knows whether the preview is open
const OcDropEmittingStub = defineComponent({
  name: 'OcDropStub',
  props: { dropId: { type: String, default: undefined } },
  emits: ['showDrop', 'hideDrop'],
  methods: {
    show(...args: unknown[]) {
      ocDropStub.methods.show(...args)
      this.$emit('showDrop')
    },
    hide(...args: unknown[]) {
      ocDropStub.methods.hide(...args)
      this.$emit('hideDrop')
    }
  },
  template: '<div :id="dropId" tabindex="-1"><slot /></div>'
})

const selectors = {
  search: '#files-global-search',
  noResults: '#no-results',
  searchInput: 'input',
  providerListItem: '.provider',
  providerDisplayName: '.provider .display-name',
  providerMoreResultsLink: '.provider .more-results',
  activePreview: '.preview.active',
  searchFilters: '#files-global-search-filter'
}

vi.mock('lodash-es', () => ({
  debounce: vi.fn((fn) => {
    fn.cancel = vi.fn()
    return fn
  }),
  kebabCase: (fn: unknown) => fn
}))
vi.mock('../../../src/composables/useAvailableProviders')
vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  useIsAppActive: () => false,
  ResourcePreview: resourcePreviewStub
}))

enableAutoUnmount(afterEach)

beforeEach(() => {
  providerFiles.previewSearch.search.mockImplementation(() => {
    return {
      values: [
        { id: 'f1', data: { id: 'f1', name: 'albert.txt' } },
        { id: 'f2', data: { id: 'f2', name: 'marie.txt' } }
      ]
    }
  })

  providerContacts.previewSearch.search.mockImplementation(() => {
    return {
      values: [
        { id: 'c1', data: { id: 'c1', name: 'albert' } },
        { id: 'c2', data: { id: 'c2', name: 'marie' } }
      ]
    }
  })
})

describe('Search Bar portal component', () => {
  test('does not render a search field if no availableProviders given', () => {
    const { wrapper } = getMountedWrapper({ providers: [] })
    expect(wrapper.find(selectors.search).exists()).toBeFalsy()
  })
  test('does not render a search field if no user given', () => {
    const { wrapper } = getMountedWrapper({ userContextReady: false })
    expect(wrapper.find(selectors.search).exists()).toBeFalsy()
  })
  test('updates the search term on input', () => {
    const { wrapper } = getMountedWrapper()
    wrapper.find(selectors.searchInput).setValue('alice')
    expect((wrapper.vm as any).term).toBe('alice')
  })
  test('ignores spaces around the term in the preview search but keeps them in the input', async () => {
    const { wrapper } = getMountedWrapper()
    wrapper.find(selectors.searchInput).setValue(' albert ')
    await flushPromises()
    expect((wrapper.vm as any).term).toBe(' albert ')
    expect(providerFiles.previewSearch.search).toHaveBeenLastCalledWith(
      expect.stringContaining('name:"*albert*"')
    )
  })
  test('does not search if the term consists of spaces only', async () => {
    const { wrapper } = getMountedWrapper()
    providerFiles.previewSearch.search.mockClear()
    wrapper.find(selectors.searchInput).setValue('   ')
    await flushPromises()
    expect(providerFiles.previewSearch.search).not.toHaveBeenCalled()
  })
  test('shows message if no results are available', async () => {
    const { wrapper } = getMountedWrapper()
    providerFiles.previewSearch.search.mockReturnValueOnce({ values: [] })
    providerContacts.previewSearch.search.mockReturnValueOnce({ values: [] })
    wrapper.find(selectors.searchInput).setValue('nothing found')
    await flushPromises()
    expect(wrapper.find(selectors.noResults).exists()).toBe(true)
  })
  test('stops loading and shows the other results if a provider search fails', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { wrapper } = getMountedWrapper()
    providerFiles.previewSearch.search.mockRejectedValueOnce(new Error('500'))
    wrapper.find(selectors.searchInput).setValue('kiwi\\')
    await flushPromises()
    expect((wrapper.vm as any).loading).toBe(false)
    expect(wrapper.findAll(selectors.providerListItem).length).toEqual(1)
    expect(consoleErrorSpy).toHaveBeenCalled()
  })
  test('ignores the results of an outdated search', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { wrapper } = getMountedWrapper({ providers: [providerFiles] })
    let cancelFirstSearch: (e: Error) => void
    providerFiles.previewSearch.search.mockImplementationOnce(
      () => new Promise((_, reject) => (cancelFirstSearch = reject))
    )
    wrapper.find(selectors.searchInput).setValue('kiwi')
    await flushPromises()
    wrapper.find(selectors.searchInput).setValue('kiwis')
    cancelFirstSearch(new Error('cancel'))
    await flushPromises()
    expect((wrapper.vm as any).searchResults).toEqual([
      { providerId: 'files', result: expect.objectContaining({ values: expect.any(Array) }) }
    ])
    expect((wrapper.vm as any).searchResults[0].result.values.length).toBe(2)
  })
  test('stops loading when the term is cleared while a search is running', async () => {
    const { wrapper } = getMountedWrapper({ providers: [providerFiles] })
    providerFiles.previewSearch.search.mockImplementationOnce(() => new Promise(() => undefined))
    wrapper.find(selectors.searchInput).setValue('kiwi')
    await flushPromises()
    expect((wrapper.vm as any).loading).toBe(true)
    const vm = wrapper.vm as any
    vm.term = ''
    await vm.search()
    expect((wrapper.vm as any).loading).toBe(false)
  })
  test('displays all available providers', async () => {
    const { wrapper } = getMountedWrapper()
    wrapper.find(selectors.searchInput).setValue('albert')
    await flushPromises()
    expect(wrapper.findAll(selectors.providerListItem).length).toEqual(2)
  })
  test('only displays provider list item if search results are attached', async () => {
    const { wrapper } = getMountedWrapper()
    providerContacts.previewSearch.search.mockReturnValueOnce({ values: [] })
    wrapper.find(selectors.searchInput).setValue('albert')
    await flushPromises()
    expect(wrapper.findAll(selectors.providerListItem).length).toEqual(1)
  })
  test('displays the provider name in the provider list item', async () => {
    const { wrapper } = getMountedWrapper()
    wrapper.find(selectors.searchInput).setValue('albert')
    await flushPromises()
    const providerDisplayNameItems = wrapper.findAll(selectors.providerDisplayName)
    expect(providerDisplayNameItems.at(0).text()).toEqual('Files')
    expect(providerDisplayNameItems.at(1).text()).toEqual('Contacts')
  })
  test('The search provider only displays the more results link if a listSearch component is present', async () => {
    const { wrapper } = getMountedWrapper()
    wrapper.find(selectors.searchInput).setValue('albert')
    await flushPromises()
    expect(wrapper.findAll(selectors.providerMoreResultsLink).length).toEqual(1)
  })
  test('hides options on key press enter', async () => {
    const { wrapper } = getMountedWrapper()
    wrapper.find(selectors.searchInput).setValue('albert')
    await flushPromises()
    wrapper.find(selectors.searchInput).trigger('keyup.enter')
    expect(ocDropStub.methods.hide).toHaveBeenCalled()
  })
  test('hides options on key press escape', async () => {
    const { wrapper } = getMountedWrapper()
    wrapper.find(selectors.searchInput).setValue('albert')
    await flushPromises()
    wrapper.find(selectors.searchInput).trigger('keyup.esc')
    expect(ocDropStub.methods.hide).toHaveBeenCalled()
  })
  test('hides options if no search term is given', async () => {
    const { wrapper } = getMountedWrapper()
    wrapper.find(selectors.searchInput).setValue('albert')
    await flushPromises()
    wrapper.find(selectors.searchInput).setValue('')
    expect(ocDropStub.methods.hide).toHaveBeenCalled()
  })
  test('sets the search term according to route value on mount', async () => {
    const { wrapper } = getMountedWrapper({ term: 'alice' })
    await flushPromises()
    expect((wrapper.vm as any).term).toBe('alice')
    expect(wrapper.get('input').element.value).toBe('alice')
  })
  test('navigates to files-common-search route on key press enter if search term is given', async () => {
    const { wrapper } = getMountedWrapper()
    wrapper.find(selectors.searchInput).setValue('albert')
    const spyRouterPushStub = wrapper.vm.$router.push
    await flushPromises()
    wrapper.find(selectors.searchInput).trigger('keyup.enter')
    expect(spyRouterPushStub).toHaveBeenCalledTimes(1)
    expect(spyRouterPushStub).toHaveBeenCalledWith({
      name: 'files-common-search',
      query: expect.objectContaining({ term: 'albert', provider: 'files.sdk' })
    })
  })
  test('starts on the first page when navigating to the search results', async () => {
    const { wrapper } = getMountedWrapper({ route: 'files-common-search', query: { page: '2' } })
    wrapper.find(selectors.searchInput).setValue('albert')
    await flushPromises()
    wrapper.find(selectors.searchInput).trigger('keyup.enter')
    expect(wrapper.vm.$router.push).toHaveBeenCalledWith({
      name: 'files-common-search',
      query: expect.not.objectContaining({ page: '2' })
    })
  })
  test('keeps the search filters when searching again on the search results page', async () => {
    const { wrapper } = getMountedWrapper({
      route: 'files-common-search',
      query: { q_mediaType: 'image' }
    })
    await wrapper.find(selectors.searchInput).setValue('albert')
    await flushPromises()
    await wrapper.find(selectors.searchInput).trigger('keyup.enter')
    expect(wrapper.vm.$router.push).toHaveBeenCalledWith({
      name: 'files-common-search',
      query: expect.objectContaining({ term: 'albert', q_mediaType: 'image' })
    })
  })
  test('does not take the query of other views into the search', async () => {
    const { wrapper } = getMountedWrapper({
      route: 'files-common-favorites',
      query: { q_mediaType: 'image' }
    })
    await wrapper.find(selectors.searchInput).setValue('albert')
    await flushPromises()
    expect(wrapper.find(selectors.providerMoreResultsLink).exists()).toBe(true)
    expect(wrapper.findComponent(RouterLinkStub).props('to')).toEqual({
      name: 'files-common-search',
      query: { term: 'albert', useScope: 'false', provider: 'files' }
    })
    await wrapper.find(selectors.searchInput).trigger('keyup.enter')
    expect(wrapper.vm.$router.push).toHaveBeenCalledWith({
      name: 'files-common-search',
      query: { term: 'albert', useScope: 'false', provider: 'files.sdk' }
    })
  })
  test('does not navigate to the list view if no list provider given', async () => {
    const { wrapper } = getMountedWrapper({ providers: [providerContacts] })
    wrapper.find(selectors.searchInput).setValue('albert')
    const spyRouterPushStub = wrapper.vm.$router.push
    await flushPromises()
    wrapper.find(selectors.searchInput).trigger('keyup.enter')
    expect(spyRouterPushStub).not.toHaveBeenCalled()
  })
  test('executes search if term is empty but route is common search', async () => {
    const { wrapper } = getMountedWrapper({
      route: 'files-common-search',
      query: { scope: 'root-dir' },
      store: { resourcesStore: { currentFolder: { fileId: 'root-dir' } } }
    })
    await wrapper
      .findComponent<typeof SearchBarFilter>(selectors.searchFilters)
      .find(`[data-test-id="${SearchLocationFilterConstants.currentFolder}"]`)
      .trigger('click')

    const spyRouterPushStub = wrapper.vm.$router.push
    expect(spyRouterPushStub).toHaveBeenCalledWith({
      name: 'files-common-search',
      query: expect.objectContaining({
        term: '',
        provider: 'files.sdk',
        useScope: 'true',
        scope: 'root-dir'
      })
    })
  })
  test('keeps searching in the current folder when useScope is given via route', async () => {
    const { wrapper } = getMountedWrapper({
      query: { scope: 'folder-id', useScope: 'true' },
      store: { resourcesStore: { currentFolder: { fileId: 'folder-id' } } }
    })
    wrapper.find(selectors.searchInput).setValue('albert')
    await flushPromises()
    expect(providerFiles.previewSearch.search).toHaveBeenLastCalledWith(
      expect.stringContaining('folder-id')
    )
  })
  describe('arrow key navigation in the preview', () => {
    async function pressArrowKeys(wrapper: ReturnType<typeof getMountedWrapper>['wrapper']) {
      await wrapper.find(selectors.searchInput).trigger('keyup.down')
      await wrapper.find(selectors.searchInput).trigger('keyup.up')
    }

    test('does nothing while the preview is loading', async () => {
      const { wrapper } = getMountedWrapper({ attachTo: document.body })
      providerFiles.previewSearch.search.mockImplementationOnce(() => new Promise(() => undefined))
      wrapper.find(selectors.searchInput).setValue('albert')
      await flushPromises()
      await pressArrowKeys(wrapper)
      expect((wrapper.vm as any).activePreviewIndex).toBeNull()
    })
    test('does nothing if the preview has no results', async () => {
      const { wrapper } = getMountedWrapper({ attachTo: document.body })
      providerFiles.previewSearch.search.mockReturnValueOnce({ values: [] })
      providerContacts.previewSearch.search.mockReturnValueOnce({ values: [] })
      wrapper.find(selectors.searchInput).setValue('nothing found')
      await flushPromises()
      expect(wrapper.find(selectors.noResults).exists()).toBe(true)
      await pressArrowKeys(wrapper)
      expect((wrapper.vm as any).activePreviewIndex).toBeNull()
    })
    test('moves through the more results link and the preview results', async () => {
      const { wrapper } = getMountedWrapper({ attachTo: document.body })
      wrapper.find(selectors.searchInput).setValue('albert')
      await flushPromises()
      await wrapper.find(selectors.searchInput).trigger('keyup.down')
      expect((wrapper.vm as any).activePreviewIndex).toBe(0)
      await wrapper.find(selectors.searchInput).trigger('keyup.down')
      expect((wrapper.vm as any).activePreviewIndex).toBe(1)
      await wrapper.find(selectors.searchInput).trigger('keyup.up')
      expect((wrapper.vm as any).activePreviewIndex).toBe(0)
    })
    test('selects the last preview result on arrow up', async () => {
      const { wrapper } = getMountedWrapper({ attachTo: document.body })
      wrapper.find(selectors.searchInput).setValue('albert')
      await flushPromises()
      await wrapper.find(selectors.searchInput).trigger('keyup.up')
      expect((wrapper.vm as any).activePreviewIndex).toBe(4)
    })
    describe('without a more results link', () => {
      async function getActiveSearchIds(wrapper: ReturnType<typeof getMountedWrapper>['wrapper']) {
        await nextTick()
        return wrapper.findAll(selectors.activePreview).map((el) => el.attributes('data-search-id'))
      }

      test('starts with the first preview result', async () => {
        const { wrapper } = getMountedWrapper({
          providers: [providerContacts],
          attachTo: document.body
        })
        wrapper.find(selectors.searchInput).setValue('albert')
        await flushPromises()
        await wrapper.find(selectors.searchInput).trigger('keyup.down')
        expect(await getActiveSearchIds(wrapper)).toEqual(['c1'])
      })
      test('keeps a preview result selected when wrapping around', async () => {
        const { wrapper } = getMountedWrapper({
          providers: [providerContacts],
          attachTo: document.body
        })
        wrapper.find(selectors.searchInput).setValue('albert')
        await flushPromises()
        await wrapper.find(selectors.searchInput).trigger('keyup.down')
        await wrapper.find(selectors.searchInput).trigger('keyup.up')
        expect(await getActiveSearchIds(wrapper)).toEqual(['c1'])
        await wrapper.find(selectors.searchInput).trigger('keyup.down')
        await wrapper.find(selectors.searchInput).trigger('keyup.down')
        expect(await getActiveSearchIds(wrapper)).toEqual(['c1'])
      })
    })
  })
  describe('combobox semantics', () => {
    async function getSearchWithResults() {
      const { wrapper } = getMountedWrapper({ attachTo: document.body })
      wrapper.find(selectors.searchInput).setValue('albert')
      await flushPromises()
      return wrapper
    }

    test('the input controls the results grid', async () => {
      const wrapper = await getSearchWithResults()
      const input = wrapper.find(selectors.searchInput)
      expect(input.attributes('role')).toBe('combobox')
      const grid = wrapper.find(`#${input.attributes('aria-controls')}`)
      expect(grid.attributes('role')).toBe('grid')
    })
    test('takes the focus off a clicked result, so the closing preview cannot return it to the input', async () => {
      const wrapper = await getSearchWithResults()
      const link = wrapper.find(selectors.providerMoreResultsLink)
      ;(link.element as HTMLElement).focus()
      expect(document.activeElement).toBe(link.element)
      await link.trigger('click')
      expect(document.activeElement).not.toBe(link.element)
      expect(document.activeElement).not.toBe(wrapper.find(selectors.searchInput).element)
    })
    test('takes the focus off the preview when a click focuses the drop instead of the result', async () => {
      const wrapper = await getSearchWithResults()
      const drop = wrapper.find('#files-global-search-options').element as HTMLElement
      drop.focus()
      expect(document.activeElement).toBe(drop)
      await wrapper.find(selectors.providerMoreResultsLink).trigger('click')
      expect(document.activeElement).not.toBe(drop)
      expect(document.activeElement).not.toBe(wrapper.find(selectors.searchInput).element)
    })
    test('anchors the preview to the whole search bar, including the location filter', async () => {
      const wrapper = await getSearchWithResults()
      const searchBar = wrapper.find('#files-global-search-bar').element
      expect(searchBar.contains(wrapper.find(selectors.searchFilters).element)).toBe(true)
      expect(ocDropStub.methods.show).toHaveBeenLastCalledWith({
        noFocus: true,
        anchorElement: searchBar
      })
    })
    test('groups the rows by provider', async () => {
      const wrapper = await getSearchWithResults()
      const groups = wrapper.findAll(selectors.providerListItem)
      expect(groups.map((g) => g.attributes('role'))).toEqual(['rowgroup', 'rowgroup'])
      const labelId = groups[0].attributes('aria-labelledby')
      expect(wrapper.find(`#${labelId}`).text()).toBe('Files')
    })
    test('renders each result in a cell of its own row', async () => {
      const wrapper = await getSearchWithResults()
      const cells = wrapper.findAll('[role="row"] > [role="gridcell"].preview')
      expect(cells.map((c) => c.attributes('data-search-id'))).toEqual(['f1', 'f2', 'c1', 'c2'])
    })
    test('names resource cells after the resource and leaves other cells named from content', async () => {
      const wrapper = await getSearchWithResults()
      const cells = wrapper.findAll('[role="gridcell"].preview')
      expect(cells.map((c) => c.attributes('aria-label'))).toEqual([
        'albert.txt',
        'marie.txt',
        undefined,
        undefined
      ])
    })
    test('references the more results cell first', async () => {
      const wrapper = await getSearchWithResults()
      const input = wrapper.find(selectors.searchInput)
      expect(input.attributes('aria-activedescendant')).toBeUndefined()

      await input.trigger('keyup.down')
      const active = wrapper.find(`[id="${input.attributes('aria-activedescendant')}"]`)
      expect(active.find('.more-results').exists()).toBe(true)
      expect(active.attributes('aria-selected')).toBe('true')
    })
    test('references the active result cell while navigating with arrow keys', async () => {
      const wrapper = await getSearchWithResults()
      const input = wrapper.find(selectors.searchInput)
      await input.trigger('keyup.down')
      await input.trigger('keyup.down')
      const active = wrapper.find(`[id="${input.attributes('aria-activedescendant')}"]`)
      expect(active.attributes('data-search-id')).toBe('f1')
      expect(active.attributes('aria-selected')).toBe('true')
      expect(wrapper.findAll('[aria-selected="true"]')).toHaveLength(1)
    })
    test('drops the active cell reference when the preview closes', async () => {
      const wrapper = await getSearchWithResults()
      const input = wrapper.find(selectors.searchInput)
      await input.trigger('keyup.down')
      expect(input.attributes('aria-activedescendant')).toBeDefined()
      ;(wrapper.vm as any).optionsDrop.hide()
      await nextTick()
      expect(input.attributes('aria-activedescendant')).toBeUndefined()
    })
    test('keeps the controlled grid while the preview is loading or has no results', async () => {
      const { wrapper } = getMountedWrapper({ attachTo: document.body })
      const input = wrapper.find(selectors.searchInput)
      providerFiles.previewSearch.search.mockImplementationOnce(() => new Promise(() => undefined))
      input.setValue('albert')
      await flushPromises()
      expect(input.attributes('role')).toBe('combobox')
      expect(wrapper.find(`#${input.attributes('aria-controls')}`).attributes('role')).toBe('grid')
      expect(wrapper.findAll('[role="grid"] [role="row"]')).toHaveLength(1)
      expect(wrapper.find('[role="grid"] [role="gridcell"]').text()).toBe('Searching ...')

      providerFiles.previewSearch.search.mockReturnValueOnce({ values: [] })
      providerContacts.previewSearch.search.mockReturnValueOnce({ values: [] })
      input.setValue('nothing found')
      await flushPromises()
      expect(input.attributes('role')).toBe('combobox')
      expect(wrapper.find(`#${input.attributes('aria-controls')}`).attributes('role')).toBe('grid')
      expect(wrapper.find(selectors.noResults).attributes('role')).toBe('gridcell')
      expect(wrapper.find('[role="rowgroup"]').exists()).toBe(false)
    })
  })
  describe('while the search is debounced', () => {
    beforeEach(async () => {
      vi.useFakeTimers()
      const { debounce: realDebounce } =
        await vi.importActual<typeof import('lodash-es')>('lodash-es')
      vi.mocked(debounce).mockImplementationOnce(realDebounce)
      providerFiles.previewSearch.search.mockReturnValue({ values: [] })
      providerContacts.previewSearch.search.mockReturnValue({ values: [] })
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    test('shows "Searching ..." instead of "No results" until the search for the term finished', async () => {
      const { wrapper } = getMountedWrapper()
      await wrapper.find(selectors.searchInput).setValue('nothing')
      await wrapper.find(selectors.searchInput).setValue('nothing found')

      expect(providerFiles.previewSearch.search).not.toHaveBeenCalled()
      expect(wrapper.find(selectors.noResults).exists()).toBe(false)
      expect(wrapper.text()).toContain('Searching ...')

      await vi.runAllTimersAsync()
      expect(providerFiles.previewSearch.search).toHaveBeenCalledTimes(1)
      expect(wrapper.find(selectors.noResults).exists()).toBe(true)
    })
    test('does not show "Searching ..." for a term of spaces only', async () => {
      const { wrapper } = getMountedWrapper()
      await wrapper.find(selectors.searchInput).setValue('   ')
      expect(wrapper.text()).not.toContain('Searching ...')
    })
    test('stops showing "Searching ..." when the pending search gets cancelled by Enter', async () => {
      const { wrapper } = getMountedWrapper()
      await wrapper.find(selectors.searchInput).setValue('albert')
      await wrapper.find(selectors.searchInput).trigger('keyup.enter')
      await vi.runAllTimersAsync()

      expect(providerFiles.previewSearch.search).not.toHaveBeenCalled()
      expect(wrapper.text()).not.toContain('Searching ...')
    })
    test('opens the results page for the new term on Enter after arrow navigation and typing', async () => {
      providerFiles.previewSearch.search.mockReturnValue({
        values: [{ id: 'f1', data: { id: 'f1', name: 'albert.txt' } }]
      })
      const { wrapper, mocks } = getMountedWrapper({
        providers: [providerFiles],
        attachTo: document.body
      })
      await wrapper.find(selectors.searchInput).setValue('albert')
      await vi.runAllTimersAsync()
      await wrapper.find(selectors.searchInput).trigger('keyup.down')
      expect((wrapper.vm as any).activePreviewIndex).toBe(0)

      await wrapper.find(selectors.searchInput).setValue('alberta')
      await wrapper.find(selectors.searchInput).trigger('keyup.enter')

      expect(mocks.$router.push).toHaveBeenCalledWith(
        expect.objectContaining({
          query: expect.objectContaining({ term: 'alberta', provider: 'files.sdk' })
        })
      )
    })
    test('announces nothing for a search that settles while a newer one is pending', async () => {
      const { wrapper } = getMountedWrapper({
        providers: [providerFiles],
        attachTo: document.body
      })
      let resolveSearch: (result: SearchResult) => void
      providerFiles.previewSearch.search.mockImplementationOnce(
        () => new Promise((resolve) => (resolveSearch = resolve))
      )
      const input = wrapper.find<HTMLInputElement>(selectors.searchInput)
      input.element.focus()
      await input.setValue('albert')
      await vi.advanceTimersByTimeAsync(500)
      expect(providerFiles.previewSearch.search).toHaveBeenCalledTimes(1)

      await input.setValue('alberta')
      resolveSearch({ values: [mock<SearchResult['values'][number]>()], totalResults: 12 })
      await vi.advanceTimersByTimeAsync(100)
      expect(wrapper.text()).toContain('Searching ...')
      expect(announceMock).not.toHaveBeenCalledWith(expect.stringMatching(/.+/))

      await vi.runAllTimersAsync()
      expect(providerFiles.previewSearch.search).toHaveBeenCalledTimes(2)
      expect(announceMock).toHaveBeenLastCalledWith('No results')
    })
  })
  describe('results announcement', () => {
    afterEach(() => {
      announceMock.mockReset()
    })

    type Wrapper = ReturnType<typeof getMountedWrapper>['wrapper']

    async function typeTerm(wrapper: Wrapper, term: string) {
      const input = wrapper.find<HTMLInputElement>(selectors.searchInput)
      input.element.focus()
      await input.setValue(term)
      await flushPromises()
    }

    test('announces the total number of results once the search has settled', async () => {
      const { wrapper } = getMountedWrapper({ providers: [providerFiles], attachTo: document.body })
      let resolveSearch: (result: SearchResult) => void
      providerFiles.previewSearch.search.mockImplementationOnce(
        () => new Promise((resolve) => (resolveSearch = resolve))
      )
      await typeTerm(wrapper, 'albert')
      expect(announceMock).not.toHaveBeenCalledWith(expect.stringMatching(/.+/))

      resolveSearch({ values: [mock<SearchResult['values'][number]>()], totalResults: 12 })
      await flushPromises()
      expect(announceMock).toHaveBeenLastCalledWith('12 results')
    })
    test('announces the total number of results of all providers', async () => {
      const { wrapper } = getMountedWrapper({ attachTo: document.body })
      providerFiles.previewSearch.search.mockReturnValueOnce({
        values: [mock<SearchResult['values'][number]>()],
        totalResults: 12
      })
      providerContacts.previewSearch.search.mockReturnValueOnce({
        values: [mock<SearchResult['values'][number]>()],
        totalResults: 3
      })
      await typeTerm(wrapper, 'albert')
      expect(announceMock).toHaveBeenLastCalledWith('15 results')
    })
    test('announces results without a number if a total is unknown', async () => {
      const { wrapper } = getMountedWrapper({ attachTo: document.body })
      providerFiles.previewSearch.search.mockReturnValueOnce({
        values: [mock<SearchResult['values'][number]>()],
        totalResults: 12
      })
      await typeTerm(wrapper, 'albert')
      expect(announceMock).toHaveBeenLastCalledWith('Results found')
    })
    test('announces "No results" if nothing was found', async () => {
      const { wrapper } = getMountedWrapper({ attachTo: document.body })
      providerFiles.previewSearch.search.mockReturnValueOnce({ values: [] })
      providerContacts.previewSearch.search.mockReturnValueOnce({ values: [] })
      await typeTerm(wrapper, 'nothing found')
      expect(announceMock).toHaveBeenLastCalledWith('No results')
    })
    test.each(['', '   '])('announces nothing for the term "%s"', async (term) => {
      const { wrapper } = getMountedWrapper({ attachTo: document.body })
      await typeTerm(wrapper, term)
      expect(announceMock).not.toHaveBeenCalledWith(expect.stringMatching(/.+/))
    })
    test('re-announces the results when the same term gets searched again', async () => {
      const { wrapper } = getMountedWrapper({ attachTo: document.body })
      await typeTerm(wrapper, 'albert')
      expect(announceMock).toHaveBeenCalledTimes(1)
      expect(announceMock).toHaveBeenLastCalledWith('Results found')

      await wrapper.find(selectors.searchInput).trigger('click')
      await flushPromises()
      expect(announceMock).toHaveBeenCalledTimes(2)
      expect(announceMock).toHaveBeenLastCalledWith('Results found')
    })
    test('clears the announcement when the term gets cleared', async () => {
      const { wrapper } = getMountedWrapper({ attachTo: document.body })
      await typeTerm(wrapper, 'albert')
      await typeTerm(wrapper, '')
      expect(announceMock).toHaveBeenLastCalledWith('')
    })
    test('announces nothing if no provider has a preview', async () => {
      const providerWithoutPreview = {
        ...providerFiles,
        previewSearch: { ...providerFiles.previewSearch, available: false }
      }
      const { wrapper } = getMountedWrapper({
        providers: [providerWithoutPreview],
        attachTo: document.body
      })
      await typeTerm(wrapper, 'albert')
      expect(announceMock).not.toHaveBeenCalledWith(expect.stringMatching(/.+/))
    })
    test.each([
      {
        closedBy: 'opening the results page',
        close: (wrapper: Wrapper) => wrapper.find(selectors.searchInput).trigger('keyup.enter')
      },
      {
        closedBy: 'tabbing away',
        close: (wrapper: Wrapper) => wrapper.find(selectors.searchInput).trigger('keydown.tab')
      },
      {
        closedBy: 'a click outside',
        close: (wrapper: Wrapper) =>
          wrapper.findComponent({ ref: 'optionsDropRef' }).vm.$emit('hideDrop')
      }
    ])(
      'announces nothing if the preview got closed by $closedBy before the search settled',
      async ({ close }) => {
        const { wrapper } = getMountedWrapper({
          providers: [providerFiles],
          attachTo: document.body
        })
        let resolveSearch: (result: SearchResult) => void
        providerFiles.previewSearch.search.mockImplementationOnce(
          () => new Promise((resolve) => (resolveSearch = resolve))
        )
        await typeTerm(wrapper, 'albert')
        await close(wrapper)

        resolveSearch({ values: [mock<SearchResult['values'][number]>()], totalResults: 12 })
        await flushPromises()
        expect(announceMock).not.toHaveBeenCalledWith(expect.stringMatching(/.+/))
      }
    )
    test('announces nothing for a search in the background', async () => {
      const { wrapper, resourcesStore } = getMountedWrapper({
        store: { resourcesStore: { currentFolder: { fileId: 'folder-id' } } },
        attachTo: document.body
      })
      await typeTerm(wrapper, 'albert')
      expect(announceMock).toHaveBeenCalledTimes(1)

      wrapper.find<HTMLInputElement>(selectors.searchInput).element.blur()
      providerFiles.previewSearch.search.mockClear()
      resourcesStore.currentFolder = mock<Resource>({ fileId: 'other-folder-id' })
      await flushPromises()
      expect(providerFiles.previewSearch.search).toHaveBeenCalled()
      expect(announceMock).toHaveBeenCalledTimes(1)
    })
  })
  describe('failed preview search', () => {
    afterEach(() => {
      announceMock.mockReset()
    })

    type Wrapper = ReturnType<typeof getMountedWrapper>['wrapper']

    async function typeTerm(wrapper: Wrapper, term: string) {
      const input = wrapper.find<HTMLInputElement>(selectors.searchInput)
      input.element.focus()
      await input.setValue(term)
      await flushPromises()
    }

    beforeEach(() => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
    })

    test('shows an error message instead of announcing "No results"', async () => {
      const { wrapper } = getMountedWrapper({ providers: [providerFiles], attachTo: document.body })
      providerFiles.previewSearch.search.mockRejectedValueOnce(new Error('500'))
      await typeTerm(wrapper, 'albert')
      expect(useMessages().showErrorMessage).toHaveBeenCalledTimes(1)
      expect(useMessages().showErrorMessage).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Failed to search' })
      )
      expect(announceMock).not.toHaveBeenCalledWith('No results')
    })
    test('shows no error message if the preview got closed by opening the results page before the search failed', async () => {
      const { wrapper } = getMountedWrapper({ providers: [providerFiles], attachTo: document.body })
      let failSearch: (e: Error) => void
      providerFiles.previewSearch.search.mockImplementationOnce(
        () => new Promise((_, reject) => (failSearch = reject))
      )
      await typeTerm(wrapper, 'albert')
      await wrapper.find(selectors.searchInput).trigger('keyup.enter')

      failSearch(new Error('500'))
      await flushPromises()
      expect(useMessages().showErrorMessage).not.toHaveBeenCalled()
    })
    test('shows no error message for an outdated search', async () => {
      const { wrapper } = getMountedWrapper({ providers: [providerFiles], attachTo: document.body })
      let failFirstSearch: (e: Error) => void
      providerFiles.previewSearch.search.mockImplementationOnce(
        () => new Promise((_, reject) => (failFirstSearch = reject))
      )
      await typeTerm(wrapper, 'kiwi')
      await typeTerm(wrapper, 'kiwis')

      failFirstSearch(new Error('500'))
      await flushPromises()
      expect(useMessages().showErrorMessage).not.toHaveBeenCalled()
      expect(announceMock).toHaveBeenLastCalledWith('Results found')
    })
  })
  describe('submitting the search', () => {
    let publishSpy: MockInstance
    beforeEach(() => {
      publishSpy = vi.spyOn(eventBus, 'publish')
    })
    afterEach(() => {
      publishSpy.mockRestore()
    })

    test.each([
      {
        submittedBy: 'pressing Enter',
        submit: (wrapper: ReturnType<typeof getMountedWrapper>['wrapper']) =>
          wrapper.find(selectors.searchInput).trigger('keyup.enter')
      },
      {
        submittedBy: 'clicking the search icon',
        submit: (wrapper: ReturnType<typeof getMountedWrapper>['wrapper']) =>
          wrapper.find('button[aria-label="Search"]').trigger('click')
      }
    ])(
      'lets the results page search again by $submittedBy, also for the same search',
      async ({ submit }) => {
        const query = { term: 'albert', provider: 'files.sdk', useScope: 'false' }
        const { wrapper, mocks } = getMountedWrapper({ route: 'files-common-search', query })
        await flushPromises()

        await submit(wrapper)
        await submit(wrapper)

        expect(mocks.$router.push).toHaveBeenCalledTimes(2)
        expect(mocks.$router.push).toHaveBeenLastCalledWith({
          name: 'files-common-search',
          query: expect.objectContaining(query)
        })
        expect(publishSpy).toHaveBeenCalledTimes(2)
        expect(publishSpy).toHaveBeenLastCalledWith(
          'app.search.submit',
          expect.objectContaining(query)
        )
      }
    )
  })
  describe('mobile search overlay', () => {
    function mountInTopBar() {
      document.body.innerHTML =
        '<header id="oc-topbar"><div id="left"><button>Menu</button></div><div id="center"></div><div id="right"><button>Account</button></div></header>'
      const { wrapper } = getMountedWrapper({ attachTo: document.getElementById('center') })
      const isInert = (selector: string) => document.querySelector(selector).hasAttribute('inert')
      const toggle = () => wrapper.find('[aria-label="Click to display and focus the search bar"]')
      return { wrapper, isInert, toggle }
    }

    test('takes the covered top bar controls out of the tab order while it is open', async () => {
      const { wrapper, isInert, toggle } = mountInTopBar()
      await toggle().trigger('click')

      expect(isInert('#left')).toBe(true)
      expect(isInert('#right')).toBe(true)
      expect(isInert('#center')).toBe(false)
      expect(toggle().attributes('inert')).toBeDefined()

      ;(wrapper.vm as any).cancelSearch()
      await nextTick()

      expect(isInert('#left')).toBe(false)
      expect(isInert('#right')).toBe(false)
      expect(toggle().attributes('inert')).toBeUndefined()
    })
    test('gives the top bar controls back when the open search bar gets removed', async () => {
      const { isInert, toggle } = mountInTopBar()
      await toggle().trigger('click')
      expect(isInert('#right')).toBe(true)

      useAuthStore().userContextReady = false
      await nextTick()

      expect(isInert('#left')).toBe(false)
      expect(isInert('#right')).toBe(false)
    })
    test('gives the top bar controls back when it gets unmounted while open', async () => {
      const { wrapper, isInert, toggle } = mountInTopBar()
      await toggle().trigger('click')
      expect(isInert('#right')).toBe(true)

      wrapper.unmount()

      expect(isInert('#left')).toBe(false)
      expect(isInert('#right')).toBe(false)
    })
  })
  describe('search location across views', () => {
    test('discards an in-flight preview from the previous scope', async () => {
      const { wrapper } = getMountedWrapper({
        store: { resourcesStore: { currentFolder: { fileId: 'folder-id' } } }
      })
      await flushPromises()
      let resolveUnscoped: (result: SearchResult) => void
      let resolveScoped: (result: SearchResult) => void
      providerFiles.previewSearch.search
        .mockReturnValueOnce(
          new Promise<SearchResult>((resolve) => {
            resolveUnscoped = resolve
          })
        )
        .mockReturnValueOnce(
          new Promise<SearchResult>((resolve) => {
            resolveScoped = resolve
          })
        )
      await wrapper.find(selectors.searchInput).setValue('albert')
      await flushPromises()
      expect(providerFiles.previewSearch.search).toHaveBeenCalledTimes(1)
      await wrapper
        .find(`[data-test-id="${SearchLocationFilterConstants.currentFolder}"]`)
        .trigger('click')
      await flushPromises()
      expect(providerFiles.previewSearch.search).toHaveBeenCalledTimes(2)

      resolveUnscoped({
        totalResults: 1,
        values: [{ id: 'old-scope', data: { id: 'old-scope', name: 'albert' } }]
      })
      await flushPromises()
      resolveScoped({
        totalResults: 1,
        values: [{ id: 'current-folder', data: { id: 'current-folder', name: 'albert' } }]
      })
      await flushPromises()
      expect(wrapper.find('[data-search-id="old-scope"]').exists()).toBe(false)
      expect(wrapper.find('[data-search-id="current-folder"]').exists()).toBe(true)
    })
    test('uses the URL scope on the results page even if the previous folder is still in the store', async () => {
      const { wrapper, mocks } = getMountedWrapper({
        route: 'files-common-search',
        query: { scope: 'linked-folder', useScope: 'true' },
        store: { resourcesStore: { currentFolder: { fileId: 'previous-folder' } } }
      })
      await flushPromises()
      await wrapper.find(selectors.searchInput).setValue('albert')
      await flushPromises()
      expect(providerFiles.previewSearch.search).toHaveBeenLastCalledWith(
        'name:"*albert*" AND scope:linked-folder'
      )
      await wrapper.find(selectors.searchInput).trigger('keyup.enter')
      expect(mocks.$router.push).toHaveBeenLastCalledWith({
        name: 'files-common-search',
        query: expect.objectContaining({ scope: 'linked-folder', useScope: 'true' })
      })
    })

    test('restores an explicit folder selection after visiting Favorites', async () => {
      const { wrapper, currentRoute, mocks, resourcesStore } = getMountedWrapper({
        store: { resourcesStore: { currentFolder: { fileId: 'first-folder' } } }
      })
      await flushPromises()
      await wrapper.find(selectors.searchInput).setValue('albert')
      await wrapper
        .find(`[data-test-id="${SearchLocationFilterConstants.currentFolder}"]`)
        .trigger('click')
      await flushPromises()
      expect(providerFiles.previewSearch.search).toHaveBeenLastCalledWith(
        'name:"*albert*" AND scope:first-folder'
      )

      currentRoute.value = {
        ...currentRoute.value,
        name: 'files-common-favorites',
        path: '/favorites',
        query: {}
      }
      await flushPromises()
      expect(wrapper.findComponent(OcFilterChip).props('selectedItemNames')).toEqual(['All files'])
      expect(providerFiles.previewSearch.search).toHaveBeenLastCalledWith('name:"*albert*"')
      expect(mocks.$router.push).not.toHaveBeenCalled()

      currentRoute.value = {
        ...currentRoute.value,
        name: 'files-spaces-generic',
        path: '/spaces/second-folder',
        query: {}
      }
      resourcesStore.currentFolder = { fileId: 'second-folder' } as Resource
      await flushPromises()
      expect(wrapper.findComponent(OcFilterChip).props('selectedItemNames')).toEqual([
        'Current folder'
      ])
      expect(providerFiles.previewSearch.search).toHaveBeenLastCalledWith(
        'name:"*albert*" AND scope:second-folder'
      )
    })

    test.each([
      'files-common-favorites',
      'files-spaces-projects',
      'files-shares-with-me',
      'files-shares-with-others',
      'files-trash-generic'
    ])(
      'keeps the filter and search unscoped after visiting %s following a reload',
      async (route) => {
        const { wrapper, currentRoute, mocks, resourcesStore } = getMountedWrapper({
          route: 'files-common-search',
          query: { scope: 'folder-id', useScope: 'true' }
        })
        await flushPromises()
        expect(mocks.$router.push).not.toHaveBeenCalled()

        currentRoute.value = {
          ...currentRoute.value,
          name: route,
          path: `/${route}`,
          query: {}
        }
        await flushPromises()
        expect(wrapper.findComponent(OcFilterChip).props('selectedItemNames')).toEqual([
          'All files'
        ])
        currentRoute.value = {
          ...currentRoute.value,
          name: 'files-spaces-generic',
          path: '/spaces/folder-id',
          query: {}
        }
        resourcesStore.currentFolder = { fileId: 'folder-id' } as Resource
        await flushPromises()

        expect(wrapper.findComponent(OcFilterChip).props('selectedItemNames')).toEqual([
          'All files'
        ])
        await wrapper.find(selectors.searchInput).setValue('albert')
        await flushPromises()
        expect(providerFiles.previewSearch.search).toHaveBeenLastCalledWith('name:"*albert*"')
        await wrapper.find(selectors.searchInput).trigger('keyup.enter')
        expect(mocks.$router.push).toHaveBeenLastCalledWith({
          name: 'files-common-search',
          query: expect.objectContaining({ useScope: 'false' })
        })
      }
    )

    test('searches all files when entering a vault from scoped search results', async () => {
      const { wrapper, currentRoute, mocks, resourcesStore } = getMountedWrapper({
        route: 'files-common-search',
        query: { scope: 'folder-id', useScope: 'true' }
      })
      await flushPromises()
      currentRoute.value = {
        ...currentRoute.value,
        name: 'files-spaces-generic',
        path: '/spaces/test.vault',
        query: {}
      }
      resourcesStore.currentFolder = { fileId: 'vault-id', isInVault: true } as Resource
      await flushPromises()

      expect(wrapper.findComponent(OcFilterChip).props('selectedItemNames')).toEqual(['All files'])
      await wrapper.find(selectors.searchInput).setValue('albert')
      await flushPromises()
      expect(providerFiles.previewSearch.search).toHaveBeenLastCalledWith('name:"*albert*"')
      await wrapper.find(selectors.searchInput).trigger('keyup.enter')
      expect(mocks.$router.push).toHaveBeenLastCalledWith({
        name: 'files-common-search',
        query: expect.objectContaining({ useScope: 'false' })
      })
    })

    test('follows search scope query changes without navigating automatically', async () => {
      const { wrapper, currentRoute, mocks } = getMountedWrapper({
        route: 'files-common-search',
        query: { scope: 'folder-id', useScope: 'false' }
      })
      await flushPromises()
      currentRoute.value = {
        ...currentRoute.value,
        query: { scope: 'folder-id', useScope: 'true' }
      }
      await flushPromises()
      expect(wrapper.findComponent(OcFilterChip).props('selectedItemNames')).toEqual([
        'Current folder'
      ])
      await wrapper.find(selectors.searchInput).setValue('albert')
      await flushPromises()
      expect(providerFiles.previewSearch.search).toHaveBeenLastCalledWith(
        'name:"*albert*" AND scope:folder-id'
      )
      expect(mocks.$router.push).not.toHaveBeenCalled()

      currentRoute.value = {
        ...currentRoute.value,
        query: { scope: 'folder-id', useScope: 'false' }
      }
      await flushPromises()
      expect(wrapper.findComponent(OcFilterChip).props('selectedItemNames')).toEqual(['All files'])
      await wrapper.find(selectors.searchInput).trigger('click')
      await flushPromises()
      expect(providerFiles.previewSearch.search).toHaveBeenLastCalledWith('name:"*albert*"')
      await wrapper.find(selectors.searchInput).setValue('marie')
      await flushPromises()
      expect(providerFiles.previewSearch.search).toHaveBeenLastCalledWith('name:"*marie*"')
      expect(mocks.$router.push).not.toHaveBeenCalled()
    })

    test('cancels a pending preview search when navigating to the results with Enter', async () => {
      // a pending preview search would cancel the results search it shares its task with (endless spinner)
      const { wrapper, mocks } = getMountedWrapper({
        store: { resourcesStore: { currentFolder: { fileId: 'folder-id' } } }
      })
      const debouncedSearch = vi.mocked(debounce).mock.results.at(-1).value
      await flushPromises()
      await wrapper.find(selectors.searchInput).setValue('albert')
      await wrapper
        .find(`[data-test-id="${SearchLocationFilterConstants.currentFolder}"]`)
        .trigger('click')
      await wrapper.find(selectors.searchInput).trigger('keyup.enter')

      expect(mocks.$router.push).toHaveBeenLastCalledWith({
        name: 'files-common-search',
        query: expect.objectContaining({ term: 'albert', useScope: 'true' })
      })
      expect(debouncedSearch.cancel).toHaveBeenCalled()
    })
    test('does not start a preview search when the location filter changes on the results page', async () => {
      // a preview search would cancel the results search it shares its task with (endless spinner)
      const { wrapper, mocks } = getMountedWrapper({
        route: 'files-common-search',
        term: 'albert',
        query: { scope: 'folder-id', useScope: 'true' },
        store: { resourcesStore: { currentFolder: { fileId: 'folder-id' } } }
      })
      await flushPromises()
      providerFiles.previewSearch.search.mockClear()

      await wrapper
        .find(`[data-test-id="${SearchLocationFilterConstants.allFiles}"]`)
        .trigger('click')
      await flushPromises()

      expect(mocks.$router.push).toHaveBeenLastCalledWith({
        name: 'files-common-search',
        query: expect.objectContaining({ term: 'albert', useScope: 'false' })
      })
      expect(providerFiles.previewSearch.search).not.toHaveBeenCalled()
    })
    test('does not start a preview search when only the scope query changes on the results page', async () => {
      const { currentRoute } = getMountedWrapper({
        route: 'files-common-search',
        term: 'albert',
        query: { scope: 'folder-id', useScope: 'true' }
      })
      await flushPromises()
      providerFiles.previewSearch.search.mockClear()

      currentRoute.value = {
        ...currentRoute.value,
        query: { term: 'albert', scope: 'folder-id', useScope: 'false' }
      }
      await flushPromises()

      expect(providerFiles.previewSearch.search).not.toHaveBeenCalled()
    })
    test('uses the new scope for preview and result links when the scope changes with the same term', async () => {
      const { wrapper, currentRoute } = getMountedWrapper({
        route: 'files-common-search',
        query: { scope: 'first-folder', useScope: 'true' }
      })
      await flushPromises()
      await wrapper.find(selectors.searchInput).setValue('albert')
      await flushPromises()
      currentRoute.value = {
        ...currentRoute.value,
        query: { term: 'albert', scope: 'second-folder', useScope: 'true' }
      }
      await flushPromises()
      await wrapper.find(selectors.searchInput).trigger('click')
      await flushPromises()
      expect(providerFiles.previewSearch.search).toHaveBeenLastCalledWith(
        'name:"*albert*" AND scope:second-folder'
      )
      expect(wrapper.findComponent(RouterLinkStub).props('to')).toMatchObject({
        query: { term: 'albert', scope: 'second-folder', useScope: 'true' }
      })
    })
  })
  test('does not execute search if term is empty and route is not common search', async () => {
    const { wrapper } = getMountedWrapper()
    await wrapper
      .findComponent<typeof SearchBarFilter>(selectors.searchFilters)
      .find(`[data-test-id="${SearchLocationFilterConstants.currentFolder}"]`)
      .trigger('click')

    const spyRouterPushStub = wrapper.vm.$router.push
    expect(spyRouterPushStub).not.toHaveBeenCalled()
  })
  test('focuses the search input on the search shortcut', () => {
    const { wrapper } = getMountedWrapper({ attachTo: document.body })
    const nonEditableTarget = document.createElement('button')
    document.body.appendChild(nonEditableTarget)
    nonEditableTarget.focus()

    ;(wrapper.vm as any).onSearchShortcut()
    expect(document.activeElement).toBe(wrapper.find(selectors.searchInput).element)
    nonEditableTarget.remove()
  })
  test('clears search term on key press esc while input has focus', async () => {
    const { wrapper } = getMountedWrapper()
    wrapper.find(selectors.searchInput).setValue('albert')
    await flushPromises()
    wrapper.find(selectors.searchInput).trigger('keyup.esc')
    expect((wrapper.vm as any).term).toBe('')
  })
  test('clears search term and hides options on app.search.term.clear event', async () => {
    const { wrapper } = getMountedWrapper()
    wrapper.find(selectors.searchInput).setValue('albert')
    await flushPromises()
    eventBus.publish('app.search.term.clear')
    await nextTick()
    expect((wrapper.vm as any).term).toBe('')
    expect(ocDropStub.methods.hide).toHaveBeenCalled()
  })
})

function getMountedWrapper({
  mocks = {},
  userContextReady = true,
  providers = [providerFiles, providerContacts],
  route = 'files-spaces-generic',
  store = {},
  term = '',
  query = {} as Record<string, string>,
  attachTo = undefined as HTMLElement | undefined
} = {}) {
  vi.mocked(useAvailableProviders).mockReturnValue(ref(providers))

  const currentRoute = shallowRef<RouteLocationNormalizedLoaded>({
    ...mock<RouteLocationNormalizedLoaded>(),
    name: route,
    path: `/${route}`,
    query: {
      term,
      provider: '',
      ...query
    }
  })
  const componentMocks = defaultComponentMocks({ currentRoute: currentRoute.value })
  writable(componentMocks.$router as Router).currentRoute = currentRoute
  const localMocks = {
    ...componentMocks,
    ...mocks
  }

  const wrapper = mount(SearchBar, {
    attachTo,
    global: {
      plugins: [
        ...defaultPlugins({
          piniaOptions: { authState: { userContextReady: userContextReady }, ...store }
        })
      ],
      mocks: localMocks,
      renderStubDefaultSlot: true,
      provide: { ...localMocks },
      stubs: {
        'router-link': RouterLinkStub,
        OcDrop: OcDropEmittingStub,
        OcHiddenAnnouncer: OcHiddenAnnouncerStub
      }
    }
  })
  return {
    currentRoute,
    mocks: localMocks,
    resourcesStore: useResourcesStore(),
    wrapper
  }
}
