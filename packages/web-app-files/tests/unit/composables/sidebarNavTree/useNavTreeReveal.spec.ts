import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { mock } from 'vitest-mock-extended'
import { reactive, ref } from 'vue'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import { useNavTreeReveal } from '../../../../src/composables/sidebarNavTree'
import { useSidebarNavTreeStore } from '../../../../src/composables/piniaStores'
import { getNavTreeNodeKey } from '../../../../src/helpers/sidebarNavTree'

const space = { id: 'space-1', driveAlias: 'personal/admin' } as SpaceResource

describe('useNavTreeReveal', () => {
  it('expands the folders above the current location and loads them in parallel', () => {
    const { store, mocks } = getWrapper({ driveAliasAndItem: 'personal/admin/a/b/c' })

    expect([...store.expandedKeys]).toEqual(
      ['/', '/a', '/a/b'].map((path) => getNavTreeNodeKey(space.id, path))
    )
    expect(mocks.$clientService.webdav.listFiles).toHaveBeenCalledTimes(3)
    expect(mocks.$clientService.webdav.listFiles.mock.calls.map(([, { path }]) => path)).toEqual([
      '/',
      '/a',
      '/a/b'
    ])
  })
  it('does not expand the current folder itself', () => {
    const { store } = getWrapper({ driveAliasAndItem: 'personal/admin/a' })
    expect(store.isExpanded(getNavTreeNodeKey(space.id, '/a'))).toBe(false)
  })
  it('does nothing for a location in a space that is not part of the tree', () => {
    const { store, mocks } = getWrapper({ driveAliasAndItem: 'personal/admin/a', spaces: [] })
    expect([...store.expandedKeys]).toEqual([])
    expect(mocks.$clientService.webdav.listFiles).not.toHaveBeenCalled()
  })
  it('reveals the location once the spaces of the tree are known', async () => {
    const spaces = ref<SpaceResource[]>([])
    const { store, wrapper } = getWrapper({ driveAliasAndItem: 'personal/admin/a/b', spaces })

    spaces.value = [space]
    await wrapper.vm.$nextTick()

    expect(store.isExpanded(getNavTreeNodeKey(space.id, '/a'))).toBe(true)
  })
  it('follows navigation in the main view', async () => {
    const { store, route, wrapper } = getWrapper({ driveAliasAndItem: 'personal/admin' })
    expect([...store.expandedKeys]).toEqual([])

    route.params.driveAliasAndItem = 'personal/admin/x/y'
    await wrapper.vm.$nextTick()

    expect(store.isExpanded(getNavTreeNodeKey(space.id, '/x'))).toBe(true)
  })
})

function getWrapper({
  driveAliasAndItem,
  spaces = [space]
}: {
  driveAliasAndItem: string
  spaces?: SpaceResource[] | ReturnType<typeof ref<SpaceResource[]>>
}) {
  const route = reactive({
    name: 'files-spaces-generic',
    params: { driveAliasAndItem }
  })
  const mocks = defaultComponentMocks({
    currentRoute: route as unknown as RouteLocationNormalizedLoaded
  })
  mocks.$clientService.webdav.listFiles.mockResolvedValue({ resource: mock<Resource>() })

  let store: ReturnType<typeof useSidebarNavTreeStore>
  const wrapper = getComposableWrapper(
    () => {
      useNavTreeReveal({ spaces })
      store = useSidebarNavTreeStore()
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: {
        piniaOptions: { stubActions: false, spacesState: { currentSpace: space } }
      }
    }
  )
  return { store, mocks, route, wrapper }
}
