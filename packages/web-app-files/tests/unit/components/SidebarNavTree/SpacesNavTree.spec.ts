import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { getVaultClaim, useSpacesStore, VaultClaim } from '@opencloud-eu/web-pkg'
import { defaultComponentMocks, defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { flushPromises, RouterLinkStub } from '@vue/test-utils'
import { mock } from 'vitest-mock-extended'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import SpacesNavTree from '../../../../src/components/SidebarNavTree/SpacesNavTree.vue'
import NavTreeNode from '../../../../src/components/SidebarNavTree/NavTreeNode.vue'
import { useSidebarNavTreeStore } from '../../../../src/composables/piniaStores'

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

  it('leaves spaces that are vaults out', () => {
    vi.mocked(getVaultClaim).mockImplementation((_registry, { name }) => {
      return name === 'Secrets' ? ({ vaultRoot: '/' } as VaultClaim) : null
    })
    const { wrapper } = getWrapper({ spaces: [space('Secrets'), space('Marketing')] })

    const nodes = wrapper.findAllComponents(NavTreeNode)
    expect(nodes.map((node) => node.props('resource').name)).toEqual(['Marketing'])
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

    const nodes = wrapper.findAllComponents(NavTreeNode)
    expect(nodes.map((node) => node.props('resource').name)).toEqual(['Marketing', 'Sales'])
    expect(nodes.every((node) => node.props('resource') === node.props('space'))).toBe(true)
    expect(wrapper.find('[role="tree"]').attributes('aria-label')).toBe('Spaces')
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
  it('reveals the current location inside a space', async () => {
    const marketing = space('Marketing')
    const { wrapper } = getWrapper({
      spaces: [marketing, space('Sales')],
      currentSpace: marketing,
      driveAliasAndItem: 'project/Marketing/docs'
    })
    await flushPromises()

    const [marketingNode, salesNode] = wrapper.findAllComponents(NavTreeNode)
    expect(marketingNode.find('[role="treeitem"]').attributes('aria-expanded')).toBe('true')
    expect(salesNode.find('[role="treeitem"]').attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('[aria-current="location"]').text()).toBe('docs')
  })
  it('lists the root of a space once when it reveals the current location in it', async () => {
    const marketing = space('Marketing')
    const { mocks } = getWrapper({
      spaces: [marketing, space('Sales')],
      currentSpace: marketing,
      driveAliasAndItem: 'project/Marketing/docs'
    })
    await flushPromises()

    const listedPaths = mocks.$clientService.webdav.listFiles.mock.calls.map(([, { path }]) => path)
    expect(listedPaths).toEqual(['/'])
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

    const marketingNode = wrapper.findAllComponents(NavTreeNode)[0]
    expect(marketingNode.find('[role="treeitem"]').attributes('aria-expanded')).toBe('false')
  })
  it('keeps the state of its spaces when it gets collapsed, but not of spaces that are gone', async () => {
    const marketing = space('Marketing')
    const { wrapper, spacesStore, navTreeStore } = getWrapper({
      spaces: [marketing, space('Sales')],
      currentSpace: marketing,
      driveAliasAndItem: 'project/Marketing/docs'
    })
    await flushPromises()
    const expandedKeys = [...navTreeStore.expandedKeys]
    expect(expandedKeys).not.toEqual([])

    wrapper.unmount()
    expect([...navTreeStore.expandedKeys]).toEqual(expandedKeys)

    spacesStore.spaces = spacesStore.spaces.filter(({ id }) => id !== marketing.id)
    await flushPromises()

    expect([...navTreeStore.expandedKeys]).toEqual([])
    expect(navTreeStore.nodes).toEqual({})
  })
})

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
    spacesStore: useSpacesStore(),
    navTreeStore: useSidebarNavTreeStore()
  }
}
