import { computed, MaybeRefOrGetter, toValue, watch } from 'vue'
import { SpaceResource } from '@opencloud-eu/web-client'
import { useSidebarNavTreeStore } from '../piniaStores'
import { getNavTreeAncestorPaths, getNavTreeNodeKey } from '../../helpers/sidebarNavTree'
import { useNavTreeLoader } from './useNavTreeLoader'

/**
 * Reveals the current location in a sidebar nav tree while the tree is shown: expands the folders
 * above it and loads them in parallel. The current folder itself gets highlighted by its node.
 */
export function useNavTreeReveal({ spaces }: { spaces: MaybeRefOrGetter<SpaceResource[]> }) {
  const navTreeStore = useSidebarNavTreeStore()
  const { loadFolders } = useNavTreeLoader()

  // the current location once its space is in the tree, the spaces might not be loaded yet when
  // the tree gets shown. a key, so other changes of the spaces (e.g. another space got added)
  // don't reveal it again after the user collapsed folders above it.
  const locationKey = computed(() => {
    const location = navTreeStore.currentLocation
    if (!location || !toValue(spaces).some(({ id }) => id === location.spaceId)) {
      return null
    }
    return getNavTreeNodeKey(location.spaceId, location.path)
  })

  function reveal() {
    const { spaceId, path: locationPath } = navTreeStore.currentLocation
    const space = toValue(spaces).find(({ id }) => id === spaceId)
    const paths = getNavTreeAncestorPaths(locationPath)
    navTreeStore.setLoadedAhead(paths.map((path) => getNavTreeNodeKey(space.id, path)))
    for (const path of paths) {
      navTreeStore.setExpanded(getNavTreeNodeKey(space.id, path), true)
      loadFolders(space, path, { reload: false })
    }
  }

  watch(
    locationKey,
    (key) => {
      if (key) {
        reveal()
      }
    },
    { immediate: true }
  )
}
