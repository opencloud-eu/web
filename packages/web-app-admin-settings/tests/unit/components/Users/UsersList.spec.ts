import { nextTick } from 'vue'
import UsersList from '../../../../src/components/Users/UsersList.vue'
import {
  defaultComponentMocks,
  defaultPlugins,
  mount,
  shallowMount
} from '@opencloud-eu/web-test-helpers'
import { queryItemAsString, useSideBar } from '@opencloud-eu/web-pkg'
import { useUserSettingsStore } from '../../../../src/composables/stores/userSettings'
import { User } from '@opencloud-eu/web-client/graph/generated'
import { FieldType, SortDir } from '@opencloud-eu/design-system/helpers'
import { OcCheckbox, OcTable } from '@opencloud-eu/design-system/components'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import { enableAutoUnmount } from '@vue/test-utils'

const getUserMocks = () => [{ id: '1', displayName: 'jan' }] as User[]
vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  queryItemAsString: vi.fn()
}))

// unmount after each test, otherwise stale lists react to the global click events and key presses
enableAutoUnmount(afterEach)
afterEach(() => {
  window.localStorage.clear()
})

describe('UsersList', () => {
  describe('select all checkbox', () => {
    it('is checked if all users are selected', () => {
      const { wrapper } = getWrapper({
        mountType: mount,
        users: getUserMocks(),
        selectedUsers: getUserMocks()
      })
      expect(getSelectAllCheckbox(wrapper).props('modelValue')).toBeTruthy()
    })
    it('is not checked if not every user is selected', () => {
      const { wrapper } = getWrapper({
        mountType: mount,
        users: getUserMocks(),
        selectedUsers: []
      })
      expect(getSelectAllCheckbox(wrapper).props('modelValue')).toBeFalsy()
    })
    it('is not checked if only users of another page are selected', () => {
      const { wrapper } = getWrapper({
        mountType: mount,
        users: getUserMocks(),
        selectedUsers: [{ id: 'other-page', displayName: 'other' } as User]
      })
      expect(getSelectAllCheckbox(wrapper).props('modelValue')).toBeFalsy()
    })
  })

  describe('sorting', () => {
    it('makes exactly the columns of the sort fields sortable, with their direction', () => {
      const { wrapper } = getWrapper({ users: [{ displayName: 'admin' }] as User[] })
      const sortableColumns = wrapper
        .findComponent(OcTable)
        .props('fields')
        .filter(({ sortable }: FieldType) => sortable)
        .map(({ name, sortDir }: FieldType) => `${name} ${sortDir}`)
      expect(sortableColumns).toEqual([
        'onPremisesSamAccountName asc',
        'displayName asc',
        'mail asc',
        'role asc',
        'accountEnabled asc'
      ])
    })
    it('sorts by user name ascending by default', () => {
      const { wrapper } = getWrapper({
        users: [
          { onPremisesSamAccountName: 'user' },
          { onPremisesSamAccountName: 'admin' }
        ] as User[]
      })
      expect(getTableData(wrapper).map((u) => u.onPremisesSamAccountName)).toEqual([
        'admin',
        'user'
      ])
    })
    it.each([
      { sortDir: SortDir.Asc, expected: ['admin', 'user'] },
      { sortDir: SortDir.Desc, expected: ['user', 'admin'] }
    ])('sorts by display name from the stored sorting ($sortDir)', ({ sortDir, expected }) => {
      const { wrapper } = getWrapper({
        users: [{ displayName: 'user' }, { displayName: 'admin' }] as User[],
        sort: { sortBy: 'displayName', sortDir: sortDir }
      })
      expect(getTableData(wrapper).map((u) => u.displayName)).toEqual(expected)
    })
    it.each([
      { sortDir: SortDir.Asc, expected: ['1', '2'] },
      { sortDir: SortDir.Desc, expected: ['2', '1'] }
    ])('sorts by role display name from the stored sorting ($sortDir)', ({ sortDir, expected }) => {
      const { wrapper } = getWrapper({
        users: [
          { id: '2', appRoleAssignments: [{ appRoleId: '2' }] },
          { id: '1', appRoleAssignments: [{ appRoleId: '1' }] }
        ] as User[],
        sort: { sortBy: 'role', sortDir: sortDir }
      })
      expect(getTableData(wrapper).map((u) => u.id)).toEqual(expected)
    })
    it('treats users without "accountEnabled" as enabled when sorting by login', () => {
      const { wrapper } = getWrapper({
        users: [{ id: '1' }, { id: '2', accountEnabled: false }] as User[],
        sort: { sortBy: 'accountEnabled', sortDir: SortDir.Asc }
      })
      expect(getTableData(wrapper).map((u) => u.id)).toEqual(['2', '1'])
    })
    it('sorts the table when it emits "sort"', async () => {
      const { wrapper } = getWrapper({
        users: [{ displayName: 'admin' }, { displayName: 'user' }] as User[]
      })
      wrapper
        .findComponent(OcTable)
        .vm.$emit('sort', { sortBy: 'displayName', sortDir: SortDir.Desc })
      await nextTick()
      expect(getTableData(wrapper).map((u) => u.displayName)).toEqual(['user', 'admin'])
    })
  })
  it('should show the user details on details button click', async () => {
    const users = getUserMocks()
    const { wrapper } = getWrapper({ mountType: mount, users })

    const { openSideBar } = useSideBar()
    await wrapper.find('.users-table-btn-details').trigger('click')
    expect(openSideBar).toHaveBeenCalled()
  })
  it('should show the user edit panel on edit button click', async () => {
    const users = getUserMocks()
    const { wrapper } = getWrapper({ mountType: mount, users })

    const { openSideBarPanel } = useSideBar()
    await wrapper.find('.users-table-btn-edit').trigger('click')
    expect(openSideBarPanel).toHaveBeenCalledWith('EditPanel')
  })
  describe('search term', () => {
    it('is highlighted in the user name, the display name and the email', () => {
      const users = [
        {
          id: '1',
          onPremisesSamAccountName: 'alex',
          displayName: 'Alex Dragan',
          mail: 'alex@x.org'
        }
      ] as User[]
      const { wrapper } = getWrapper({ mountType: mount, users, searchTerm: 'ALEX' })
      const matches = (cell: string) =>
        wrapper
          .findAll(`.oc-table-data-cell-${cell} .oc-filter-highlight-match`)
          .map((m) => m.text())
      expect(matches('onPremisesSamAccountName')).toEqual(['alex'])
      expect(matches('displayName')).toEqual(['Alex'])
      expect(matches('mail')).toEqual(['alex'])
    })
  })
  describe('long values', () => {
    it.each(['onPremisesSamAccountName', 'displayName', 'mail'] as const)(
      'are shown in full in the title of the "%s" column',
      (name) => {
        const value = 'a'.repeat(160)
        const user = {
          id: '1',
          onPremisesSamAccountName: 'jan',
          displayName: 'Jan',
          mail: 'jan@x.org'
        }
        const users = [{ ...user, [name]: value }] as User[]
        const { wrapper } = getWrapper({ mountType: mount, users })
        expect(wrapper.find(`.oc-table-data-cell-${name} [title]`).attributes('title')).toBe(value)
      }
    )
  })
  describe('login column', () => {
    it.each([
      { accountEnabled: false, label: 'Forbidden', classes: ['!bg-red-200', '!text-red-900'] },
      { accountEnabled: true, label: 'Allowed', classes: ['!bg-green-200', '!text-green-900'] },
      { accountEnabled: undefined, label: 'Allowed', classes: ['!bg-green-200', '!text-green-900'] }
    ])(
      'shows a status badge "$label" if "accountEnabled" is $accountEnabled',
      ({ accountEnabled, label, classes }) => {
        const users = [{ id: '1', accountEnabled }] as User[]
        const { wrapper } = getWrapper({ mountType: mount, users })
        const badge = wrapper.find('.oc-table-data-cell-accountEnabled .oc-tag')
        expect(badge.text()).toBe(label)
        expect(badge.classes()).toEqual(expect.arrayContaining(classes))
      }
    )
  })
  describe('squashed table', () => {
    it.each([true, false])(
      'sets the squashed class depending on the side bar being open (%s)',
      async (isSideBarOpen) => {
        const { wrapper } = getWrapper({ users: getUserMocks() })
        useSideBar().isSideBarOpen = isSideBarOpen
        await nextTick()
        expect(wrapper.findComponent(OcTable).classes('users-table-squashed')).toBe(isSideBarOpen)
      }
    )
  })
  describe('toggle selection', () => {
    it('selects all users via the header checkbox', () => {
      const users = getUserMocks()
      const { wrapper } = getWrapper({ mountType: mount, users })
      getSelectAllCheckbox(wrapper).vm.$emit('update:modelValue', true)
      const { setSelectedUsers } = useUserSettingsStore()
      expect(setSelectedUsers).toHaveBeenCalledWith(users)
    })
    it('de-selects all users via the header checkbox if all are selected', () => {
      const users = getUserMocks()
      const { wrapper } = getWrapper({ mountType: mount, users, selectedUsers: users })
      getSelectAllCheckbox(wrapper).vm.$emit('update:modelValue', false)
      const { setSelectedUsers } = useUserSettingsStore()
      expect(setSelectedUsers).toHaveBeenCalledWith([])
    })
    it('selects a user via its checkbox', () => {
      const users = getUserMocks()
      const { wrapper } = getWrapper({ mountType: mount, users })
      getUserCheckbox(wrapper, users[0]).vm.$emit('click', checkboxClickEvent())
      const { addSelectedUser } = useUserSettingsStore()
      expect(addSelectedUser).toHaveBeenCalledWith(users[0])
    })
    it('de-selects a selected user via its checkbox', () => {
      const users = getUserMocks()
      const { wrapper } = getWrapper({ mountType: mount, users, selectedUsers: users })
      getUserCheckbox(wrapper, users[0]).vm.$emit('click', checkboxClickEvent())
      const { setSelectedUsers } = useUserSettingsStore()
      expect(setSelectedUsers).toHaveBeenCalledWith([])
    })
  })

  describe('row checkbox click', () => {
    const users = ['a', 'b', 'c'].map((name, i) => ({
      id: String(i + 1),
      displayName: name,
      onPremisesSamAccountName: name
    })) as User[]

    it('toggles the user on a plain click', async () => {
      const { wrapper } = getWrapper({ users, selectedUsers: [users[1]], realCheckboxes: true })
      await getCheckboxInput(wrapper, users[0]).trigger('click')
      await getCheckboxInput(wrapper, users[1]).trigger('click')
      expect(getSelectedIds()).toEqual(['1'])
      expect(getCheckboxInput(wrapper, users[0]).element.checked).toBe(true)
      expect(getCheckboxInput(wrapper, users[1]).element.checked).toBe(false)
    })
    it('selects a range on shift click and keeps it contiguous on shift + arrow', async () => {
      const { wrapper } = getWrapper({ users, selectedUsers: [users[0]], realCheckboxes: true })
      await getCheckboxInput(wrapper, users[2]).trigger('click', { shiftKey: true })
      expect(getSelectedIds()).toEqual(['1', '2', '3'])
      expect(getCheckboxInput(wrapper, users[2]).element.checked).toBe(true)

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true }))
      expect(getSelectedIds()).toEqual(['1', '2'])
    })
  })
})

function getSelectedIds() {
  return useUserSettingsStore()
    .selectedUsers.map(({ id }) => id)
    .sort()
}

function getCheckboxInput(wrapper: Wrapper, user: User) {
  return wrapper.find<HTMLInputElement>(`[data-item-id="${user.id}"] input[type="checkbox"]`)
}

function checkboxClickEvent() {
  const checkbox = document.createElement('input')
  checkbox.type = 'checkbox'
  const event = new MouseEvent('click')
  checkbox.dispatchEvent(event)
  return event
}

type Wrapper = ReturnType<typeof getWrapper>['wrapper']

function getTableData(wrapper: Wrapper) {
  return wrapper.findComponent(OcTable).props('data') as User[]
}

function getSelectAllCheckbox(wrapper: Wrapper) {
  return wrapper
    .findAllComponents(OcCheckbox)
    .find((checkbox) => checkbox.props('label') === 'Select all users')
}

function getUserCheckbox(wrapper: Wrapper, user: User) {
  return wrapper
    .findAllComponents(OcCheckbox)
    .find((checkbox) => checkbox.props('label') === `Select ${user.displayName}`)
}

function getWrapper({
  mountType = shallowMount,
  users = [],
  selectedUsers = [],
  sort,
  searchTerm,
  realCheckboxes = false
}: {
  mountType?: typeof mount
  users?: User[]
  selectedUsers?: User[]
  sort?: { sortBy: string; sortDir: SortDir }
  searchTerm?: string
  realCheckboxes?: boolean
} = {}) {
  if (searchTerm) {
    // the search term is the first query value read, drop the values left over by other tests
    vi.mocked(queryItemAsString).mockReset()
    vi.mocked(queryItemAsString).mockImplementationOnce(() => searchTerm)
  }
  vi.mocked(queryItemAsString).mockImplementationOnce(() => '1')
  vi.mocked(queryItemAsString).mockImplementationOnce(() => '100')
  if (sort) {
    window.localStorage.setItem('oc-options_route_sort-by', sort.sortBy)
    window.localStorage.setItem('oc-options_route_sort-dir', sort.sortDir)
  }
  const mocks = defaultComponentMocks({
    currentRoute: { name: 'route', path: '/', query: {}, meta: {} } as RouteLocationNormalizedLoaded
  })
  return {
    mocks,
    wrapper: (realCheckboxes ? mount : mountType)(UsersList, {
      ...(realCheckboxes && { attachTo: document.body }),
      props: {
        roles: [
          {
            displayName: 'Admin',
            id: '1'
          },
          {
            displayName: 'Guest',
            id: '2'
          },
          {
            displayName: 'Space Admin',
            id: '3'
          },
          {
            displayName: 'User',
            id: '4'
          }
        ]
      },
      global: {
        plugins: [
          ...defaultPlugins({
            piniaOptions: {
              stubActions: !realCheckboxes,
              userSettingsStore: { users, selectedUsers }
            }
          })
        ],
        mocks,
        provide: mocks,
        stubs: {
          OcCheckbox: !realCheckboxes
        }
      }
    })
  }
}
