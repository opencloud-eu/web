import { computed, unref } from 'vue'
import { SpaceResource } from '@opencloud-eu/web-client'
import {
  locationSpacesGeneric,
  useExtensionRegistry,
  useRouteName,
  useRouteParam,
  useSpacesStore
} from '@opencloud-eu/web-pkg'
import { normalizePath } from '../../helpers/path'
import { isNavTreeVaultPath } from '../../helpers/sidebarNavTree'

export interface NavTreeLocation {
  spaceId: string
  path: string
}

/**
 * The location open in the main view, as far as the sidebar nav tree is concerned: a folder in a
 * personal or project space, outside of vaults. It's taken from the route, so it's known before the
 * folder loaded.
 */
export function useNavTreeLocation() {
  const spacesStore = useSpacesStore()
  const extensionRegistry = useExtensionRegistry()
  const routeName = useRouteName()
  const driveAliasAndItem = useRouteParam('driveAliasAndItem')

  const currentLocation = computed<NavTreeLocation | null>(() => {
    if (unref(routeName) !== locationSpacesGeneric.name) {
      return null
    }

    const space = spacesStore.currentSpace
    const param = unref(driveAliasAndItem)
    if (!space || !param) {
      return null
    }
    if (param !== space.driveAlias && !param.startsWith(`${space.driveAlias}/`)) {
      return null
    }

    const path = normalizePath(param.slice(space.driveAlias.length))
    if (isNavTreeVaultPath(extensionRegistry, space, path)) {
      return null
    }
    return { spaceId: space.id, path }
  })

  function isCurrentLocation(space: SpaceResource, path: string) {
    const location = unref(currentLocation)
    if (!location || location.spaceId !== space.id) {
      return false
    }
    return location.path === normalizePath(path)
  }

  return { currentLocation, isCurrentLocation }
}
