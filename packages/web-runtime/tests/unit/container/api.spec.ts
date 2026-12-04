import { buildRuntimeApi } from '../../../src/container/api'
import { ApiError, ExtensionRegistry } from '@opencloud-eu/web-pkg'
import { mock } from 'vitest-mock-extended'
import { RouteRecordRaw, Router } from 'vue-router'

const getApi = () => {
  const router = mock<Router>()
  const api = buildRuntimeApi({
    applicationName: 'Files',
    applicationId: 'files',
    router,
    extensionRegistry: mock<ExtensionRegistry>()
  })
  return { api, router }
}

describe('runtime api', () => {
  describe('announceRoutes', () => {
    it('adds the routes with the app id as path prefix and route name namespace', () => {
      const { api, router } = getApi()
      api.announceRoutes([
        {
          path: '/list',
          name: 'list',
          children: [{ path: 'all', name: 'all', component: {} }]
        } as RouteRecordRaw
      ])

      const route = router.addRoute.mock.calls[0][0]
      expect(route.path).toBe('/files/list')
      expect(route.name).toBe('files-list')
      expect(route.children[0].name).toBe('files-all')
    })

    it('throws an ApiError for a blank route', () => {
      const { api } = getApi()
      expect(() => api.announceRoutes([null])).toThrow(ApiError)
    })

    it('throws an ApiError for a blank child route', () => {
      const { api } = getApi()
      expect(() =>
        api.announceRoutes([{ path: '/list', children: [null] } as RouteRecordRaw])
      ).toThrow(ApiError)
    })
  })
})
