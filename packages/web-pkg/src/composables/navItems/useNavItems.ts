import { RouteLocationAsRelativeTyped, useRoute, useRouter } from 'vue-router'
import { orderBy } from 'lodash-es'
import { useGettext } from 'vue3-gettext'
import { computed, unref } from 'vue'
import {
  ExtensionRegistry,
  SidebarNavExtension,
  useAuthStore,
  useExtensionRegistry
} from '../piniaStores'
import { useActiveApp } from '../router'
import { AppNavigationItem } from '../../apps'

export interface NavItem extends Omit<AppNavigationItem, 'name'> {
  /** the id of the extension that brings the item, unique */
  id: string
  name: string
  active: boolean
}

export const getExtensionNavItems = ({
  extensionRegistry,
  appId,
  authContext = 'user'
}: {
  extensionRegistry: ExtensionRegistry
  appId: string
  authContext?: AppNavigationItem['authContext']
}) =>
  extensionRegistry
    .requestExtensions<SidebarNavExtension>({
      id: `app.${appId}.navItems`,
      extensionType: 'sidebarNav'
    })
    .map(({ id, navItem }) => ({ ...navItem, id }))
    .filter((n) => (n.authContext || 'user') === authContext)
    .filter((n) => !Object.hasOwn(n, 'isVisible') || n.isVisible())

export const useNavItems = () => {
  const router = useRouter()
  const route = useRoute()
  const { $gettext } = useGettext()
  const authStore = useAuthStore()
  const activeApp = useActiveApp()
  const extensionRegistry = useExtensionRegistry()

  const extensionNavItems = computed(() => {
    return getExtensionNavItems({
      extensionRegistry,
      appId: unref(activeApp),
      authContext: authStore.isGuestContext ? 'guest' : 'user'
    })
  })

  const navItems = computed<NavItem[]>(() => {
    if (!authStore.userContextReady && !authStore.isGuestContext) {
      return []
    }

    const { href: currentHref } = router.resolve(unref(route))
    return orderBy(
      unref(extensionNavItems).map((item) => {
        let active = typeof item.isActive !== 'function' || item.isActive()

        if (active) {
          active = [item.route, ...(item.activeFor || [])].filter(Boolean).some((currentItem) => {
            try {
              const comparativeHref = router.resolve(
                currentItem as RouteLocationAsRelativeTyped
              ).href
              return currentHref.startsWith(comparativeHref)
            } catch (e) {
              console.error(e)
              return false
            }
          })
        }

        const name = typeof item.name === 'function' ? item.name() : item.name

        return {
          ...item,
          name: $gettext(name),
          active
        }
      }),
      ['priority', 'name']
    )
  })

  return { navItems }
}
