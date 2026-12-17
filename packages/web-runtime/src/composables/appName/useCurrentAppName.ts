import { computed, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { useActiveApp, useAppsStore, useRouter, WebRouteMeta } from '@opencloud-eu/web-pkg'
import { routeNames } from '../../router/names'

export function useCurrentAppName() {
  const router = useRouter()
  const appsStore = useAppsStore()
  const activeApp = useActiveApp()
  const { $gettext } = useGettext()

  return computed(() => {
    const route = unref(router.currentRoute)
    if ((route.meta as WebRouteMeta).showAppName === false) {
      return undefined
    }

    const routeRecordNames = route.matched.map(({ name }) => name?.toString())
    if (routeRecordNames.includes(routeNames.account)) {
      return $gettext('Account')
    }
    if (routeRecordNames.some((name) => Object.values(routeNames).includes(name))) {
      return undefined
    }

    const app = appsStore.apps[unref(activeApp)]
    if (!app) {
      return undefined
    }
    return $gettext(app.name)
  })
}
