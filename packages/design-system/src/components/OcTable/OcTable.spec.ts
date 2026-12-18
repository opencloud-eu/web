import { shallowMount, mount, defaultPlugins } from '@opencloud-eu/web-test-helpers'
import Table from './OcTable.vue'

const fields = [
  {
    name: 'id',
    title: 'Id'
  },
  {
    name: 'resource',
    title: 'Resource',
    headerType: 'slot',
    type: 'slot'
  },
  {
    name: 'doubled',
    title: 'Doubled',
    type: 'callback',
    callback: function (value: number) {
      return `Double of ${value} is ${value * 2}`
    }
  }
]

const data = [
  {
    id: '4b136c0a-5057-11eb-ac70-eba264112003',
    resource: 'hello-world.txt',
    icon: 'text',
    doubled: 2
  },
  {
    id: '8468c9f0-5057-11eb-924b-934c6fd827a2',
    resource: 'I am a folder',
    icon: 'folder',
    doubled: 6
  },
  {
    id: '9c4cf97e-5057-11eb-8044-b3d5df9caa21',
    resource: 'this is fine.png',
    icon: 'image',
    doubled: 12
  }
]

describe('OcTable', () => {
  it('displays all field types', () => {
    const wrapper = mount(Table, {
      global: { plugins: defaultPlugins() },
      props: {
        fields,
        data
      },
      slots: {
        resourceHeader: '<span class="slot-header">Hello world!</span>',
        resource: `
        <div class="slot">
          <span>
            Hello world!
          </span>
        </div>
        `
      }
    })

    expect(wrapper.html().indexOf('4b136c0a-5057-11eb-ac70-eba264112003')).toBeGreaterThan(-1)
    expect(wrapper.html().indexOf('Double of 2 is 4')).toBeGreaterThan(-1)
    expect(wrapper.findAll('.slot').length).toBe(data.length)
    expect(wrapper.findAll('.slot-header').length).toBe(1)
  })

  describe('caption', () => {
    it('renders no caption without a caption and without sortable fields', () => {
      const wrapper = mount(Table, {
        global: { plugins: defaultPlugins() },
        props: { fields, data }
      })

      expect(wrapper.find('caption').exists()).toBe(false)
    })

    it('renders the given caption for screen readers', () => {
      const wrapper = mount(Table, {
        global: { plugins: defaultPlugins() },
        props: { fields, data, caption: 'Files' }
      })

      expect(wrapper.find('caption').classes()).toContain('sr-only')
      expect(wrapper.find('caption').text()).toBe('Files')
    })

    it('explains the sortable column headers', () => {
      const wrapper = mount(Table, {
        global: { plugins: defaultPlugins() },
        props: { fields: [{ ...fields[0], sortable: true }], data, caption: 'Files' }
      })

      const hint = wrapper.find('caption span')
      expect(hint.attributes('hidden')).toBeDefined()
      expect(hint.text()).toBe('Column headers with buttons are sortable.')
      expect(wrapper.find('table').attributes('aria-describedby')).toBe(hint.attributes('id'))
    })

    it('keeps the sort hint out of the caption text', () => {
      const wrapper = mount(Table, {
        global: { plugins: defaultPlugins() },
        props: { fields: [{ ...fields[0], sortable: true }], data, caption: 'Files' }
      })

      const caption = wrapper.find('caption').element.cloneNode(true) as HTMLElement
      caption.querySelectorAll('[hidden]').forEach((el) => el.remove())
      expect(caption.textContent.trim()).toBe('Files')
    })

    it('has no description without sortable fields', () => {
      const wrapper = mount(Table, {
        global: { plugins: defaultPlugins() },
        props: { fields, data, caption: 'Files' }
      })

      expect(wrapper.find('table').attributes('aria-describedby')).toBeUndefined()
      expect(wrapper.find('caption span').exists()).toBe(false)
    })

    it('does not explain sorting when the header is hidden', () => {
      const wrapper = mount(Table, {
        global: { plugins: defaultPlugins() },
        props: { fields: [{ ...fields[0], sortable: true }], data, hasHeader: false }
      })

      expect(wrapper.find('caption').exists()).toBe(false)
    })
  })

  it('hides header', () => {
    const wrapper = shallowMount(Table, {
      global: { plugins: defaultPlugins() },
      props: {
        fields,
        data,
        hasHeader: false
      }
    })

    expect(wrapper.findAll('oc-thead-stub').length).toBe(0)
  })

  it('enables hover effect', () => {
    const wrapper = shallowMount(Table, {
      global: { plugins: defaultPlugins() },
      props: {
        fields,
        data,
        hover: true
      }
    })

    expect(wrapper.attributes('class')).toContain('oc-table-hover')
  })

  it('extracts field title', () => {
    const wrapper = shallowMount(Table, {
      props: {
        fields: [
          {
            name: 'resource-name'
          }
        ],
        data: [
          {
            id: 'documents',
            name: 'Documents'
          }
        ]
      },
      global: { renderStubDefaultSlot: true, plugins: defaultPlugins() }
    })

    expect(wrapper.find('.oc-table-header-cell-resource-name .header-text').text()).toBe(
      'resource-name'
    )
  })

  it('extracts cell props', () => {
    const wrapper = shallowMount(Table, {
      props: {
        fields: [
          {
            name: 'name',
            title: 'Name'
          },
          {
            name: 'description',
            title: 'Description',
            alignH: 'right',
            alignV: 'top',
            width: 'expand'
          }
        ],
        data: [
          {
            id: 'size',
            name: 'Size',
            description: 'Size of the resource'
          }
        ]
      },
      global: { renderStubDefaultSlot: true, plugins: defaultPlugins() }
    })

    expect(wrapper.html().indexOf('alignh="right"')).toBeGreaterThan(-1)
    expect(wrapper.html().indexOf('alignv="top"')).toBeGreaterThan(-1)
    expect(wrapper.html().indexOf('width="expand"')).toBeGreaterThan(-1)
  })

  it('adds sticky header', () => {
    const wrapper = shallowMount(Table, {
      global: { plugins: defaultPlugins() },
      props: {
        fields,
        data,
        sticky: true
      }
    })

    expect(wrapper.attributes('class')).toContain('oc-table-sticky')
  })

  it('highlights a row', () => {
    const wrapper = shallowMount(Table, {
      props: {
        fields,
        data,
        highlighted: ['4b136c0a-5057-11eb-ac70-eba264112003']
      },
      global: {
        renderStubDefaultSlot: true,
        stubs: { OcTableRow: false },
        plugins: defaultPlugins()
      }
    })

    expect(wrapper.findAll('.oc-table-highlighted').length).toEqual(1)
  })

  it('highlights multiple rows', () => {
    const wrapper = shallowMount(Table, {
      props: {
        fields,
        data,
        highlighted: [
          '4b136c0a-5057-11eb-ac70-eba264112003',
          '8468c9f0-5057-11eb-924b-934c6fd827a2'
        ]
      },
      global: {
        renderStubDefaultSlot: true,
        stubs: { OcTableRow: false },
        plugins: defaultPlugins()
      }
    })

    expect(wrapper.findAll('.oc-table-highlighted').length).toEqual(2)
  })

  it('accepts itemDomSelector closure', () => {
    const wrapper = shallowMount(Table, {
      props: {
        fields,
        data,
        highlighted: [],
        itemDomSelector: (item: { id: string }) => ['custom', item.id].join('-')
      },
      global: {
        renderStubDefaultSlot: true,
        stubs: { OcTableRow: false },
        plugins: defaultPlugins()
      }
    })
    data.forEach((item) => {
      expect(wrapper.find(['.oc-tbody-tr-custom', item.id].join('-')).exists()).toBeTruthy()
    })
  })

  it('emits contextmenu-clicked event upon right click on table row', async () => {
    const wrapper = shallowMount(Table, {
      props: {
        fields,
        data,
        highlighted: []
      },
      global: {
        renderStubDefaultSlot: true,
        stubs: { OcTableRow: false, OcTr: false },
        plugins: defaultPlugins()
      }
    })
    await wrapper.find('.oc-tbody-tr').trigger('contextmenu')
    expect(wrapper.emitted().contextmenuClicked.length).toBe(1)
  })
})
