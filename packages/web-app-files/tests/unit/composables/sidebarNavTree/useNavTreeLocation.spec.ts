import { SpaceResource } from '@opencloud-eu/web-client'
import { getVaultClaim, VaultClaim } from '@opencloud-eu/web-pkg'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import { useNavTreeLocation } from '../../../../src/composables/sidebarNavTree'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@opencloud-eu/web-pkg')>()),
  getVaultClaim: vi.fn(() => null)
}))

const space = { id: 'space-1', driveAlias: 'project/marketing' } as SpaceResource
const otherSpace = { id: 'space-2', driveAlias: 'project/other' } as SpaceResource

describe('useNavTreeLocation', () => {
  beforeEach(() => {
    vi.mocked(getVaultClaim).mockReturnValue(null)
  })

  it('takes the current location from the route', () => {
    const { currentLocation } = getWrapper({ driveAliasAndItem: 'project/marketing/a/b' })
    expect(currentLocation.value).toEqual({ spaceId: space.id, path: '/a/b' })
  })
  it('takes the space root as current location', () => {
    const { currentLocation } = getWrapper({ driveAliasAndItem: 'project/marketing' })
    expect(currentLocation.value).toEqual({ spaceId: space.id, path: '/' })
  })
  it('has no current location outside of a space', () => {
    const { currentLocation } = getWrapper({ routeName: 'files-shares-with-me' })
    expect(currentLocation.value).toBeNull()
  })
  it('has no current location inside a vault, vaults stay out of the trees', () => {
    vi.mocked(getVaultClaim).mockImplementation((_registry, _space, path) => {
      return path.startsWith('/secret.vault')
        ? ({ vaultRoot: '/secret.vault' } as VaultClaim)
        : null
    })
    const inVault = getWrapper({ driveAliasAndItem: 'project/marketing/secret.vault/a' })
    expect(inVault.currentLocation.value).toBeNull()
    expect(inVault.isCurrentLocation(space, '/secret.vault/a')).toBe(false)

    const outside = getWrapper({ driveAliasAndItem: 'project/marketing/a' })
    expect(outside.currentLocation.value).toEqual({ spaceId: space.id, path: '/a' })
  })
  it('has no current location if the route does not belong to the current space', () => {
    const { currentLocation } = getWrapper({ driveAliasAndItem: 'project/marketing-2/a' })
    expect(currentLocation.value).toBeNull()
  })
  it('tells whether a folder is the current location', () => {
    const { isCurrentLocation } = getWrapper({ driveAliasAndItem: 'project/marketing/a/b' })
    expect(isCurrentLocation(space, '/a/b')).toBe(true)
    expect(isCurrentLocation(space, '/a')).toBe(false)
    expect(isCurrentLocation(otherSpace, '/a/b')).toBe(false)
  })
})

function getWrapper({
  routeName = 'files-spaces-generic',
  driveAliasAndItem = 'project/marketing'
}: { routeName?: string; driveAliasAndItem?: string } = {}) {
  const mocks = defaultComponentMocks({
    currentRoute: {
      name: routeName,
      params: { driveAliasAndItem }
    } as unknown as RouteLocationNormalizedLoaded
  })
  let location: ReturnType<typeof useNavTreeLocation>
  getComposableWrapper(
    () => {
      location = useNavTreeLocation()
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: { piniaOptions: { spacesState: { currentSpace: space } } }
    }
  )
  return location
}
