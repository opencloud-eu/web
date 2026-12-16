import { createMemoryHistory, createRouter, RouteComponent } from 'vue-router'
import { Language } from 'vue3-gettext'
import { LoadingService, useMessages } from '@opencloud-eu/web-pkg'
import { createTestingPinia } from '@opencloud-eu/web-test-helpers'
import {
  CHUNK_RELOAD_COOLDOWN_MS,
  CHUNK_RELOAD_STORAGE_KEY,
  setupLazyRouteLoading
} from '../../../src/router/setupLazyRouteLoading'

const component = { template: '<div />' }
const chunkError = new TypeError(
  'Failed to fetch dynamically imported module: /js/chunks/Users.mjs'
)

/** A failed dynamic import, the way a Vite build reports it before it rejects. */
function failingImport() {
  return () => {
    window.dispatchEvent(new Event('vite:preloadError', { cancelable: true }))
    return Promise.reject(chunkError)
  }
}

/** A lazy route component the test resolves or rejects by hand. */
function deferredImport() {
  let settle: { resolve: (c: RouteComponent) => void; reject: (e: Error) => void }
  const loader = () =>
    new Promise<RouteComponent>((resolve, reject) => (settle = { resolve, reject }))
  return {
    loader,
    resolve: () => settle.resolve(component),
    fail: () => {
      window.dispatchEvent(new Event('vite:preloadError', { cancelable: true }))
      settle.reject(chunkError)
    }
  }
}

let teardown: (() => void) | undefined

function getRouter({
  lazy = () => Promise.resolve(component),
  other = () => Promise.resolve(component)
}: { lazy?: () => Promise<unknown>; other?: () => Promise<unknown> } = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component },
      { path: '/eager', component },
      { path: '/lazy', component: lazy },
      { path: '/other', component: other },
      { path: '/redirect', component: lazy, beforeEnter: () => ({ path: '/other' }) },
      { path: '/nested', component, children: [{ path: 'child', component: lazy }] }
    ]
  })
  const tasks: { done: boolean }[] = []
  const addTask = vi.fn((callback: () => Promise<unknown>) => {
    const task = { done: false }
    tasks.push(task)
    return callback().then(() => (task.done = true))
  })
  const language = { $gettext: (msg: string) => msg } as Language
  teardown = setupLazyRouteLoading(router, { addTask } as unknown as LoadingService, language)
  /** Whether the loading indicator shows, i.e. a task the router started is unfinished. */
  async function isLoading() {
    await new Promise((resolve) => setTimeout(resolve))
    return tasks.some(({ done }) => !done)
  }
  return { router, addTask, isLoading }
}

const pageUrl = 'https://example.test/files'

function stubLocation() {
  const reload = vi.fn()
  const assign = vi.fn()
  vi.stubGlobal('location', { href: pageUrl, pathname: '/files', reload, assign })
  return { reload, assign }
}

describe('setupLazyRouteLoading', () => {
  beforeEach(() => {
    createTestingPinia()
    sessionStorage.clear()
  })

  afterEach(() => {
    teardown?.()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  describe('loading indicator', () => {
    it('shows while a lazy route component loads', async () => {
      const deferred = deferredImport()
      const { router, addTask, isLoading } = getRouter({ lazy: deferred.loader })
      const navigation = router.push('/lazy')

      expect(await isLoading()).toBe(true)
      expect(addTask).toHaveBeenCalledWith(expect.any(Function), { warnBeforeUnload: false })

      deferred.resolve()
      await navigation
      expect(await isLoading()).toBe(false)
    })

    it('shows for a lazy child route', async () => {
      const { router, addTask } = getRouter()
      await router.push('/nested/child')

      expect(addTask).toHaveBeenCalledOnce()
    })

    it('does not show for routes that are loaded already', async () => {
      const { router, addTask } = getRouter()
      await router.push('/eager')
      await router.push('/lazy')
      await router.push('/')
      await router.push('/lazy')

      expect(addTask).toHaveBeenCalledOnce()
    })

    it('finishes when the navigation fails', async () => {
      silenceConsoleError()
      const { router, isLoading } = getRouter({ lazy: () => Promise.reject(new Error('boom')) })
      await router.push('/lazy').catch(() => {})

      expect(await isLoading()).toBe(false)
    })

    it('keeps showing for a navigation while the one it replaced ends', async () => {
      const first = deferredImport()
      const second = deferredImport()
      const { router, isLoading } = getRouter({ lazy: first.loader, other: second.loader })
      const replaced = router.push('/lazy')
      await new Promise((resolve) => setTimeout(resolve))
      const current = router.push('/other')

      first.resolve()
      await replaced
      expect(await isLoading()).toBe(true)

      second.resolve()
      await current
      expect(await isLoading()).toBe(false)
      expect(router.currentRoute.value.path).toBe('/other')
    })

    it('does not load the component of a route that redirects', async () => {
      const lazy = vi.fn(() => Promise.resolve(component))
      const { router, isLoading } = getRouter({ lazy })
      await router.push('/redirect')

      expect(router.currentRoute.value.path).toBe('/other')
      expect(lazy).not.toHaveBeenCalled()
      expect(await isLoading()).toBe(false)
    })
  })

  describe('navigation errors', () => {
    it('logs them, as the router does not anymore once it has a handler', async () => {
      const consoleError = silenceConsoleError()
      const error = new Error('boom')
      const { router } = getRouter({ lazy: () => Promise.reject(error) })
      await router.push('/lazy').catch(() => {})

      expect(consoleError).toHaveBeenCalledWith(error)
      expect(useMessages().showErrorMessage).not.toHaveBeenCalled()
    })
  })

  describe('navigations that miss a chunk', () => {
    it('load the page at their target anew', async () => {
      const consoleError = silenceConsoleError()
      const { assign, reload } = stubLocation()
      const { router } = getRouter({ lazy: failingImport() })
      await router.push('/lazy').catch(() => {})

      expect(assign).toHaveBeenCalledWith('https://example.test/lazy')
      expect(reload).not.toHaveBeenCalled()
      expect(Number(sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY))).toBeGreaterThan(0)
      // The page loads anew, the error needs no log.
      expect(consoleError).not.toHaveBeenCalled()
    })

    it('leave the current page untouched until it loads anew', async () => {
      silenceConsoleError()
      stubLocation()
      const replaceState = vi.spyOn(window.history, 'replaceState')
      const { router } = getRouter({ lazy: failingImport() })
      await router.push('/eager')
      await router.push('/lazy').catch(() => {})

      expect(replaceState).not.toHaveBeenCalled()
      expect(router.currentRoute.value.path).toBe('/eager')
    })

    it('are still handled when the user stayed on the page instead', async () => {
      silenceConsoleError()
      const { assign } = stubLocation()
      const { router } = getRouter({ lazy: failingImport(), other: failingImport() })
      await router.push('/lazy').catch(() => {})
      // the user cancelled leaving the page, e.g. for unsaved changes
      sessionStorage.removeItem(CHUNK_RELOAD_STORAGE_KEY)
      await router.push('/other').catch(() => {})

      expect(assign).toHaveBeenCalledTimes(2)
    })

    it('show a message instead of loading anew right after it was done', async () => {
      const consoleError = silenceConsoleError()
      const { assign } = stubLocation()
      sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(Date.now() - 1_000))
      const { router } = getRouter({ lazy: failingImport() })
      await router.push('/lazy').catch(() => {})

      expect(assign).not.toHaveBeenCalled()
      expect(useMessages().showErrorMessage).toHaveBeenCalledWith({
        title: 'Failed to load part of the page',
        desc: 'Please reload the page. If the problem persists, contact your administrator.'
      })
      expect(consoleError).toHaveBeenCalledWith(chunkError)
    })

    it('load the page anew again once the last time is long enough ago', async () => {
      silenceConsoleError()
      const { assign } = stubLocation()
      sessionStorage.setItem(
        CHUNK_RELOAD_STORAGE_KEY,
        String(Date.now() - CHUNK_RELOAD_COOLDOWN_MS - 1_000)
      )
      const { router } = getRouter({ lazy: failingImport() })
      await router.push('/lazy').catch(() => {})

      expect(assign).toHaveBeenCalledOnce()
    })

    it('show a message instead of loading anew while offline', async () => {
      silenceConsoleError()
      const { assign } = stubLocation()
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
      const { router } = getRouter({ lazy: failingImport() })
      await router.push('/lazy').catch(() => {})

      expect(assign).not.toHaveBeenCalled()
      expect(useMessages().showErrorMessage).toHaveBeenCalledOnce()
      expect(sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY)).toBeNull()
    })

    it('are told apart from the navigation that replaced them', async () => {
      silenceConsoleError()
      const { assign } = stubLocation()
      const replaced = deferredImport()
      const { router } = getRouter({ lazy: replaced.loader })
      const navigation = router.push('/lazy').catch(() => {})
      await new Promise((resolve) => setTimeout(resolve))
      await router.push('/eager')

      replaced.fail()
      await navigation

      expect(assign).not.toHaveBeenCalled()
      expect(useMessages().showErrorMessage).not.toHaveBeenCalled()
      expect(router.currentRoute.value.path).toBe('/eager')
    })
  })

  describe('components that miss a chunk', () => {
    it('leave the page as it is', async () => {
      const { assign, reload } = stubLocation()
      const { router } = getRouter()
      await router.push('/eager')

      window.dispatchEvent(new Event('vite:preloadError', { cancelable: true }))

      expect(assign).not.toHaveBeenCalled()
      expect(reload).not.toHaveBeenCalled()
    })
  })
})

function silenceConsoleError() {
  return vi.spyOn(console, 'error').mockImplementation(() => undefined)
}
