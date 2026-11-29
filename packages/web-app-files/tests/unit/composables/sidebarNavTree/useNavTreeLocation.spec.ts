import { SpaceResource } from '@opencloud-eu/web-client'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import { useNavTreeLocation } from '../../../../src/composables/sidebarNavTree'

const space = { id: 'space-1', driveAlias: 'project/marketing' } as SpaceResource
const otherSpace = { id: 'space-2', driveAlias: 'project/other' } as SpaceResource

describe('useNavTreeLocation', () => {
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
