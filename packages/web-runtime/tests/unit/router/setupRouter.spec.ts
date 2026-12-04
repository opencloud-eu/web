import { createMemoryHistory, createRouter } from 'vue-router'
import { eventBus } from '@opencloud-eu/web-pkg'
import { setupRouterHooks } from '../../../src/router/setupRouter'

vi.mock('@opencloud-eu/web-pkg', () => ({
  buildUrl: vi.fn((_router, path: string) => path),
  eventBus: { publish: vi.fn() },
  useModals: vi.fn(() => ({ removeAllModals: vi.fn() }))
}))

const getRouter = () => {
  const component = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/app', component },
      { path: '/files', component },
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
})
