import { defaultPlugins, mount, shallowMount } from '@opencloud-eu/web-test-helpers'
import OcSearchBar from './OcSearchBar.vue'

describe('OcSearchBar', () => {
  const selectors = {
    searchButton: '.oc-search-button',
    searchInput: '.oc-search-input',
    searchButtonWrapper: '.oc-search-button-wrapper'
  }
  it('should have an id', () => {
    const wrapper = getWrapper()
    expect(wrapper.find('input').attributes('id')).toBeDefined()
  })
  describe('search grid role', () => {
    it('should be undefined if filter is enabled', () => {
      const wrapper = getWrapper({ isFilter: true })
      expect(wrapper.attributes('role')).toBe(undefined)
    })
    it('should be search if filter is disabled', () => {
      const wrapper = getWrapper()
      expect(wrapper.attributes('role')).toBe('search')
    })
  })
  describe('combobox', () => {
    it('should be a plain search input without a popup id', () => {
      const input = getWrapper().find('input')
      expect(input.attributes('role')).toBeUndefined()
      expect(input.attributes('aria-controls')).toBeUndefined()
      expect(input.attributes('aria-activedescendant')).toBeUndefined()
    })
    it('should control the popup if a popup id is given', () => {
      const input = getWrapper({ popupId: 'results' }).find('input')
      expect(input.attributes('role')).toBe('combobox')
      expect(input.attributes('aria-autocomplete')).toBe('list')
      expect(input.attributes('aria-controls')).toBe('results')
    })
    it('should ignore the active descendant without a popup id', () => {
      const input = getWrapper({ activeDescendantId: 'option-1' }).find('input')
      expect(input.attributes('aria-activedescendant')).toBeUndefined()
    })
    it('should reference the active option', () => {
      const input = getWrapper({ popupId: 'results', activeDescendantId: 'option-1' }).find('input')
      expect(input.attributes('aria-activedescendant')).toBe('option-1')
    })
  })
  describe('small prop', () => {
    describe('when small is true', () => {
      const wrapper = getWrapper({ small: true })
      it('should set small search button', () => {
        expect(wrapper.find(selectors.searchButton).attributes('size')).toBe('small')
      })
      it('should set small search grid', () => {
        expect(wrapper.attributes('class')).toContain('oc-search-small')
      })
      it('should set spinner size as xsmall', () => {
        const spinnerStub = wrapper.find('oc-spinner-stub')
        expect(spinnerStub.attributes('size')).toBe('xsmall')
      })
    })
    it('should set medium search grid and search button if not enabled', () => {
      const wrapper = getWrapper({ small: false })
      expect(wrapper.attributes('class')).not.toContain('oc-search-small')
      expect(wrapper.find(selectors.searchButton).attributes('size')).toBe('medium')
    })
  })
  describe('icon prop', () => {
    describe('when icon prop is not false', () => {
      const wrapper = getWrapper({ icon: 'mdi-icon' })
      it('should render icon', () => {
        const iconStub = wrapper.find('oc-icon-stub[icon="mdi-icon"]')
        expect(iconStub.exists()).toBeTruthy()
        expect(iconStub.attributes('icon')).toBe('mdi-icon')
      })
    })
    it('should not render icon if false', () => {
      const wrapper = getWrapper({ icon: false })
      expect(wrapper.find('oc-icon-stub').exists()).toBeFalsy()
    })
  })
  describe('loading prop', () => {
    describe('when loading', () => {
      const wrapper = getWrapper({ icon: 'mdi-icon', loading: true })
      it('should show spinner', () => {
        const spinnerStub = wrapper.find('oc-spinner-stub')
        expect(spinnerStub.exists()).toBeTruthy()
        expect(spinnerStub.attributes('style')).not.toBe('display: none;')
      })
      it('should not show icon if loading', () => {
        const iconStub = wrapper.find('oc-icon-stub')
        expect(iconStub.exists()).toBeTruthy()
        expect(iconStub.attributes('style')).toBe('display: none;')
      })
      it('should set search input as disabled', () => {
        const searchInput = wrapper.find(selectors.searchInput)
        expect(searchInput.attributes('disabled')).toBe('')
      })
      it('should set search button as disabled', () => {
        const wrapper = getWrapper({ icon: 'mdi-icon', loading: true, value: 'kiran' })
        const searchInput = wrapper.find(selectors.searchButton)
        expect(searchInput.attributes('disabled')).toBe('true')
      })
    })
    describe('when not loading', () => {
      const wrapper = getWrapper({ icon: 'mdi-icon', loading: false })
      it('should not show spinner', () => {
        const spinnerStub = wrapper.find('oc-spinner-stub')
        expect(spinnerStub.exists()).toBeTruthy()
        expect(spinnerStub.attributes('style')).toBe('display: none;')
      })
      it('should enable search input', () => {
        const searchInput = wrapper.find(selectors.searchInput)
        expect(searchInput.attributes('disabled')).toBe(undefined)
      })
      it('should enable search button', async () => {
        await wrapper.find(selectors.searchInput).setValue('a') // search query should also be not null
        expect(wrapper.find(selectors.searchButton).attributes('disabled')).toBe('false')
      })
    })
  })
  describe('button label prop', () => {
    it('should set the provided button label on search button', () => {
      const wrapper = getWrapper({ buttonLabel: 'Search Elastic' })
      expect(wrapper.find(selectors.searchButton).text()).toBe('Search Elastic')
    })
  })
  describe('button hidden prop', () => {
    it('should not render the search button if enabled', () => {
      const wrapper = getWrapper({ buttonHidden: true })
      expect(wrapper.find(selectors.searchButtonWrapper).exists()).toBeFalsy()
      expect(wrapper.find(selectors.searchButton).exists()).toBeFalsy()
    })
    it('should still search on enter if enabled', async () => {
      const wrapper = getWrapper({ buttonHidden: true })
      const input = wrapper.find(selectors.searchInput)
      await input.setValue('query')
      await input.trigger('keydown.enter')
      expect(wrapper.emitted('search')).toEqual([['query']])
    })
    it('should add button class to input if disabled', () => {
      const wrapper = getWrapper({ buttonHidden: false })
      const searchInput = wrapper.find(selectors.searchInput)
      expect(searchInput.attributes('class')).toContain('oc-search-input-button')
    })
  })
  describe('aria-label for the loading spinner', () => {
    it('should add provided loading accessible label', () => {
      const wrapper = getWrapper({ loadingAccessibleLabel: 'Spinner is spinning' })
      const spinnerEl = wrapper.find('oc-spinner-stub')
      expect(spinnerEl.attributes('arialabel')).toBe('Spinner is spinning')
    })
    it('should add loading accessible label if not provided', () => {
      const wrapper = getWrapper()
      const spinnerEl = wrapper.find('oc-spinner-stub')
      expect(spinnerEl.attributes('arialabel')).toBe('Loading results')
    })
  })
  describe('search input', () => {
    it('should set provided label as input aria label', () => {
      const wrapper = getWrapper()
      const searchInput = wrapper.find(selectors.searchInput)
      expect(searchInput.attributes('aria-label')).toBe('Test search label')
    })
    it('should set provided placeholder as input placeholder', () => {
      const wrapper = getWrapper({ placeholder: 'Start typing..' })
      const searchInput = wrapper.find(selectors.searchInput)
      expect(searchInput.attributes('placeholder')).toBe('Start typing..')
    })
    it('should emit input event on typing', async () => {
      const wrapper = getWrapper()
      const searchInput = wrapper.find(selectors.searchInput)
      expect(wrapper.emitted('input')).toBeFalsy()
      await searchInput.setValue('abc')
      expect(wrapper.emitted('input')).toBeTruthy()
    })
  })
  describe('type ahead prop', () => {
    it('the search event is triggered on each entered character if enabled', async () => {
      const wrapper = getWrapper({ typeAhead: true })
      const searchInput = wrapper.find(selectors.searchInput)
      expect(wrapper.emitted('input')).toBeFalsy()
      expect(wrapper.emitted('search')).toBeFalsy()
      await searchInput.setValue('a')
      expect(wrapper.emitted('input')).toBeTruthy()
      expect(wrapper.emitted('search')).toBeTruthy()
    })
    it('the search event is not triggered on each entered character if disabled', async () => {
      const wrapper = getWrapper({ typeAhead: false })
      const searchInput = wrapper.find(selectors.searchInput)
      expect(wrapper.emitted('input')).toBeFalsy()
      expect(wrapper.emitted('search')).toBeFalsy()
      await searchInput.setValue('a')
      expect(wrapper.emitted('input')).toBeTruthy()
      expect(wrapper.emitted('search')).toBeFalsy()
    })
  })
  describe('when search button is clicked', () => {
    it('should emit search event if search query is not null', async () => {
      const wrapper = getMountedWrapper()
      const searchInput = wrapper.find(selectors.searchInput)
      await searchInput.setValue('a')
      expect(wrapper.emitted('search')).toBeFalsy()
      const searchButton = wrapper.find(selectors.searchButton)
      await searchButton.trigger('click')
      expect(wrapper.emitted('search')).toBeTruthy()
    })
    it('should not emit search event if search query is null', async () => {
      const wrapper = getMountedWrapper()
      expect(wrapper.emitted('search')).toBeFalsy()
      const searchButton = wrapper.find(selectors.searchButton)
      await searchButton.trigger('click')
      expect(wrapper.emitted('search')).toBeFalsy()
    })
  })
  describe('escape key', () => {
    it('clears the term, searches again and stops the event', async () => {
      const wrapper = getMountedWrapper()
      const searchInput = wrapper.find(selectors.searchInput)
      await searchInput.setValue('a')
      const onParentKeydown = vi.fn()
      wrapper.element.addEventListener('keydown', onParentKeydown)

      await searchInput.trigger('keydown', { key: 'Escape' })

      expect((searchInput.element as HTMLInputElement).value).toBe('')
      expect(wrapper.emitted('search').at(-1)).toEqual([''])
      expect(onParentKeydown).not.toHaveBeenCalled()
    })
    it('searches with an empty term if the parent binds the term', async () => {
      const wrapper = getMountedWrapper({
        modelValue: 'a',
        'onUpdate:modelValue': (value: string) => wrapper.setProps({ modelValue: value })
      })

      await wrapper.find(selectors.searchInput).trigger('keydown', { key: 'Escape' })

      expect(wrapper.emitted('search')).toEqual([['']])
    })
    it('leaves the event to others if there is nothing to clear', async () => {
      const wrapper = getMountedWrapper()
      const onParentKeydown = vi.fn()
      wrapper.element.addEventListener('keydown', onParentKeydown)

      await wrapper.find(selectors.searchInput).trigger('keydown', { key: 'Escape' })

      expect(wrapper.emitted('search')).toBeFalsy()
      expect(onParentKeydown).toHaveBeenCalled()
    })
    it('calls the cancel handler if the cancel button is shown', async () => {
      const cancelHandler = vi.fn()
      const wrapper = getMountedWrapper({ showCancelButton: true, typeAhead: true, cancelHandler })
      const onParentKeydown = vi.fn()
      wrapper.element.addEventListener('keydown', onParentKeydown)

      await wrapper.find(selectors.searchInput).trigger('keydown', { key: 'Escape' })

      expect(cancelHandler).toHaveBeenCalled()
      expect(onParentKeydown).not.toHaveBeenCalled()
    })
    it('does not call the cancel handler if the cancel button is hidden', async () => {
      const cancelHandler = vi.fn()
      const wrapper = getMountedWrapper({ cancelHandler })
      const searchInput = wrapper.find(selectors.searchInput)
      await searchInput.setValue('a')

      await searchInput.trigger('keydown', { key: 'Escape' })

      expect(cancelHandler).not.toHaveBeenCalled()
    })
  })
})

function getWrapper(props = {}) {
  return shallowMount(OcSearchBar, {
    props: {
      ...props,
      label: 'Test search label'
    },
    global: {
      renderStubDefaultSlot: true,
      plugins: [...defaultPlugins()]
    }
  })
}
function getMountedWrapper(props = {}) {
  return mount(OcSearchBar, {
    props: { label: 'abc', ...props },
    global: {
      plugins: [...defaultPlugins()]
    }
  })
}
