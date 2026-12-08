import { mock } from 'vitest-mock-extended'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createMockStore } from '@opencloud-eu/web-test-helpers'
import { buildRoutes } from '../../../src/router/shares'
import { RouteComponents } from '../../../src/router/router'

function getRouter({ sharingPublicEnabled }: { sharingPublicEnabled: boolean }) {
  createMockStore({
    capabilityState: {
      capabilities: { files_sharing: { public: { enabled: sharingPublicEnabled } } }
    }
  })
  return createRouter({
    history: createMemoryHistory(),
    routes: buildRoutes(
      mock<RouteComponents>({
        App: {},
        Shares: { SharedWithMe: {}, SharedWithOthers: {}, SharedViaLink: {} }
      })
    )
  })
}

describe('shares routes', () => {
  it('opens "Shared via link" when public links are enabled', async () => {
    const router = getRouter({ sharingPublicEnabled: true })
    await router.push('/shares/via-link')
    expect(router.currentRoute.value.name).toBe('files-shares-via-link')
  })
  it('redirects "Shared via link" to "Shared with me" when public links are disabled', async () => {
    const router = getRouter({ sharingPublicEnabled: false })
    await router.push('/shares/via-link')
    expect(router.currentRoute.value.name).toBe('files-shares-with-me')
  })
})
