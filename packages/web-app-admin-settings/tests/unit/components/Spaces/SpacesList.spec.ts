import { RouteLocationNormalizedLoaded } from 'vue-router'
import SpacesList from '../../../../src/components/Spaces/SpacesList.vue'
import {
  defaultComponentMocks,
  defaultPlugins,
  mount,
  shallowMount
} from '@opencloud-eu/web-test-helpers'
import {
  eventBus,
  getSpaceVaultClaim,
  ProcessorType,
  queryItemAsString,
  ResourceIndicator,
  useLoadPreview,
  useResourceIndicators,
  useSideBar,
  useSpacesStore,
  VAULT_LOCKED_INDICATOR_TYPE,
  VAULT_UNLOCKED_INDICATOR_TYPE,
  VaultClaim
} from '@opencloud-eu/web-pkg'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { useSpaceSettingsStore } from '../../../../src/composables'
import { mock } from 'vitest-mock-extended'
import { GraphSharePermission, SpaceResource } from '@opencloud-eu/web-client'
import { Permission } from '@opencloud-eu/web-client/graph/generated'
import { FieldType, SortDir } from '@opencloud-eu/design-system/helpers'
import { OcCheckbox, OcStatusIndicators, OcTable } from '@opencloud-eu/design-system/components'

const spaceMocks = [
  mock<SpaceResource>({
    id: '1',
    name: '1 Some space',
    disabled: false,
    extension: '',
    root: {
      permissions: [
        mock<Permission>({
          grantedToV2: { user: { displayName: 'user1' } },
          '@libre.graph.permissions.actions': [GraphSharePermission.deletePermissions]
        }),
        mock<Permission>({
          grantedToV2: { user: { displayName: 'user2' } },
          '@libre.graph.permissions.actions': [GraphSharePermission.deletePermissions]
        }),
        mock<Permission>({
          grantedToV2: { user: { displayName: 'user3' } },
          '@libre.graph.permissions.actions': [GraphSharePermission.deletePermissions]
        })
      ]
    },
    spaceQuota: {
      total: 1000000000,
      used: 0,
      remaining: 1000000000
    }
  }),
  mock<SpaceResource>({
    id: '2',
    name: '2 Another space',
    extension: '',
    disabled: true,
    root: {
      permissions: [
        mock<Permission>({
          grantedToV2: { user: { displayName: 'user1' } },
          '@libre.graph.permissions.actions': [GraphSharePermission.deletePermissions]
        }),
        mock<Permission>({
          grantedToV2: { user: { displayName: 'user2' } },
          '@libre.graph.permissions.actions': [GraphSharePermission.deletePermissions]
        }),
        mock<Permission>({
          grantedToV2: { user: { displayName: 'user3' } },
          '@libre.graph.permissions.actions': [GraphSharePermission.deletePermissions]
        }),
        mock<Permission>({
          grantedToV2: { user: { displayName: 'user4' } },
          '@libre.graph.permissions.actions': []
        }),
        mock<Permission>({
          grantedToV2: { user: { displayName: 'user5' } },
          '@libre.graph.permissions.actions': []
        })
      ]
    },
    spaceQuota: {
      total: 2000000000,
      used: 500000000,
      remaining: 1500000000
    }
  })
]

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => {
  const original = await importOriginal<any>()
  return {
    ...original,
    queryItemAsString: vi.fn(),
    useLoadPreview: vi.fn(),
    getSpaceVaultClaim: vi.fn(original.getSpaceVaultClaim),
    useResourceIndicators: vi.fn(original.useResourceIndicators)
  }
})

// unmount after each test, otherwise stale lists react to the global click events and key presses
enableAutoUnmount(afterEach)
afterEach(() => {
  window.localStorage.clear()
})

describe('SpacesList', () => {
  describe('space images', () => {
    it('loads the images of the visible spaces and stores them on the spaces', async () => {
      const { loadPreview } = getWrapper({ spaces: spaceMocks })
      await flushPromises()
      expect(loadPreview).toHaveBeenCalledTimes(spaceMocks.length)
      expect(loadPreview).toHaveBeenCalledWith({
        space: spaceMocks[0],
        resource: spaceMocks[0],
        processor: ProcessorType.enum.fit,
        updateStore: false
      })
      const { updateSpaceField } = useSpacesStore()
      expect(updateSpaceField).toHaveBeenCalledWith({
        id: spaceMocks[0].id,
        field: 'thumbnail',
        value: 'blob:preview'
      })
    })
    it('loads the image of a space again after it was set', async () => {
      const { loadPreview } = getWrapper({ spaces: spaceMocks })
      await flushPromises()
      loadPreview.mockClear()

      eventBus.publish('app.files.spaces.uploaded-image', spaceMocks[1])
      await flushPromises()

      expect(loadPreview).toHaveBeenCalledTimes(1)
      expect(loadPreview).toHaveBeenCalledWith(expect.objectContaining({ space: spaceMocks[1] }))
    })
  })

  describe('pagination', () => {
    it('shows the new last page if the current page gets empty, e.g. after deleting spaces', async () => {
      const { wrapper } = getWrapper({ stubActions: false, page: '2', perPage: '1' })
      const spacesStore = useSpacesStore()
      spacesStore.setAllProjectSpaces(spaceMocks.map((space) => ({ ...space })) as SpaceResource[])
      await flushPromises()
      expect(getColumn(wrapper, 'name')).toEqual(['2 Another space'])

      spacesStore.removeSpace(spaceMocks[1])
      await flushPromises()

      expect(getColumn(wrapper, 'name')).toEqual(['1 Some space'])
    })
  })

  describe('rendering', () => {
    it('renders a row per space', () => {
      const { wrapper } = getWrapper({ spaces: spaceMocks })
      expect(getColumn(wrapper, 'name')).toEqual(['1 Some space', '2 Another space'])
    })
    it('renders the first two managers and the amount of further managers', () => {
      const { wrapper } = getWrapper({ spaces: spaceMocks })
      expect(getColumn(wrapper, 'manager')).toEqual(['user1, user2... +1', 'user1, user2... +1'])
    })
    it('shows the managers in the title', () => {
      const { wrapper } = getWrapper({ spaces: spaceMocks })
      const titles = wrapper
        .findAll('.oc-table-data-cell-manager [title]')
        .map((el) => el.attributes('title'))
      expect(titles).toEqual(['user1, user2... +1', 'user1, user2... +1'])
    })
    it('renders the member count', () => {
      const { wrapper } = getWrapper({ spaces: spaceMocks })
      expect(getColumn(wrapper, 'members')).toEqual(['3', '5'])
    })
    it('renders the quota', () => {
      const { wrapper } = getWrapper({ spaces: spaceMocks })
      expect(getColumn(wrapper, 'totalQuota')).toEqual(['1 GB', '2 GB'])
      expect(getColumn(wrapper, 'usedQuota')).toEqual(['0 B', '500 MB'])
      expect(getColumn(wrapper, 'remainingQuota')).toEqual(['1 GB', '1.5 GB'])
    })
    it('renders an unrestricted quota', () => {
      const space = mock<SpaceResource>({
        ...spaceMocks[0],
        spaceQuota: { total: 0, used: undefined, remaining: undefined }
      })
      const { wrapper } = getWrapper({ spaces: [space] })
      expect(getColumn(wrapper, 'totalQuota')).toEqual(['Unrestricted'])
      expect(getColumn(wrapper, 'usedQuota')).toEqual(['-'])
      expect(getColumn(wrapper, 'remainingQuota')).toEqual(['Unrestricted'])
    })
    it('renders the modified date without a tab stop and the absolute date for screen readers', () => {
      const space = mock<SpaceResource>({
        ...spaceMocks[0],
        mdate: 'Wed, 21 Oct 2015 07:28:00 GMT'
      })
      const { wrapper } = getWrapper({ spaces: [space] })
      const cell = wrapper.find('.oc-table-data-cell-mdate')
      expect(cell.find('[tabindex]').exists()).toBeFalsy()
      expect(cell.find('.sr-only').text()).toContain('2015')
    })
    it('renders the status indicators of each space', () => {
      const { wrapper } = getWrapper({ spaces: spaceMocks })
      expect(wrapper.findAllComponents(OcStatusIndicators)).toHaveLength(spaceMocks.length)
    })
    it('renders the total amount of spaces in the footer', () => {
      const { wrapper } = getWrapper({ spaces: [spaceMocks[0]] })
      expect(wrapper.find('.oc-table-footer').text()).toContain('1 space in total')
    })
    it('renders the amount of disabled spaces in the footer', () => {
      const { wrapper } = getWrapper({ spaces: spaceMocks })
      expect(wrapper.find('.oc-table-footer').text()).toContain(
        '2 spaces in total (including 1 disabled)'
      )
    })
    it('renders the empty message if there are no spaces', () => {
      const { wrapper } = getWrapper({ spaces: [] })
      expect(wrapper.find('#admin-settings-spaces-empty').exists()).toBeTruthy()
      expect(wrapper.findComponent(OcTable).exists()).toBeFalsy()
    })
  })
  describe('sorting', () => {
    it('makes exactly the columns of the sort fields sortable, with their direction', () => {
      const { wrapper } = getWrapper({ mountType: shallowMount, spaces: spaceMocks })
      const sortableColumns = wrapper
        .findComponent(OcTable)
        .props('fields')
        .filter(({ sortable }: FieldType) => sortable)
        .map(({ name, sortDir }: FieldType) => `${name} ${sortDir}`)
      expect(sortableColumns).toEqual([
        'name asc',
        'members desc',
        'totalQuota desc',
        'usedQuota desc',
        'remainingQuota desc',
        'indicators asc',
        'mdate desc'
      ])
    })
    it('sorts the table when it emits "sort"', async () => {
      const { wrapper } = getWrapper({ mountType: shallowMount, spaces: spaceMocks })
      const table = wrapper.findComponent(OcTable)
      table.vm.$emit('sort', { sortBy: 'members', sortDir: SortDir.Desc })
      await flushPromises()
      expect(table.props('sortBy')).toBe('members')
      expect(table.props('sortDir')).toBe(SortDir.Desc)
    })
    it('sorts the spaces by their number of members', async () => {
      const { wrapper } = getWrapper({ mountType: shallowMount, spaces: spaceMocks })
      const table = wrapper.findComponent(OcTable)
      table.vm.$emit('sort', { sortBy: 'members', sortDir: SortDir.Desc })
      await flushPromises()
      expect(table.props('data').map(({ id }: SpaceResource) => id)).toEqual(['2', '1'])
    })
  })
  describe('end-to-end encrypted spaces', () => {
    beforeEach(() => {
      // only the first space is a vault
      vi.mocked(getSpaceVaultClaim).mockImplementation((_registry, space) =>
        space?.id === '1' ? ({ vaultRoot: '/' } as VaultClaim) : null
      )
    })
    afterEach(() => {
      // back to the real implementations
      vi.mocked(getSpaceVaultClaim).mockReset()
      vi.mocked(useResourceIndicators).mockReset()
    })

    const mockIndicators = (...types: string[]) =>
      vi.mocked(useResourceIndicators).mockImplementation(() => ({
        getIndicators: () => types.map((type) => ({ id: type, type }) as ResourceIndicator)
      }))

    const indicatorTypes = (wrapper: ReturnType<typeof getWrapper>['wrapper']) =>
      wrapper
        .findAllComponents(OcStatusIndicators)
        .map((indicators) =>
          (indicators.props('indicators') as ResourceIndicator[]).map(({ type }) => type)
        )

    it('marks them with a tag in the status column', () => {
      const { wrapper } = getWrapper({ spaces: spaceMocks })
      const [encrypted, plain] = indicatorTypes(wrapper)
      expect(plain).not.toContain('resource-space-encrypted')
      // the tag comes on top of the indicators the space has anyway
      expect(encrypted).toEqual([...plain, 'resource-space-encrypted'])
    })

    it.each([VAULT_LOCKED_INDICATOR_TYPE, VAULT_UNLOCKED_INDICATOR_TYPE])(
      'replaces the padlock "%s", which tells whether a vault is unlocked in the session',
      (padlock) => {
        mockIndicators('resource-space-enabled', padlock)
        const { wrapper } = getWrapper({ spaces: [spaceMocks[0]] })
        expect(indicatorTypes(wrapper)).toEqual([
          ['resource-space-enabled', 'resource-space-encrypted']
        ])
      }
    )

    it('puts the tag next to the enabled or disabled tag', () => {
      mockIndicators('resource-space-has-trashed-items', 'resource-space-disabled', 'user-direct')
      const { wrapper } = getWrapper({ spaces: [spaceMocks[0]] })
      expect(indicatorTypes(wrapper)).toEqual([
        [
          'resource-space-has-trashed-items',
          'resource-space-disabled',
          'resource-space-encrypted',
          'user-direct'
        ]
      ])
    })

    it('puts the tag at the end when the space has no enabled or disabled tag', () => {
      mockIndicators('resource-space-has-trashed-items', 'user-direct')
      const { wrapper } = getWrapper({ spaces: [spaceMocks[0]] })
      expect(indicatorTypes(wrapper)).toEqual([
        ['resource-space-has-trashed-items', 'user-direct', 'resource-space-encrypted']
      ])
    })

    it('lists every space again when the filter is turned off', async () => {
      const { wrapper } = getWrapper({ spaces: spaceMocks })
      await wrapper.setProps({ encryptedOnly: true })
      await wrapper.setProps({ encryptedOnly: false })
      expect(wrapper.findComponent(OcTable).props('data')).toEqual(spaceMocks)
      expect(wrapper.find('.oc-table-footer').text()).not.toContain('matching spaces')
    })

    it('lists only them when asked to', async () => {
      const { wrapper } = getWrapper({ spaces: spaceMocks })
      await wrapper.setProps({ encryptedOnly: true })
      expect(wrapper.findComponent(OcTable).props('data')).toEqual([spaceMocks[0]])
      expect(wrapper.find('.oc-table-footer').text()).toContain('1 matching spaces')
    })

    it('applies the search term on top', async () => {
      const { wrapper } = getWrapper({ spaces: spaceMocks })
      await wrapper.setProps({ encryptedOnly: true, filterTerm: 'Another' })
      expect(wrapper.find('#admin-settings-spaces-empty').exists()).toBeTruthy()
    })
  })

  it('marks no space as end-to-end encrypted without an app that brings vaults', async () => {
    // the content type alone does not count, a vault extension has to claim the space
    const space = mock<SpaceResource>({
      id: 'vault',
      name: 'Vault',
      driveType: 'project',
      contentType: 'application/vnd.opencloud.vault',
      root: { permissions: [] },
      spaceQuota: { total: 1, used: 0, remaining: 1 }
    })
    const { wrapper } = getWrapper({ spaces: [space] })
    const types = wrapper
      .findAllComponents(OcStatusIndicators)
      .flatMap((indicators) =>
        (indicators.props('indicators') as ResourceIndicator[]).map(({ type }) => type)
      )
    expect(types).not.toContain('resource-space-encrypted')
    await wrapper.setProps({ encryptedOnly: true })
    expect(wrapper.find('#admin-settings-spaces-empty').exists()).toBeTruthy()
  })

  it('shows only filtered spaces if filter applied', async () => {
    const { wrapper } = getWrapper({ spaces: spaceMocks })
    await wrapper.setProps({ filterTerm: 'Another' })
    expect(wrapper.findComponent(OcTable).props('data')).toEqual([spaceMocks[1]])
    expect(wrapper.find('.oc-table-footer').text()).toContain('1 matching spaces')
  })
  it('should show the space details on details button click', async () => {
    const { wrapper } = getWrapper({ spaces: spaceMocks })

    const { openSideBar } = useSideBar()
    await wrapper.find('.spaces-table-btn-details').trigger('click')
    expect(openSideBar).toHaveBeenCalled()
  })
  it.each([
    { description: 'another space', selectedSpaces: [spaceMocks[1]] },
    { description: 'the same space', selectedSpaces: [spaceMocks[0]] }
  ])(
    'selects only the clicked space on details button click if $description is selected',
    async ({ selectedSpaces }) => {
      const { wrapper } = getWrapper({ spaces: spaceMocks, selectedSpaces, stubActions: false })
      await wrapper.find('.spaces-table-btn-details').trigger('click')
      const { selectedSpaces: newSelection } = useSpaceSettingsStore()
      expect(newSelection).toEqual([spaceMocks[0]])
    }
  )
  describe('toggle selection', () => {
    const spaces = [
      mock<SpaceResource>({ id: '1', name: 'Some Space' }),
      mock<SpaceResource>({ id: '2', name: 'Some other Space' })
    ]

    it('does not check the header checkbox if only spaces of another page are selected', () => {
      const { wrapper } = getWrapper({
        spaces: [spaces[0]],
        selectedSpaces: [mock<SpaceResource>({ id: 'other-page' })]
      })
      expect(getSelectAllCheckbox(wrapper).props('modelValue')).toBeFalsy()
    })
    it('selects all spaces via the header checkbox', () => {
      const { wrapper } = getWrapper({ spaces })
      getSelectAllCheckbox(wrapper).vm.$emit('update:modelValue', true)
      const { setSelectedSpaces } = useSpaceSettingsStore()
      // selects the spaces in the order they are displayed, which is sorted by name
      expect(setSelectedSpaces).toHaveBeenCalledWith([spaces[1], spaces[0]])
    })
    it('de-selects all spaces via the header checkbox if all are selected', () => {
      const { wrapper } = getWrapper({ spaces, selectedSpaces: spaces })
      expect(getSelectAllCheckbox(wrapper).props('modelValue')).toBeTruthy()
      getSelectAllCheckbox(wrapper).vm.$emit('update:modelValue', false)
      const { setSelectedSpaces } = useSpaceSettingsStore()
      expect(setSelectedSpaces).toHaveBeenCalledWith([])
    })
    it('selects a space via its checkbox', () => {
      const { wrapper } = getWrapper({ spaces: [spaces[0]] })
      getSpaceCheckbox(wrapper, spaces[0]).vm.$emit('click', checkboxClickEvent())
      const { addSelectedSpace } = useSpaceSettingsStore()
      expect(addSelectedSpace).toHaveBeenCalledWith(spaces[0])
    })
    it('de-selects a selected space via its checkbox', () => {
      const { wrapper } = getWrapper({ spaces: [spaces[0]], selectedSpaces: [spaces[0]] })
      getSpaceCheckbox(wrapper, spaces[0]).vm.$emit('click', checkboxClickEvent())
      const { setSelectedSpaces } = useSpaceSettingsStore()
      expect(setSelectedSpaces).toHaveBeenCalledWith([])
    })
  })

  describe('row checkbox click', () => {
    const spaces = ['a', 'b', 'c'].map((name, i) =>
      mock<SpaceResource>({ id: String(i + 1), name })
    )

    it('toggles the space on a plain click', async () => {
      const { wrapper } = getWrapper({
        spaces,
        selectedSpaces: [spaces[1]],
        stubActions: false,
        realCheckboxes: true
      })
      await getCheckboxInput(wrapper, spaces[0]).trigger('click')
      await getCheckboxInput(wrapper, spaces[1]).trigger('click')
      expect(getSelectedIds()).toEqual(['1'])
      expect(getCheckboxInput(wrapper, spaces[0]).element.checked).toBe(true)
      expect(getCheckboxInput(wrapper, spaces[1]).element.checked).toBe(false)
    })
    it('selects a range on shift click and keeps it contiguous on shift + arrow', async () => {
      const { wrapper } = getWrapper({
        spaces,
        selectedSpaces: [spaces[0]],
        stubActions: false,
        realCheckboxes: true
      })
      await getCheckboxInput(wrapper, spaces[2]).trigger('click', { shiftKey: true })
      expect(getSelectedIds()).toEqual(['1', '2', '3'])
      expect(getCheckboxInput(wrapper, spaces[2]).element.checked).toBe(true)

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true }))
      expect(getSelectedIds()).toEqual(['1', '2'])
    })
  })
})

function getSelectedIds() {
  return useSpaceSettingsStore()
    .selectedSpaces.map(({ id }) => id)
    .sort()
}

function getCheckboxInput(wrapper: Wrapper, space: SpaceResource) {
  return wrapper.find<HTMLInputElement>(`[data-item-id="${space.id}"] input[type="checkbox"]`)
}

function checkboxClickEvent() {
  const checkbox = document.createElement('input')
  checkbox.type = 'checkbox'
  const event = new MouseEvent('click')
  checkbox.dispatchEvent(event)
  return event
}

type Wrapper = ReturnType<typeof getWrapper>['wrapper']

function getColumn(wrapper: Wrapper, name: string) {
  return wrapper.findAll(`.oc-table-data-cell-${name}`).map((cell) => cell.text())
}

function getSelectAllCheckbox(wrapper: Wrapper) {
  return wrapper
    .findAllComponents(OcCheckbox)
    .find((checkbox) => checkbox.props('label') === 'Select all spaces')
}

function getSpaceCheckbox(wrapper: Wrapper, space: SpaceResource) {
  return wrapper
    .findAllComponents(OcCheckbox)
    .find((checkbox) => checkbox.props('label') === `Select ${space.name}`)
}

function getWrapper({
  mountType = mount,
  spaces = [],
  selectedSpaces = [],
  stubActions = true,
  page,
  perPage,
  realCheckboxes = false
}: {
  mountType?: typeof mount
  spaces?: SpaceResource[]
  selectedSpaces?: SpaceResource[]
  stubActions?: boolean
  page?: string
  perPage?: string
  realCheckboxes?: boolean
} = {}) {
  vi.mocked(queryItemAsString).mockImplementationOnce(() => '1')
  vi.mocked(queryItemAsString).mockImplementationOnce(() => '100')
  const query: Record<string, string> = {
    ...(page && { page })
  }
  if (perPage) {
    window.localStorage.setItem('oc-options_items-per-page', perPage)
  }
  const mocks = defaultComponentMocks({
    currentRoute: { name: 'route', path: '/', query, meta: {} } as RouteLocationNormalizedLoaded
  })
  const loadPreview = vi.fn().mockResolvedValue('blob:preview')
  vi.mocked(useLoadPreview).mockReturnValue(
    mock<ReturnType<typeof useLoadPreview>>({ loadPreview })
  )

  return {
    mocks,
    loadPreview,
    wrapper: mountType(SpacesList, {
      ...(realCheckboxes && { attachTo: document.body }),
      global: {
        plugins: [
          ...defaultPlugins({
            piniaOptions: {
              stubActions,
              spacesState: { allProjectSpaces: spaces },
              spaceSettingsStore: { selectedSpaces }
            }
          })
        ],
        mocks,
        provide: mocks,
        stubs: {
          OcCheckbox: !realCheckboxes,
          OcStatusIndicators: true
        }
      }
    })
  }
}
