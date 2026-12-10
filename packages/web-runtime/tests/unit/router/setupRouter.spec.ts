import { createMemoryHistory, createRouter } from 'vue-router'
import { eventBus, useSideBar } from '@opencloud-eu/web-pkg'
import { setupRouterHooks } from '../../../src/router/setupRouter'
import { routeNames } from '../../../src/router/names'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => {
  const closeSideBar = vi.fn()
  return {
    activeApp: (await importOriginal<typeof import('@opencloud-eu/web-pkg')>()).activeApp,
    buildUrl: vi.fn((_router, path: string) => path),
    eventBus: { publish: vi.fn() },
    useModals: vi.fn(() => ({ removeAllModals: vi.fn() })),
    useSideBar: vi.fn(() => ({ closeSideBar }))
  }
})

const getRouter = () => {
  const component = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/app', component },
      { path: '/files', component },
      { path: '/files/:view', component },
      { path: '/admin-settings/:page', component },
      { path: '/text-editor/:path', component },
      { path: '/f/:fileId', name: routeNames.resolvePrivateLink, component },
      { path: '/s/:token', name: routeNames.resolvePublicLink, component },
      { path: '/g/renew/:permissionId', name: routeNames.renewGuestLink, component },
      { path: '/blocked', component, beforeEnter: () => false }
    ]
  })
  setupRouterHooks(router)
  return router
}

describe('setupRouterHooks', () => {
  beforeEach(() => {
    vi.mocked(eventBus.publish).mockClear()
  })

  it('publishes a path change after a navigation', async () => {
    const router = getRouter()
    await router.push('/app')
    vi.mocked(eventBus.publish).mockClear()
    const pathchange = vi.fn()
    window.addEventListener('pathchange', pathchange)

    await router.push('/files')

    window.removeEventListener('pathchange', pathchange)
    expect(eventBus.publish).toHaveBeenCalledWith('runtime.router.path-chaged.after')
    expect(pathchange).toHaveBeenCalledTimes(1)
  })

  // https://github.com/opencloud-eu/web/issues/3637
  it('does not publish a path change when the navigation is aborted', async () => {
    const router = getRouter()
    await router.push('/app')
    vi.mocked(eventBus.publish).mockClear()
    const pathchange = vi.fn()
    window.addEventListener('pathchange', pathchange)

    await router.push('/blocked')

    window.removeEventListener('pathchange', pathchange)
    expect(router.currentRoute.value.path).toBe('/app')
    expect(eventBus.publish).not.toHaveBeenCalled()
    expect(pathchange).not.toHaveBeenCalled()
  })

  describe('right sidebar', () => {
    async function navigate(from: string, ...to: string[]) {
      const router = getRouter()
      await router.push(from)
      vi.mocked(useSideBar().closeSideBar).mockClear()
      for (const path of to) {
        await router.push(path)
      }
    }

    it.each([
      ['/files/spaces', '/admin-settings/users'],
      ['/files/spaces', '/text-editor/file.txt'],
      ['/text-editor/file.txt', '/files/spaces']
    ])('closes when switching from %s to another app at %s', async (from, to) => {
      await navigate(from, to)
      expect(useSideBar().closeSideBar).toHaveBeenCalledTimes(1)
    })

    it.each([
      ['/admin-settings/users', '/admin-settings/groups'],
      ['/files/spaces', '/files/trash']
    ])('stays as it is when moving from %s to %s in the same app', async (from, to) => {
      await navigate(from, to)
      expect(useSideBar().closeSideBar).not.toHaveBeenCalled()
    })

    it.each([
      ['/files/spaces', '/f/123', '/files/spaces'],
      ['/files/public', '/s/token', '/files/public'],
      ['/files/spaces', '/g/renew/permission', '/files/spaces']
    ])(
      'stays as it is when moving from %s through the redirect-only route %s back to %s',
      async (from, resolver, to) => {
        await navigate(from, resolver, to)
        expect(useSideBar().closeSideBar).not.toHaveBeenCalled()
      }
    )

    it('closes once when moving to another app through a redirect-only route', async () => {
      await navigate('/text-editor/file.txt', '/f/123', '/files/spaces')
      expect(useSideBar().closeSideBar).toHaveBeenCalledTimes(1)
    })

    it('stays as it is when the navigation to another app is aborted', async () => {
      await navigate('/files/spaces', '/blocked')
      expect(useSideBar().closeSideBar).not.toHaveBeenCalled()
    })
  })
})
