import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { OcIcon } from '@opencloud-eu/design-system/components'
import { SortDir } from '@opencloud-eu/design-system/helpers'
import { DOMWrapper, VueWrapper } from '@vue/test-utils'
import { createGettext } from 'vue3-gettext'
import SortFilterChip from '../../../src/components/SortFilterChip.vue'
import { SortField } from '../../../src/composables/sort'
import { filesSortFields } from '../../../src/helpers/ui/sortFields'

const selectors = {
  chip: '.oc-filter-chip-button',
  chipLabel: '.oc-filter-chip-label',
  field: '.sort-filter-chip-field',
  direction: '.sort-filter-chip-direction'
}

describe('SortFilterChip', () => {
  describe('filter chip', () => {
    it.each([
      { sortDir: SortDir.Asc, icon: 'arrow-up', description: 'Old to new' },
      { sortDir: SortDir.Desc, icon: 'arrow-down', description: 'New to old' }
    ])('shows the active field and its direction ($sortDir)', ({ sortDir, icon, description }) => {
      const { wrapper } = getWrapper({ sortBy: 'mdate', sortDir })
      const chip = wrapper.find(selectors.chip)
      expect(wrapper.find(selectors.chipLabel).text()).toBe('Modified')
      expect(chip.attributes('aria-label')).toBe(`Sort by: Modified, ${description}`)
      expect(getIconNames(chip)).toContain(icon)
      expect(getIconNames(chip)).not.toContain('arrow-down-s')
    })
    it('shows the first field in its default direction if the list is sorted by a field that is not offered', () => {
      const { wrapper } = getWrapper({ sortBy: 'sdate', sortDir: SortDir.Desc })
      expect(wrapper.find(selectors.chip).attributes('aria-label')).toBe('Sort by: Name, A to Z')
    })
  })

  describe('fields', () => {
    it('offers one entry per field', () => {
      const { wrapper } = getWrapper({ sortBy: 'name', sortDir: SortDir.Asc })
      expect(getTexts(wrapper.findAll(selectors.field))).toEqual(['Name', 'Size', 'Modified'])
    })
    it('marks only the active field and names its direction', () => {
      const { wrapper } = getWrapper({ sortBy: 'size', sortDir: SortDir.Asc })
      const [name, size, modified] = wrapper.findAll(selectors.field)
      expect(getIconNames(size)).toEqual(['check'])
      expect(size.attributes('aria-current')).toBe('true')
      expect(size.attributes('aria-label')).toBe('Size, Small to large')
      for (const field of [name, modified]) {
        expect(getIconNames(field)).toEqual([])
        expect(field.attributes('aria-current')).toBeUndefined()
        expect(field.attributes('aria-label')).toBeUndefined()
      }
    })
    it.each([
      { title: 'another field', sortBy: 'name', sortDir: SortDir.Asc, expected: SortDir.Desc },
      { title: 'another field', sortBy: 'name', sortDir: SortDir.Desc, expected: SortDir.Desc },
      { title: 'the active field', sortBy: 'size', sortDir: SortDir.Asc, expected: SortDir.Desc },
      { title: 'the active field', sortBy: 'size', sortDir: SortDir.Desc, expected: SortDir.Asc }
    ])(
      'sorts by size $expected when picking $title while sorted by $sortBy $sortDir',
      async ({ sortBy, sortDir, expected }) => {
        const { wrapper } = getWrapper({ sortBy, sortDir })
        await wrapper.findAll(selectors.field)[1].trigger('click')
        expect(wrapper.emitted('sort')).toEqual([[{ sortBy: 'size', sortDir: expected }]])
      }
    )
  })

  describe('directions', () => {
    it.each([
      { sortBy: 'name', labels: ['A to Z', 'Z to A'] },
      { sortBy: 'size', labels: ['Large to small', 'Small to large'] },
      { sortBy: 'mdate', labels: ['New to old', 'Old to new'] }
    ])(
      'offers the directions of the active field $sortBy, the default one first',
      ({ sortBy, labels }) => {
        const { wrapper } = getWrapper({ sortBy, sortDir: SortDir.Asc })
        expect(getTexts(wrapper.findAll(selectors.direction))).toEqual(labels)
      }
    )
    it('falls back to generic labels for fields without direction labels', () => {
      const { wrapper } = getWrapper({
        sortFields: [{ name: 'custom', label: 'Custom', sortable: true, sortDir: SortDir.Asc }],
        sortBy: 'custom',
        sortDir: SortDir.Asc
      })
      expect(getTexts(wrapper.findAll(selectors.direction))).toEqual(['Ascending', 'Descending'])
    })
    it.each([
      { sortDir: SortDir.Desc, active: 0 },
      { sortDir: SortDir.Asc, active: 1 }
    ])('marks only the active direction ($sortDir)', ({ sortDir, active }) => {
      const { wrapper } = getWrapper({ sortBy: 'mdate', sortDir })
      wrapper.findAll(selectors.direction).forEach((direction, index) => {
        const isActive = index === active
        expect(getIconNames(direction)).toEqual(isActive ? ['check'] : [])
        expect(direction.attributes('aria-current')).toBe(isActive ? 'true' : undefined)
      })
    })
    it.each([
      { index: 0, expected: SortDir.Desc },
      { index: 1, expected: SortDir.Asc }
    ])('keeps the field when picking the direction $expected', async ({ index, expected }) => {
      const { wrapper } = getWrapper({ sortBy: 'mdate', sortDir: SortDir.Desc })
      await wrapper.findAll(selectors.direction)[index].trigger('click')
      expect(wrapper.emitted('sort')).toEqual([[{ sortBy: 'mdate', sortDir: expected }]])
    })
  })

  it('names each list after its heading', () => {
    const { wrapper } = getWrapper()
    const headings = wrapper
      .findAll('ul')
      .map((list) => wrapper.find(`[id="${list.attributes('aria-labelledby')}"]`).text())
    expect(headings).toEqual(['Sort by', 'Sort direction'])
  })

  it('translates the labels of the fields and directions', () => {
    const { wrapper } = getWrapper({
      sortBy: 'name',
      sortDir: SortDir.Asc,
      translations: { de: { Name: 'Bezeichnung', 'A to Z': 'A bis Z', 'Z to A': 'Z bis A' } }
    })
    expect(wrapper.find(selectors.chipLabel).text()).toBe('Bezeichnung')
    expect(wrapper.find(selectors.field).text()).toBe('Bezeichnung')
    expect(getTexts(wrapper.findAll(selectors.direction))).toEqual(['A bis Z', 'Z bis A'])
  })
})

function getTexts(elements: DOMWrapper<Element>[]) {
  return elements.map((element) => element.text())
}

function getIconNames(element: DOMWrapper<Element>) {
  return element
    .findAllComponents(OcIcon)
    .map((icon: VueWrapper<InstanceType<typeof OcIcon>>) => icon.props('name'))
}

function getWrapper({
  sortFields = filesSortFields.tiles,
  sortBy,
  sortDir,
  translations
}: {
  sortFields?: SortField[]
  sortBy?: string
  sortDir?: SortDir
  translations?: Record<string, Record<string, string>>
} = {}) {
  return {
    wrapper: mount(SortFilterChip, {
      props: { sortFields, sortBy, sortDir },
      global: {
        plugins: [
          ...defaultPlugins({ gettext: !translations }),
          ...(translations
            ? [createGettext({ translations, defaultLanguage: 'de', silent: true })]
            : [])
        ],
        stubs: { OcDrop: true },
        renderStubDefaultSlot: true
      }
    })
  }
}
