import { OcTreeItem } from '@opencloud-eu/design-system/components'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { getVaultClaim, useSpacesStore, VaultClaim } from '@opencloud-eu/web-pkg'
import { defaultComponentMocks, defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { flushPromises, RouterLinkStub } from '@vue/test-utils'
import { mock } from 'vitest-mock-extended'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import NavTree from '../../../../src/components/SidebarNavTree/NavTree.vue'
import SpacesNavTree from '../../../../src/components/SidebarNavTree/SpacesNavTree.vue'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@opencloud-eu/web-pkg')>()),
  getVaultClaim: vi.fn(() => null)
}))

function space(name: string, { driveType = 'project', disabled = false } = {}) {
  return {
    id: `id-${name}`,
    name,
    path: '/',
    type: 'space',
    driveType,
    disabled,
    driveAlias: `${driveType}/${name}`,
    getDriveAliasAndItem: ({ path }: Resource) => `${driveType}/${name}${path === '/' ? '' : path}`
  } as unknown as SpaceResource
}

describe('SpacesNavTree', () => {
  beforeEach(() => {
    vi.mocked(getVaultClaim).mockReturnValue(null)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('leaves spaces that are vaults out', () => {
    vi.mocked(getVaultClaim).mockImplementation((_registry, { name }) => {
      return name === 'Secrets' ? ({ vaultRoot: '/' } as VaultClaim) : null
    })
    const { wrapper } = getWrapper({ spaces: [space('Secrets'), space('Marketing')] })

    const nodes = wrapper.findAllComponents(OcTreeItem)
    expect(nodes.map((node) => node.find('[role="treeitem"]').text())).toEqual(['Marketing'])
  })
  it('lists the enabled project spaces sorted by name', () => {
    const { wrapper } = getWrapper({
      spaces: [
        space('Sales'),
        space('Disabled', { disabled: true }),
        space('admin', { driveType: 'personal' }),
        space('Marketing')
      ]
    })

    const nodes = wrapper.findAllComponents(OcTreeItem)
    expect(nodes.map((node) => node.find('[role="treeitem"]').text())).toEqual([
      'Marketing',
      'Sales'
    ])
    expect(wrapper.find('[role="tree"]').attributes('aria-label')).toBe('Spaces')
    // the roots are the spaces themselves, which can't be dragged and get their own permissions
    const roots = wrapper.findComponent(NavTree).props('roots')
    expect(roots.every(({ space, resource }) => resource === space)).toBe(true)
  })
  it('tells if there are no spaces', () => {
    const { wrapper } = getWrapper({ spaces: [] })
    expect(wrapper.find('.oc-nav-tree-status-message').text()).toBe('No spaces yet')
    expect(wrapper.find('.oc-nav-tree-status-hint').text()).toBe(
      'Spaces you are a member of will show up here'
    )
  })
  it('tells that it is loading the spaces', async () => {
    const { wrapper, spacesStore } = getWrapper({ spaces: [] })
    spacesStore.spacesLoading = true
    await flushPromises()
    expect(wrapper.find('.oc-nav-tree-status .oc-spinner').attributes('aria-label')).toBe(
      'Loading spaces'
    )
  })
  it('reveals the current location inside a space, listing its root once', async () => {
    const marketing = space('Marketing')
    const { wrapper, mocks } = getWrapper({
      spaces: [marketing, space('Sales')],
      currentSpace: marketing,
      driveAliasAndItem: 'project/Marketing/docs'
    })
    await flushPromises()

    const [marketingNode, salesNode] = wrapper.findAllComponents(OcTreeItem)
    expect(marketingNode.find('[role="treeitem"]').attributes('aria-expanded')).toBe('true')
    expect(salesNode.find('[role="treeitem"]').attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('[aria-current="location"]').text()).toBe('docs')
    const listedPaths = mocks.$clientService.webdav.listFiles.mock.calls.map(([, { path }]) => path)
    expect(listedPaths).toEqual(['/'])
  })
  it('asks for the permissions of a space when a drag is over its root, and expands it when the drag rests there', async () => {
    vi.useFakeTimers()
    const marketing = space('Marketing')
    const { wrapper, spacesStore } = getWrapper({ spaces: [marketing] })
    const loadGraphPermissions = vi
      .spyOn(spacesStore, 'loadGraphPermissions')
      .mockResolvedValue(undefined)
    // Vue ignores a bubbled event in listeners attached in the same millisecond
    vi.advanceTimersByTime(1)

    const event = osFileDragOver(wrapper)
    await flushPromises()
    expect(event.defaultPrevented).toBe(false)
    expect(loadGraphPermissions).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ ids: [marketing.id] })
    )

    vi.runOnlyPendingTimers()
    await flushPromises()

    expect(wrapper.find('[role="treeitem"]').attributes('aria-expanded')).toBe('true')
  })
  it('asks for the permissions of an expanded space again after the spaces got reloaded', async () => {
    vi.useFakeTimers()
    const marketing = { ...space('Marketing'), graphPermissions: [] } as SpaceResource
    const { wrapper, spacesStore } = getWrapper({ spaces: [marketing] })
    const loadGraphPermissions = vi
      .spyOn(spacesStore, 'loadGraphPermissions')
      .mockResolvedValue(undefined)
    await wrapper.find('.oc-tree-item-toggle').trigger('click')
    await flushPromises()
    vi.advanceTimersByTime(1)
    osFileDragOver(wrapper)
    loadGraphPermissions.mockClear()

    // e.g. by the Spaces overview, the reloaded spaces come without permissions
    spacesStore.spaces = [space('Marketing')]
    await flushPromises()
    vi.advanceTimersByTime(1)
    osFileDragOver(wrapper)

    expect(wrapper.find('[role="treeitem"]').attributes('aria-expanded')).toBe('true')
    expect(loadGraphPermissions).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ ids: [marketing.id] })
    )
  })
  it('does not reveal the location again when another space gets added', async () => {
    const marketing = space('Marketing')
    const { wrapper, spacesStore } = getWrapper({
      spaces: [marketing, space('Sales')],
      currentSpace: marketing,
      driveAliasAndItem: 'project/Marketing/docs'
    })
    await flushPromises()
    await wrapper.find('.oc-tree-item-toggle').trigger('click')

    spacesStore.spaces = [...spacesStore.spaces, space('Support')]
    await flushPromises()

    const marketingNode = wrapper.findAllComponents(OcTreeItem)[0]
    expect(marketingNode.find('[role="treeitem"]').attributes('aria-expanded')).toBe('false')
  })
})

// a drag of files of the operating system over the row of the first root
function osFileDragOver(wrapper: ReturnType<typeof getWrapper>['wrapper']) {
  const event = new Event('dragover', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], items: [] } })
  wrapper.find('.oc-tree-item-row').element.dispatchEvent(event)
  return event
}

function getWrapper({
  spaces,
  currentSpace = undefined,
  driveAliasAndItem = 'project'
}: {
  spaces: SpaceResource[]
  currentSpace?: SpaceResource
  driveAliasAndItem?: string
}) {
  const mocks = defaultComponentMocks({
    currentRoute: {
      name: 'files-spaces-generic',
      params: { driveAliasAndItem }
    } as unknown as RouteLocationNormalizedLoaded
  })
  mocks.$clientService.webdav.listFiles.mockImplementation((s, { path }) => {
    const children =
      path === '/' ? [{ id: 'docs', name: 'docs', path: '/docs', isFolder: true } as Resource] : []
    return Promise.resolve({ resource: mock<Resource>(), children })
  })

  const wrapper = mount(SpacesNavTree, {
    global: {
      plugins: [
        ...defaultPlugins({
          piniaOptions: {
            stubActions: false,
            spacesState: { spaces, currentSpace, spacesInitialized: true },
            resourcesStore: { resources: [] }
          }
        })
      ],
      mocks,
      provide: mocks,
      stubs: { RouterLink: RouterLinkStub }
    }
  })
  return {
    wrapper,
    mocks,
    spacesStore: useSpacesStore()
  }
}
