import { activeApp, buildUrl, eventBus, useModals, useSideBar } from '@opencloud-eu/web-pkg'
import { Router } from 'vue-router'
import { redirectOnlyRouteNames } from './names'

export const setupRouterHooks = (router: Router) => {
  // Automatically close all open modals before each route change
  router.beforeEach(() => {
    const modalsStore = useModals()
    modalsStore.removeAllModals()
  })

  // The right sidebar serves a different purpose in every app, so it starts closed in each one.
  // Redirect-only routes just pass through to an app, so they don't count as an app of their own.
  let lastApp: string
  router.afterEach((to, _from, failure) => {
    if (failure || redirectOnlyRouteNames.includes(to.name as string)) {
      return
    }
    const app = activeApp(to)
    if (app !== lastApp) {
      useSideBar().closeSideBar()
    }
    lastApp = app
  })

  // Dispatch a "pathchange" event after navigation for external integrations to react to
  router.afterEach((to, from, failure) => {
    // an aborted or cancelled navigation stays on the current page
    if (failure || to.path === from.path) {
      return
    }

    eventBus.publish('runtime.router.path-chaged.after')

    const event = new CustomEvent('pathchange', {
      detail: {
        to: { url: buildUrl(router, to.fullPath), name: to.name },
        from: { name: from.name, url: buildUrl(router, from.fullPath) }
      }
    })
    window.dispatchEvent(event)
  })
}
