import { computed, unref } from 'vue'
import { useActiveApp, useAppsStore } from '@opencloud-eu/web-pkg'
import { sidebarNavMaxWidth, sidebarNavMinWidth, useSidebarNavStore } from './useSidebarNavStore'

const defaultWidths = { min: sidebarNavMinWidth, max: sidebarNavMaxWidth }

/**
 * The width of the sidebar nav in the active app. An app with a default width keeps a width of its
 * own, the other apps share one.
 */
export const useSidebarNavWidth = () => {
  const sidebarNavStore = useSidebarNavStore()
  const appsStore = useAppsStore()
  const activeApp = useActiveApp()

  const defaultWidth = computed(() => appsStore.apps[unref(activeApp)]?.sidebarNav?.defaultWidth)

  const width = computed(() => {
    if (!unref(defaultWidth)) {
      return sidebarNavStore.width
    }
    return sidebarNavStore.appWidths[unref(activeApp)] ?? defaultWidths[unref(defaultWidth)]
  })

  function setWidth(value: number) {
    sidebarNavStore.setWidth(value, unref(defaultWidth) ? unref(activeApp) : undefined)
  }

  return { width, setWidth }
}
