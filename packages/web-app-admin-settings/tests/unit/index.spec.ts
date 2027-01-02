import adminSettingsApp, { navItems, routes } from '../../src/index'
import { unref } from 'vue'
import { Ability, AbilityRule } from '@opencloud-eu/web-client'
import { User } from '@opencloud-eu/web-client/graph/generated'
import {
  ActionExtension,
  AppNavigationItem,
  ClassicApplicationScript,
  GlobalProperties,
  useUserStore
} from '@opencloud-eu/web-pkg'
import {
  defaultComponentMocks,
  getComposableWrapper,
  RouteLocation
} from '@opencloud-eu/web-test-helpers'
import { mock } from 'vitest-mock-extended'
import { RouteRecordRaw } from 'vue-router'

vi.mock('virtual:l10n/web-app-admin-settings', () => ({ default: {} }))

const getAbilityMock = (hasPermission: boolean) => mock<Ability>({ can: () => hasPermission })
const callableNavItems = navItems as (args: GlobalProperties) => AppNavigationItem[]
const callableRoutes = routes as (args: GlobalProperties) => RouteRecordRaw[]
const getPropMock = (ability: Ability) =>
  mock<GlobalProperties>({ $ability: ability, $gettext: (s: string) => s })
const callBeforeEnter = (ability: Ability, path: string) => {
  const route = callableRoutes(getPropMock(ability)).find((n) => n.path === path)
  return (route.beforeEnter as () => unknown)()
}

describe('admin settings index', () => {
  describe('user menu item', () => {
    it('is registered for the user menu only', () => {
      const { extensions } = getAppScript()

      expect(extensions.find(({ id }) => id === 'app.admin-settings.menuItem')).toMatchObject({
        type: 'action',
        extensionPointIds: ['app.runtime.header.user-menu']
      })
      expect(extensions.some(({ type }) => type === 'appMenuItem')).toBe(false)
    })
    it.each(['Setting', 'Account', 'Group', 'Drive'] as const)(
      'is visible with the permission to read every %s',
      (subject) => {
        const { menuItem } = getAppScript({ abilities: [{ action: 'read-all', subject }] })
        expect(menuItem.action.isVisible()).toBe(true)
      }
    )
    it('is hidden without admin permissions', () => {
      const { menuItem } = getAppScript()
      expect(menuItem.action.isVisible()).toBe(false)
    })
    it('is hidden without a user', () => {
      const { menuItem } = getAppScript({
        user: null,
        abilities: [{ action: 'read-all', subject: 'Setting' }]
      })
      expect(menuItem.action.isVisible()).toBe(false)
    })
  })
  describe('navItems', () => {
    describe('general', () => {
      it.each([true, false])('should be enabled according to the permissions', (enabled) => {
        expect(
          callableNavItems(getPropMock(getAbilityMock(enabled)))
            .find((n) => n.name === 'General')
            .isVisible()
        ).toBe(enabled)
      })
    })
    describe('user management', () => {
      it.each([true, false])('should be enabled according to the permissions', (enabled) => {
        expect(
          callableNavItems(getPropMock(getAbilityMock(enabled)))
            .find((n) => n.name === 'Users')
            .isVisible()
        ).toBe(enabled)
      })
    })
    describe('group management', () => {
      it.each([true, false])('should be enabled according to the permissions', (enabled) => {
        expect(
          callableNavItems(getPropMock(getAbilityMock(enabled)))
            .find((n) => n.name === 'Groups')
            .isVisible()
        ).toBe(enabled)
      })
    })
    describe('space management', () => {
      it.each([true, false])('should be enabled according to the permissions', (enabled) => {
        expect(
          callableNavItems(getPropMock(getAbilityMock(enabled)))
            .find((n) => n.name === 'Spaces')
            .isVisible()
        ).toBe(enabled)
      })
    })
  })
  describe('routes', () => {
    describe('sidebar', () => {
      it.each([
        { path: '/general', hasSideBar: false },
        { path: '/apps', hasSideBar: false },
        { path: '/users', hasSideBar: true },
        { path: '/groups', hasSideBar: true },
        { path: '/spaces', hasSideBar: true }
      ])('declares whether $path has a sidebar', ({ path, hasSideBar }) => {
        const route = callableRoutes(getPropMock(getAbilityMock(true))).find((r) => r.path === path)
        expect(route.meta.hasSideBar !== false).toBe(hasSideBar)
      })
    })
    describe('default-route "/"', () => {
      it('should redirect to general if permission given', () => {
        const ability = mock<Ability>()
        ability.can.mockReturnValueOnce(true)
        expect(callBeforeEnter(ability, '/')).toEqual({ name: 'admin-settings-general' })
      })
      it('should redirect to user management if permission given', () => {
        const ability = mock<Ability>()
        ability.can.mockReturnValueOnce(false)
        ability.can.mockReturnValueOnce(true)
        expect(callBeforeEnter(ability, '/')).toEqual({ name: 'admin-settings-users' })
      })
      it('should redirect to group management if permission given', () => {
        const ability = mock<Ability>()
        ability.can.mockReturnValueOnce(false)
        ability.can.mockReturnValueOnce(false)
        ability.can.mockReturnValueOnce(true)
        expect(callBeforeEnter(ability, '/')).toEqual({ name: 'admin-settings-groups' })
      })
      it('should redirect to space management if permission given', () => {
        const ability = mock<Ability>()
        ability.can.mockReturnValueOnce(false)
        ability.can.mockReturnValueOnce(false)
        ability.can.mockReturnValueOnce(false)
        ability.can.mockReturnValueOnce(true)
        expect(callBeforeEnter(ability, '/')).toEqual({ name: 'admin-settings-spaces' })
      })
      it('should redirect to the first permitted page if multiple permissions are given', () => {
        expect(callBeforeEnter(getAbilityMock(true), '/')).toEqual({
          name: 'admin-settings-general'
        })
      })
      it('redirects to / if permissions are insufficient', () => {
        expect(callBeforeEnter(getAbilityMock(false), '/')).toEqual({ path: '/' })
      })
    })
    describe.each(['/general', '/users', '/groups', '/spaces', '/apps'])('route "%s"', (path) => {
      it('allows the navigation with sufficient permissions', () => {
        expect(callBeforeEnter(getAbilityMock(true), path)).toBeUndefined()
      })
      it('redirects to / with insufficient permissions', () => {
        expect(callBeforeEnter(getAbilityMock(false), path)).toEqual({ path: '/' })
      })
    })
  })
})

function getAppScript({
  user = mock<User>({ id: '1' }),
  abilities = []
}: { user?: User; abilities?: AbilityRule[] } = {}) {
  const mocks = defaultComponentMocks({ currentRoute: mock<RouteLocation>() })
  let script: ClassicApplicationScript
  getComposableWrapper(
    () => {
      useUserStore().user = user
      script = adminSettingsApp.setup({ applicationConfig: {} })
    },
    { mocks, provide: mocks, pluginOptions: { abilities } }
  )
  const extensions = unref(script.extensions)
  const menuItem = extensions.find(
    ({ id }) => id === 'app.admin-settings.menuItem'
  ) as ActionExtension
  return { extensions, menuItem }
}
