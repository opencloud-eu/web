import translations from 'virtual:l10n/web-app-admin-settings'
import {
  ActionExtension,
  ApplicationInformation,
  ClassicApplicationScript,
  defineWebApplication,
  Extension,
  FloatingActionButtonExtension,
  useAbility,
  useExtensionRegistry,
  useRoute,
  useUserStore
} from '@opencloud-eu/web-pkg'
import { computed, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
// Imported from their files, not the `./composables` index: that one would pull
// every action and its modal into this entry.
import { useGroupActionsCreateGroup } from './composables/actions/groups/useGroupActionsCreateGroup'
import { useUserActionsCreateUser } from './composables/actions/users/useUserActionsCreateUser'
import { APPID } from './appid'
import { extensionPoints, spacesCreateExtensionPoint } from './extensionPoints'

export const routes: ClassicApplicationScript['routes'] = ({ $ability, $gettext }) => [
  {
    path: '/',
    component: () => import('./views/GeneralView.vue'),
    beforeEnter: () => {
      if ($ability.can('read-all', 'Setting')) {
        return { name: 'admin-settings-general' }
      }
      if ($ability.can('read-all', 'Account')) {
        return { name: 'admin-settings-users' }
      }
      if ($ability.can('read-all', 'Group')) {
        return { name: 'admin-settings-groups' }
      }
      if ($ability.can('read-all', 'Drive')) {
        return { name: 'admin-settings-spaces' }
      }
      return { path: '/' }
    }
  },
  {
    path: '/general',
    name: 'admin-settings-general',
    component: () => import('./views/GeneralView.vue'),
    beforeEnter: () => {
      if (!$ability.can('read-all', 'Setting')) {
        return { path: '/' }
      }
    },
    meta: {
      authContext: 'user',
      title: $gettext('General'),
      hasSideBar: false
    }
  },
  {
    path: '/users',
    name: 'admin-settings-users',
    component: () => import('./views/UsersView.vue'),
    beforeEnter: () => {
      if (!$ability.can('read-all', 'Account')) {
        return { path: '/' }
      }
    },
    meta: {
      authContext: 'user',
      title: $gettext('Users')
    }
  },
  {
    path: '/groups',
    name: 'admin-settings-groups',
    component: () => import('./views/GroupsView.vue'),
    beforeEnter: () => {
      if (!$ability.can('read-all', 'Group')) {
        return { path: '/' }
      }
    },
    meta: {
      authContext: 'user',
      title: $gettext('Groups')
    }
  },
  {
    path: '/spaces',
    name: 'admin-settings-spaces',
    component: () => import('./views/SpacesView.vue'),
    beforeEnter: () => {
      if (!$ability.can('read-all', 'Drive')) {
        return { path: '/' }
      }
    },
    meta: {
      authContext: 'user',
      title: $gettext('Spaces')
    }
  },
  {
    path: '/apps',
    name: 'admin-settings-extensions',
    component: () => import('./views/ExtensionsView.vue'),
    beforeEnter: () => {
      if (!$ability.can('read-all', 'Setting')) {
        return { path: '/' }
      }
    },
    meta: {
      authContext: 'user',
      title: $gettext('Apps'),
      hasSideBar: false
    }
  }
]

export const navItems: ClassicApplicationScript['navItems'] = ({ $ability, $gettext }) => [
  {
    name: $gettext('General'),
    icon: 'settings-4',
    route: {
      path: `/${APPID}/general?`
    },
    isVisible: () => {
      return $ability.can('read-all', 'Setting')
    },
    priority: 10
  },
  {
    name: $gettext('Users'),
    icon: 'user',
    route: {
      path: `/${APPID}/users?`
    },
    isVisible: () => {
      return $ability.can('read-all', 'Account')
    },
    priority: 20
  },
  {
    name: $gettext('Groups'),
    icon: 'group-2',
    route: {
      path: `/${APPID}/groups?`
    },
    isVisible: () => {
      return $ability.can('read-all', 'Group')
    },
    priority: 30
  },
  {
    name: $gettext('Spaces'),
    icon: 'layout-grid',
    route: {
      path: `/${APPID}/spaces?`
    },
    isVisible: () => {
      return $ability.can('read-all', 'Drive')
    },
    priority: 40
  },
  {
    name: $gettext('Apps'),
    icon: 'store',
    fillType: 'line',
    route: {
      path: `/${APPID}/apps?`
    },
    isVisible: () => {
      return $ability.can('read-all', 'Setting')
    },
    priority: 50
  }
]

export default defineWebApplication({
  setup() {
    const { can } = useAbility()
    const userStore = useUserStore()
    const { $gettext } = useGettext()
    const currentRoute = useRoute()
    const { requestExtensions } = useExtensionRegistry()

    const { actions: createUserActions } = useUserActionsCreateUser()
    const createUserAction = computed(() => unref(createUserActions)[0])
    const { actions: createGroupActions } = useGroupActionsCreateGroup()
    const createGroupAction = computed(() => unref(createGroupActions)[0])
    const createSpaceActions = computed(() =>
      (requestExtensions<ActionExtension>(spacesCreateExtensionPoint) || []).map((e) => e.action)
    )
    const createSpaceAction = computed(() => unref(createSpaceActions)[0])

    const appInfo: ApplicationInformation = {
      name: $gettext('Admin Settings'),
      id: APPID,
      icon: 'settings-4',
      color: '#887ef1'
    }

    const extensions = computed<Extension[]>(() => {
      const items: Extension[] = []

      const menuItem: ActionExtension = {
        id: `app.${appInfo.id}.menuItem`,
        extensionPointIds: ['app.runtime.header.user-menu'],
        type: 'action',
        action: {
          name: 'admin-settings',
          id: 'oc-topbar-admin-settings',
          icon: 'user-settings',
          label: () => appInfo.name,
          isVisible: () =>
            !!userStore.user &&
            (can('read-all', 'Setting') ||
              can('read-all', 'Account') ||
              can('read-all', 'Group') ||
              can('read-all', 'Drive')),
          route: () => ({ path: `/${appInfo.id}` })
        }
      }

      items.push(menuItem)

      const floatingActionButton: FloatingActionButtonExtension = {
        id: `com.github.opencloud-eu.web.${appInfo.id}.floating-action-button`,
        extensionPointIds: ['app.admin-settings.floating-action-button'],
        type: 'floatingActionButton',
        icon: 'add',
        label: () => $gettext('New'),
        mode: () => 'handler',
        tooltip: () => {
          if (unref(currentRoute).name === 'admin-settings-extensions') {
            return $gettext('To add apps, use the App Store')
          }
        },
        handler: () => {
          if (unref(currentRoute).name === 'admin-settings-spaces') {
            return unref(createSpaceAction)!.handler()
          }

          if (unref(currentRoute).name === 'admin-settings-users') {
            return unref(createUserAction).handler()
          }

          if (unref(currentRoute).name === 'admin-settings-groups') {
            return unref(createGroupAction).handler()
          }

          return null
        },
        isDisabled: () => {
          if (
            unref(currentRoute).name === 'admin-settings-spaces' &&
            unref(createSpaceAction)?.isVisible()
          ) {
            return false
          }

          if (
            unref(currentRoute).name === 'admin-settings-users' &&
            unref(createUserAction).isVisible()
          ) {
            return false
          }

          if (
            unref(currentRoute).name === 'admin-settings-groups' &&
            unref(createGroupAction).isVisible()
          ) {
            return false
          }

          return true
        }
      }

      items.push(floatingActionButton)

      return items
    })

    return {
      appInfo,
      routes,
      navItems,
      translations,
      extensions,
      extensionPoints: extensionPoints()
    }
  }
})
