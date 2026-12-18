import { SpaceResource } from '@opencloud-eu/web-client'
import { mockDeep } from 'vitest-mock-extended'
import {
  AppLoadingSpinner,
  ClientService,
  hasVaultExtension,
  queryItemAsString,
  useAppDefaults,
  useMessages,
  useSpacesStore,
  ViewOptions,
  SideBarPanel
} from '@opencloud-eu/web-pkg'
import { OcBreadcrumb, OcSearchBar } from '@opencloud-eu/design-system/components'
import {
  defaultComponentMocks,
  defaultPlugins,
  mount,
  useAppDefaultsMock
} from '@opencloud-eu/web-test-helpers'
import SpacesView from '../../../src/views/SpacesView.vue'
import SpacesList from '../../../src/components/Spaces/SpacesList.vue'
import AppTemplate from '../../../src/components/AppTemplate.vue'
import { useSpaceSettingsStore } from '../../../src/composables'
import { flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import { RouteLocationNormalizedLoaded } from 'vue-router'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  queryItemAsString: vi.fn(),
  useAppDefaults: vi.fn(),
  hasVaultExtension: vi.fn()
}))
vi.mocked(useAppDefaults).mockImplementation(() => useAppDefaultsMock({}))

const selectors = {
  noContentMessageStub: 'no-content-message-stub',
  batchActionsStub: 'batch-actions-stub'
}

describe('Spaces view', () => {
  describe('spaces created via the FAB', () => {
    it('are loaded again including their members', async () => {
      // the store actions have to run for the view to react on the new space
      const { wrapper, mocks } = getWrapper({ stubActions: false })
      await flushPromises()
      const createdSpace = { id: '2', name: 'new', driveType: 'project', root: {} } as SpaceResource
      const spaceWithMembers = {
        id: '2',
        name: 'new',
        driveType: 'project',
        root: { permissions: [] }
      } as SpaceResource
      mocks.$clientService.graphAuthenticated.drives.listAllDrives.mockResolvedValue([
        spaceWithMembers
      ])

      useSpacesStore().upsertSpace(createdSpace)
      await flushPromises()

      expect(mocks.$clientService.graphAuthenticated.drives.listAllDrives).toHaveBeenLastCalledWith(
        {
          filter: "id eq '2'",
          expand: 'root($expand=permissions)'
        }
      )
      const space = useSpacesStore().allProjectSpaces.find(({ id }) => id === '2')
      expect(space.root.permissions).toEqual([])
      wrapper.unmount()
    })
  })

  describe('spaces updated without their members', () => {
    it('ignore outdated responses of earlier requests', async () => {
      const { wrapper, mocks } = getWrapper({ stubActions: false })
      await flushPromises()
      const { listAllDrives } = mocks.$clientService.graphAuthenticated.drives
      const space = (permissions?: unknown[]) =>
        ({ id: '2', name: 'new', driveType: 'project', root: { permissions } }) as SpaceResource
      let resolveFirstLoad: (spaces: SpaceResource[]) => void
      listAllDrives.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveFirstLoad = resolve
        }) as ReturnType<typeof listAllDrives>
      )
      listAllDrives.mockResolvedValueOnce([space(['admin', 'new member'])])

      // e.g. created via the FAB, then members are added before the first request is done
      const spacesStore = useSpacesStore()
      spacesStore.upsertSpace(space())
      await flushPromises()
      spacesStore.upsertSpace(space())
      await flushPromises()
      resolveFirstLoad([space(['admin'])])
      await flushPromises()

      expect(listAllDrives).toHaveBeenCalledTimes(3)
      const loaded = spacesStore.allProjectSpaces.find(({ id }) => id === '2')
      expect(loaded.root.permissions).toEqual(['admin', 'new member'])
      wrapper.unmount()
    })
  })

  describe('selection', () => {
    it('loads the permissions of the selected spaces', async () => {
      const { wrapper } = getWrapper()
      await flushPromises()
      useSpaceSettingsStore().selectedSpaces = [{ id: '1' } as SpaceResource]
      await flushPromises()
      const { loadGraphPermissions } = useSpacesStore()
      expect(loadGraphPermissions).toHaveBeenCalledWith(expect.objectContaining({ ids: ['1'] }))
      wrapper.unmount()
    })
    it('removes deleted spaces from the selection', async () => {
      const spaces = [
        { id: '1', name: 'one' },
        { id: '2', name: 'two' }
      ] as SpaceResource[]
      const { wrapper } = getWrapper({ spaces, selectedSpaces: spaces, stubActions: false })
      await flushPromises()
      useSpacesStore().removeSpace(spaces[0])
      await flushPromises()
      expect(useSpaceSettingsStore().selectedSpaces.map(({ id }) => id)).toEqual(['2'])
      wrapper.unmount()
    })
  })

  describe('spaces the current user lost access to', () => {
    it('are kept and their members and permissions are loaded again', async () => {
      const spaces = [{ id: '1', name: 'one', driveType: 'project' }] as SpaceResource[]
      const { wrapper, mocks } = getWrapper({ spaces, stubActions: false })
      await flushPromises()
      const spacesStore = useSpacesStore()
      const loadGraphPermissions = vi
        .spyOn(spacesStore, 'loadGraphPermissions')
        .mockResolvedValue(undefined)
      const { listAllDrives } = mocks.$clientService.graphAuthenticated.drives
      listAllDrives.mockClear()

      spacesStore.removeSpace(spaces[0], { deleted: false })
      await flushPromises()

      expect(spacesStore.allProjectSpaces.map(({ id }) => id)).toEqual(['1'])
      expect(listAllDrives).toHaveBeenCalledWith(expect.objectContaining({ filter: "id eq '1'" }))
      expect(loadGraphPermissions).toHaveBeenCalledWith(
        expect.objectContaining({ ids: ['1'], useCache: false })
      )
      wrapper.unmount()
    })
  })

  describe('side bar', () => {
    it('hides the members panel for disabled spaces', () => {
      const { wrapper } = getWrapper()
      const membersPanel = getSideBarPanels(wrapper).find(({ name }) => name === 'space-share')
      expect(membersPanel.isVisible({ items: [{ id: '1' } as SpaceResource] })).toBeTruthy()
      expect(
        membersPanel.isVisible({ items: [{ id: '1', disabled: true } as SpaceResource] })
      ).toBeFalsy()
    })
  })

  describe('loading states', () => {
    it('should show an error message if loading fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { wrapper } = getWrapper({ spaces: [], loadError: new Error('failed') })
      await flushPromises()
      expect(useMessages().showErrorMessage).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Failed to load spaces' })
      )
      expect(wrapper.find(selectors.noContentMessageStub).exists()).toBeTruthy()
    })
    it('should show loading spinner if loading', () => {
      const { wrapper } = getWrapper()
      expect(wrapper.findComponent(AppLoadingSpinner).exists()).toBeTruthy()
    })
    it('should render spaces list after loading has been finished', async () => {
      const spaces = [{ id: '1', name: 'Some Space' }] as SpaceResource[]
      const { wrapper } = getWrapper({ spaces })
      await flushPromises()
      expect(wrapper.findComponent(AppLoadingSpinner).exists()).toBeFalsy()
      expect(wrapper.findComponent(SpacesList).exists()).toBeTruthy()
      expect(wrapper.find(selectors.noContentMessageStub).exists()).toBeFalsy()
    })
  })
  it('renders the app bar with breadcrumbs, view options and search', async () => {
    const { wrapper } = getWrapper()
    await flushPromises()
    expect(
      wrapper
        .findComponent(OcBreadcrumb)
        .props('items')
        .map(({ text }) => text)
    ).toEqual(['Spaces'])
    expect(wrapper.findComponent(ViewOptions).exists()).toBeTruthy()
    expect(wrapper.find('#admin-settings-app-bar input').attributes('placeholder')).toBe(
      'Search for spaces'
    )
  })
  it('passes the search term to the spaces list', async () => {
    const { wrapper } = getWrapper()
    await flushPromises()
    expect(wrapper.findComponent(SpacesList).props('filterTerm')).toBe('')
    await wrapper.find('#admin-settings-app-bar input').setValue('Some')
    expect(wrapper.findComponent(SpacesList).props('filterTerm')).toBe('Some')
  })
  describe('filter for end-to-end encrypted spaces', () => {
    afterEach(() => {
      vi.mocked(hasVaultExtension).mockReset()
      vi.mocked(queryItemAsString).mockReset()
    })

    it('is offered when an app for end-to-end encryption is installed', async () => {
      vi.mocked(hasVaultExtension).mockReturnValue(true)
      const { wrapper } = getWrapper()
      await flushPromises()
      expect(wrapper.find('.admin-settings-spaces-filter-encrypted').exists()).toBeTruthy()
      expect(wrapper.findComponent(SpacesList).props('encryptedOnly')).toBe(false)
    })

    it('is passed on to the spaces list from the route', async () => {
      vi.mocked(hasVaultExtension).mockReturnValue(true)
      vi.mocked(queryItemAsString).mockReturnValue('true')
      const { wrapper } = getWrapper()
      await flushPromises()
      expect(wrapper.findComponent(SpacesList).props('encryptedOnly')).toBe(true)
    })

    it('drops the selected spaces it hides when the route turns it on, so batch actions do not act on them', async () => {
      vi.mocked(hasVaultExtension).mockReturnValue(true)
      const vault = {
        id: 'vault',
        name: 'vault',
        driveType: 'project',
        isInVault: true
      } as SpaceResource
      const plain = { id: 'plain', name: 'plain', driveType: 'project' } as SpaceResource
      vi.mocked(queryItemAsString).mockImplementation((value) => value as string)
      const currentRoute = reactive({ name: 'spaces', path: '/', query: {}, meta: {} })
      getWrapper({
        spaces: [vault, plain],
        selectedSpaces: [vault, plain],
        stubActions: false,
        currentRoute: currentRoute as unknown as RouteLocationNormalizedLoaded
      })
      await flushPromises()
      expect(useSpaceSettingsStore().selectedSpaces).toHaveLength(2)

      // the toolbar is hidden while spaces are selected, but e.g. the browser history or a link
      // can still change the route
      currentRoute.query = { q_encrypted: 'true' }
      await flushPromises()
      expect(useSpaceSettingsStore().selectedSpaces.map(({ id }) => id)).toEqual(['vault'])
    })

    it('is not offered without an app for end-to-end encryption', async () => {
      vi.mocked(hasVaultExtension).mockReturnValue(false)
      vi.mocked(queryItemAsString).mockReturnValue('true')
      const { wrapper } = getWrapper()
      await flushPromises()
      expect(wrapper.find('.admin-settings-spaces-filter-encrypted').exists()).toBeFalsy()
      expect(wrapper.findComponent(SpacesList).props('encryptedOnly')).toBe(false)
    })

    it('leaves the search bar alone in the toolbar without an app for end-to-end encryption', async () => {
      vi.mocked(hasVaultExtension).mockReturnValue(false)
      const { wrapper } = getWrapper()
      await flushPromises()
      const searchBar = wrapper.findComponent(OcSearchBar)
      expect(searchBar.exists()).toBeTruthy()
      // an empty element next to it would take a line of its own on small screens
      expect(searchBar.element.parentElement.children).toHaveLength(1)
    })

    it('keeps the selection without an app for end-to-end encryption, even if the route asks for the filter', async () => {
      vi.mocked(hasVaultExtension).mockReturnValue(false)
      vi.mocked(queryItemAsString).mockImplementation((value) => value as string)
      const plain = { id: 'plain', name: 'plain', driveType: 'project' } as SpaceResource
      const { wrapper } = getWrapper({
        spaces: [plain],
        selectedSpaces: [plain],
        stubActions: false,
        currentRoute: {
          name: 'spaces',
          path: '/',
          query: { q_encrypted: 'true' },
          meta: {}
        } as unknown as RouteLocationNormalizedLoaded
      })
      await flushPromises()
      expect(useSpaceSettingsStore().selectedSpaces.map(({ id }) => id)).toEqual(['plain'])
      wrapper.unmount()
    })
  })

  it('should render no content message if no spaces found', async () => {
    const { wrapper } = getWrapper({ spaces: [] })
    await flushPromises()
    expect(wrapper.find(selectors.noContentMessageStub).exists()).toBeTruthy()
  })
  describe('batch actions', () => {
    it('do not display when no space selected', async () => {
      const { wrapper } = getWrapper()
      await flushPromises()
      expect(wrapper.find(selectors.batchActionsStub).exists()).toBeFalsy()
    })
    it('display when one space selected', async () => {
      const spaces = [{ id: '1', name: 'Some Space', graphPermissions: [] }] as SpaceResource[]
      const { wrapper } = getWrapper({ spaces, selectedSpaces: spaces })
      await flushPromises()
      expect(wrapper.find(selectors.batchActionsStub).exists()).toBeTruthy()
    })
    it('display when more than one space selected', async () => {
      const spaces = [
        { id: '1', name: 'Some Space', graphPermissions: [] },
        { id: '1', name: 'Some other Space', graphPermissions: [] }
      ] as SpaceResource[]
      const { wrapper } = getWrapper({ spaces, selectedSpaces: spaces })
      await flushPromises()
      expect(wrapper.find(selectors.batchActionsStub).exists()).toBeTruthy()
    })
    it('show a spinner while the permissions of the selected spaces are loading', async () => {
      const spaces = [{ id: '1', name: 'Some Space' }] as SpaceResource[]
      const { wrapper } = getWrapper({ spaces, selectedSpaces: spaces })
      await flushPromises()
      expect(wrapper.find(selectors.batchActionsStub).exists()).toBeFalsy()
      expect(wrapper.findComponent(AppTemplate).props('batchActionsLoading')).toBeTruthy()
    })
  })
  it('stops loading the spaces without an error when leaving the page', async () => {
    const errorHandler = vi.fn()
    const { wrapper } = getWrapper({ pendingSpaces: true, errorHandler })

    wrapper.unmount()
    await flushPromises()

    expect(errorHandler).not.toHaveBeenCalled()
  })
})

function getSideBarPanels(wrapper: ReturnType<typeof getWrapper>['wrapper']) {
  return wrapper.findComponent(AppTemplate).props('sideBarAvailablePanels') as SideBarPanel<
    unknown,
    unknown,
    SpaceResource
  >[]
}

function getWrapper({
  spaces = [
    {
      id: '1',
      name: 'space'
    } as SpaceResource
  ],
  selectedSpaces = [],
  stubActions = true,
  loadError,
  pendingSpaces = false,
  errorHandler = undefined,
  currentRoute = undefined
}: {
  spaces?: SpaceResource[]
  selectedSpaces?: SpaceResource[]
  stubActions?: boolean
  loadError?: Error
  pendingSpaces?: boolean
  errorHandler?: (err: unknown) => void
  currentRoute?: RouteLocationNormalizedLoaded
} = {}) {
  const $clientService = mockDeep<ClientService>()
  if (pendingSpaces) {
    $clientService.graphAuthenticated.drives.listAllDrives.mockReturnValue(new Promise(() => {}))
  } else {
    $clientService.graphAuthenticated.drives.listAllDrives.mockResolvedValue(spaces)
  }
  if (loadError) {
    $clientService.graphAuthenticated.drives.listAllDrives.mockRejectedValueOnce(loadError)
  }
  $clientService.graphAuthenticated.permissions.listPermissions.mockResolvedValue({
    shares: [],
    allowedActions: [],
    allowedRoles: [],
    count: 0
  })
  const mocks = {
    ...defaultComponentMocks({ currentRoute }),
    $clientService
  }

  return {
    mocks,
    wrapper: mount(SpacesView, {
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
          AppLoadingSpinner: true,
          NoContentMessage: true,
          SpacesList: true,
          OcBreadcrumb: true,
          BatchActions: true,
          ViewOptions: true
        },
        config: { errorHandler }
      }
    })
  }
}
