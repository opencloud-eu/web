import { RouteLocationNormalized, RouteRecordNormalized, Router } from 'vue-router'
import { Language } from 'vue3-gettext'
import { LoadingService, useMessages } from '@opencloud-eu/web-pkg'

/** When we last reloaded the page because a navigation missed a chunk. */
export const CHUNK_RELOAD_STORAGE_KEY = 'oc_chunk_reload'

/**
 * A chunk that still can't be loaded this soon after a reload is broken, not
 * just replaced by an update. Reloading again would only loop.
 */
export const CHUNK_RELOAD_COOLDOWN_MS = 60_000

/**
 * Whether the record has a route component that is still a `() => import()`.
 * The router swaps it for the loaded component, so it loads only once.
 * Mirrors the router's own check for what counts as a route component.
 */
function hasLazyComponent(record: RouteRecordNormalized): boolean {
  return Object.values(record.components ?? {}).some(
    (component) =>
      typeof component === 'function' &&
      !('displayName' in component || 'props' in component || '__vccOpts' in component)
  )
}

/**
 * Apps load their views on demand. Shows the global loading indicator while a
 * navigation waits for them. If a navigation misses a chunk, e.g. because an
 * update replaced it, loads the page at its target anew, once. Components that
 * fail to load show their own error, see `defineLazyComponent`.
 *
 * Returns a function that removes the window listener again.
 */
export function setupLazyRouteLoading(
  router: Router,
  loadingService: LoadingService,
  language: Language
): () => void {
  /** The running navigation. The router hands the same object to every hook of it. */
  let pendingTarget: RouteLocationNormalized | undefined
  let finishLoading: (() => void) | undefined
  /** Whether a dynamic import failed during the running navigation. */
  let missedChunk = false

  function finish() {
    finishLoading?.()
    finishLoading = undefined
    pendingTarget = undefined
    missedChunk = false
  }

  router.beforeEach((to) => {
    // A new navigation replaces a pending one.
    finish()
    pendingTarget = to
    if (!to.matched.some(hasLazyComponent)) {
      return
    }
    void loadingService.addTask(() => new Promise<void>((resolve) => (finishLoading = resolve)), {
      warnBeforeUnload: false
    })
  })

  // A navigation that was replaced still ends, after the one that replaced it began.
  router.afterEach((to) => {
    if (to === pendingTarget) {
      finish()
    }
  })

  // With a handler registered the router no longer logs navigation errors
  // itself, so it is done here, unless the page loads anew anyway.
  router.onError((error: unknown, to: RouteLocationNormalized) => {
    if (to !== pendingTarget) {
      console.error(error)
      return
    }
    const isChunkMissing = missedChunk
    finish()
    if (isChunkMissing && reloadAt(to)) {
      return
    }
    console.error(error)
    if (isChunkMissing) {
      useMessages().showErrorMessage({
        title: language.$gettext('Failed to load part of the page'),
        desc: language.$gettext(
          'Please reload the page. If the problem persists, contact your administrator.'
        )
      })
    }
  })

  /**
   * Loads the page at the target anew. Leaves the current page untouched, so
   * nothing is off when the user stays on it, e.g. for unsaved changes.
   * Returns false when a reload can't help.
   */
  function reloadAt(to: RouteLocationNormalized): boolean {
    if (!navigator.onLine) {
      return false
    }
    const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY))
    if (lastReload && Date.now() - lastReload < CHUNK_RELOAD_COOLDOWN_MS) {
      return false
    }
    sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(Date.now()))
    const target = new URL(router.resolve(to).href, window.location.href)
    // With hash routing only the hash would change, which loads nothing, so the
    // current page loads anew instead.
    if (target.hash && target.pathname === window.location.pathname) {
      window.location.reload()
      return true
    }
    window.location.assign(target.href)
    return true
  }

  /** Vite fires this for every dynamic import that fails, before it rejects. */
  function onPreloadError() {
    if (pendingTarget) {
      missedChunk = true
    }
  }

  window.addEventListener('vite:preloadError', onPreloadError)
  return () => window.removeEventListener('vite:preloadError', onPreloadError)
}
