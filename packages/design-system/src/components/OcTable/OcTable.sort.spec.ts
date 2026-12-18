import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import Table from './OcTable.vue'
import { SortDir } from '../../helpers'

const ASC = 'ascending'
const DESC = 'descending'

const tableFieldId = {
  name: 'id',
  title: 'Id',
  sortable: true,
  sortDir: SortDir.Desc
}
const tableFieldResource = {
  name: 'resource',
  title: 'Resource',
  sortable: true,
  sortDir: SortDir.Asc
}
const tableFields: {
  name: string
  title: string
  sortable?: boolean
  sortDir?: string
}[] = [
  {
    name: 'selected',
    title: 'Select'
  },
  tableFieldId,
  tableFieldResource
]
const data = [
  {
    selected: false,
    id: '111000234',
    resource: 'id-1'
  },
  {
    selected: true,
    id: 1245,
    resource: 'id-3'
  },
  {
    selected: false,
    id: '5324435',
    resource: 'id-2'
  }
] as Array<{ id: string; resource: string; selected: boolean }>

describe('OcTable.sort', () => {
  describe('aria-sort', () => {
    const wrapper = mount(Table, {
      props: {
        fields: [...tableFields],
        data
      },
      global: {
        plugins: [...defaultPlugins()],
        stubs: {
          'oc-icon': true
        }
      }
    })
    const headers = wrapper.findAll('thead th')
    it('lacks an [aria-sort] attribute on sortable column headers without active sorting', () => {
      const sortableFields = tableFields.filter((f) => f.sortable).map((f) => f.name)
      tableFields.forEach((field, index) => {
        if (!sortableFields.includes(field.name)) {
          return
        }
        expect(headers.at(index).attributes()['aria-sort']).toBeUndefined()
      })
    })
    it('does not override the accessible name of sort buttons', () => {
      wrapper.findAll('.oc-button-sort').forEach((button) => {
        expect(button.attributes('aria-label')).toBeUndefined()
      })
    })
    it('lacks an [aria-sort] attribute on non-sortable column headers', () => {
      const sortableFields = tableFields.filter((f) => f.sortable).map((f) => f.name)
      tableFields.forEach((field, index) => {
        if (sortableFields.includes(field.name)) {
          return
        }
        expect(headers.at(index).attributes()['aria-sort']).toBeFalsy()
      })
    })
    it.each([
      [
        ASC,
        {
          sortBy: tableFieldId.name,
          sortDir: SortDir.Asc,
          ariaSort: ASC
        }
      ],
      [
        DESC,
        {
          sortBy: tableFieldId.name,
          sortDir: SortDir.Desc,
          ariaSort: DESC
        }
      ],
      [
        'no',
        {
          sortBy: tableFieldResource.name,
          sortDir: SortDir.Asc,
          ariaSort: undefined
        }
      ]
    ])(
      'has %s [aria-sort] attribute according to the active sort direction of the ID column',
      async (name, { sortBy, sortDir, ariaSort }) => {
        await wrapper.setProps({
          sortBy,
          sortDir: sortDir
        })
        expect(headers.at(1).attributes()['aria-sort']).toBe(ariaSort)
      }
    )
  })

  describe('emits sort events', () => {
    it('toggles the sort direction when repeatedly clicking on the same column', async () => {
      const wrapper = mount(Table, {
        props: {
          fields: tableFields,
          sortBy: tableFieldId.name,
          sortDir: tableFieldId.sortDir as SortDir,
          data
        },
        global: {
          plugins: [...defaultPlugins()],
          stubs: {
            'oc-icon': true
          }
        }
      })

      const sortBtn = wrapper.findAll('.oc-button-sort').at(0)
      await sortBtn.trigger('click')
      expect(wrapper.emitted('sort')[0]).toMatchObject([
        {
          sortBy: tableFieldId.name,
          sortDir: tableFieldId.sortDir === 'asc' ? 'desc' : 'asc'
        }
      ])
    })
    it.each([
      [
        'clicking on a new column',
        {
          sortByOld: tableFieldId.name,
          sortDirOld: tableFieldId.sortDir,
          sortByNew: tableFieldResource.name,
          sortDirNew: tableFieldResource.sortDir
        }
      ],
      [
        'no direction was set before',
        {
          sortByOld: tableFieldId.name,
          sortDirOld: undefined,
          sortByNew: tableFieldResource.name,
          sortDirNew: tableFieldResource.sortDir
        }
      ]
    ])(
      'sets the default sort direction from the field when %s',
      async (name, { sortByOld, sortDirOld, sortByNew, sortDirNew }) => {
        const wrapper = mount(Table, {
          props: {
            fields: tableFields,
            data,
            sortBy: sortByOld,
            sortDir: sortDirOld as SortDir
          },
          global: {
            plugins: [...defaultPlugins()],
            stubs: {
              'oc-icon': true
            }
          }
        })

        const sortBtn = wrapper.findAll('.oc-button-sort').at(1)
        await sortBtn.trigger('click')
        expect(wrapper.emitted('sort')[0]).toMatchObject([
          {
            sortBy: sortByNew,
            sortDir: sortDirNew
          }
        ])
      }
    )
  })
})
