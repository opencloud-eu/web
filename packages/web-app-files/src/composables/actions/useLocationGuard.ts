import { unref } from 'vue'
import { useResourcesStore, useRouter } from '@opencloud-eu/web-pkg'

/**
 * For view updates after an async request: the user may navigate elsewhere meanwhile,
 * the result must not show up there.
 */
export function useLocationGuard() {
  const router = useRouter()
  const resourcesStore = useResourcesStore()

  /** Returns a function which tells whether the user is still at the current location. */
  function captureLocation() {
    const folderId = resourcesStore.currentFolder?.id
    const routeName = unref(router.currentRoute).name
    return function isSameLocation() {
      return (
        resourcesStore.currentFolder?.id === folderId &&
        unref(router.currentRoute).name === routeName
      )
    }
  }

  return { captureLocation }
}
