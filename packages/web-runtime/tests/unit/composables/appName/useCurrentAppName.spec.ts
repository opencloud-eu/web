import { ApplicationInformation, WebRouteMeta } from '@opencloud-eu/web-pkg'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { mock } from 'vitest-mock-extended'
import { ComputedRef } from 'vue'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import { useCurrentAppName } from '../../../../src/composables/appName'

const photos: ApplicationInformation = { id: 'photos', name: 'Photos', icon: 'image' }

describe('useCurrentAppName', () => {
  it('names the app of the current page', () => {
    expect(getAppName({ path: '/photos/timeline' })).toBe('Photos')
  })
  it('names nothing on a route that opts out', () => {
    expect(getAppName({ path: '/photos/timeline', meta: { showAppName: false } })).toBeUndefined()
  })
  it('names the account area for every account page, whichever app the user came from', () => {
    expect(
      getAppName({ path: '/account/preferences', routeNames: ['account', 'account-preferences'] })
    ).toBe('Account')
  })
  it('names nothing for other pages of the runtime', () => {
    expect(getAppName({ path: '/access-denied', routeNames: ['accessDenied'] })).toBeUndefined()
  })
  it('names nothing for a path that belongs to no app', () => {
    expect(getAppName({ path: '/unknown/page' })).toBeUndefined()
  })
})

function getAppName({
  path,
  routeNames = [] as string[],
  apps = { photos } as Record<string, ApplicationInformation>,
  meta = {} as WebRouteMeta
}: {
  path: string
  routeNames?: string[]
  apps?: Record<string, ApplicationInformation>
  meta?: WebRouteMeta
}) {
  const mocks = defaultComponentMocks({
    currentRoute: mock<RouteLocationNormalizedLoaded>({
      path,
      meta,
      matched: routeNames.map((name) => ({ name }))
    })
  })
  let appName: ComputedRef<string>
  getComposableWrapper(
    () => {
      appName = useCurrentAppName()
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: {
        piniaOptions: {
          appsState: { apps }
        }
      }
    }
  )
  return appName.value
}
