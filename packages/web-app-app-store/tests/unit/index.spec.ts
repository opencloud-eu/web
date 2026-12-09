import { unref } from 'vue'
import { RouteRecordRaw } from 'vue-router'
import { mock } from 'vitest-mock-extended'
import { ClassicApplicationScript, useUserStore } from '@opencloud-eu/web-pkg'
import { User } from '@opencloud-eu/web-client/graph/generated'
import { getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import appStoreApp from '../../src/index'

vi.mock('virtual:l10n/web-app-app-store', () => ({ default: {} }))

describe('app store app', () => {
  it('shows the app menu item to a user without admin permissions', () => {
    const { menuItem } = getAppScript(mock<User>({ id: '1' }))
    expect(menuItem).toBeDefined()
  })
  it('hides the app menu item without a user', () => {
    const { menuItem } = getAppScript(null)
    expect(menuItem).toBeUndefined()
  })
  it('opens the routes to every signed-in user', () => {
    const { route } = getAppScript(mock<User>({ id: '1' }))
    expect(route.beforeEnter).toBeUndefined()
    expect(route.meta.authContext).toBe('user')
  })
})

function getAppScript(user: User) {
  let script: ClassicApplicationScript
  getComposableWrapper(
    () => {
      useUserStore().user = user
      script = appStoreApp.setup({ applicationConfig: {} })
    },
    { pluginOptions: { abilities: [] } }
  )
  const menuItem = unref(script.extensions).find(({ type }) => type === 'appMenuItem')
  const route = (script.routes as RouteRecordRaw[]).find(({ name }) => name === 'root')
  return { menuItem, route }
}
