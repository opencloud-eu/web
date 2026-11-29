import App from './App.vue'
import Favorites from './views/Favorites.vue'
import FilesDrop from './views/FilesDrop.vue'
import GuestSharedWithMe from './views/shares/GuestSharedWithMe.vue'
import SharedWithMe from './views/shares/SharedWithMe.vue'
import SharedWithOthers from './views/shares/SharedWithOthers.vue'
import SharedViaLink from './views/shares/SharedViaLink.vue'
import SpaceDriveResolver from './views/spaces/DriveResolver.vue'
import SpaceProjects from './views/spaces/Projects.vue'
import TrashOverview from './views/trash/Overview.vue'
import translations from 'virtual:l10n/web-app-files'
import {
  AppNavigationItem,
  AppNavigationItemDrop,
  ApplicationInformation,
  defineWebApplication,
  GlobalProperties,
  useCapabilityStore,
  useEmbedMode,
  useSpacesStore,
  useUserStore
} from '@opencloud-eu/web-pkg'
import { extensions } from './extensions'
import { buildRoutes } from '@opencloud-eu/web-pkg'

// dirty: importing view from other extension within project
import SearchResults from '../../web-app-search/src/views/List.vue'
import { isPersonalSpaceResource } from '@opencloud-eu/web-client'
import { markRaw, unref } from 'vue'
import { extensionPoints } from './extensionPoints'
import { useGettext } from 'vue3-gettext'
import { APPID } from './appid'
import { createTrashNavItemDrop } from './helpers/trashNavItemDrop'
import {
  NavTreeRootDrag,
  useNavTreeSync,
  usePersonalNavItemDrag,
  useSpacesNavItemDrag
} from './composables/sidebarNavTree'
import PersonalNavTree from './components/SidebarNavTree/PersonalNavTree.vue'
import SpacesNavTree from './components/SidebarNavTree/SpacesNavTree.vue'

const appInfo: ApplicationInformation = {
  id: APPID,
  icon: 'folder-6',
  color: 'var(--oc-role-secondary)',
  extensions: []
}

export const navItems = (
  { $ability, $gettext }: GlobalProperties,
  // the drop hooks need a setup context, see the app setup
  {
    trashDrop,
    personalDrag,
    spacesDrag
  }: {
    trashDrop?: AppNavigationItemDrop
    personalDrag?: NavTreeRootDrag
    spacesDrag?: NavTreeRootDrag
  } = {}
): AppNavigationItem[] => {
  const spacesStores = useSpacesStore()
  const userStore = useUserStore()
  const capabilityStore = useCapabilityStore()
  const { isEnabled: isEmbedModeEnabled } = useEmbedMode()

  return [
    {
      name() {
        return $gettext('Personal')
      },
      icon: appInfo.icon,
      route: {
        path: `/${appInfo.id}/spaces/personal`
      },
      isActive: () => {
        return !spacesStores.currentSpace || spacesStores.currentSpace?.isOwner(userStore.user)
      },
      isVisible() {
        if (!spacesStores.spacesInitialized) {
          return true
        }

        return !!spacesStores.spaces.find(
          (drive) => isPersonalSpaceResource(drive) && drive.isOwner(userStore.user)
        )
      },
      expandableContent: markRaw(PersonalNavTree),
      drop: personalDrag?.drop,
      expandOnDragOver: personalDrag?.expandOnDragOver,
      priority: 10
    },
    {
      name: $gettext('Favorites'),
      icon: 'star',
      route: {
        path: `/${appInfo.id}/favorites`
      },
      isVisible() {
        return $ability.can('read', 'Favorite')
      },
      priority: 20
    },
    {
      name: $gettext('Shares'),
      icon: 'share-forward',
      route: {
        path: `/${appInfo.id}/shares`
      },
      activeFor: [
        { path: `/${appInfo.id}/spaces/share` },
        { path: `/${appInfo.id}/spaces/ocm-share` }
      ],
      isVisible() {
        return capabilityStore.sharingApiEnabled !== false
      },
      priority: 30
    },
    {
      name: $gettext('Shares'),
      icon: 'share-forward',
      route: {
        path: `/${appInfo.id}/guest/shares`
      },
      activeFor: [{ path: `/${appInfo.id}/guest/share` }],
      authContext: 'guest',
      priority: 30
    },
    {
      name: $gettext('Spaces'),
      icon: 'layout-grid',
      route: {
        path: `/${appInfo.id}/spaces/projects`
      },
      activeFor: [{ path: `/${appInfo.id}/spaces/project` }],
      isVisible() {
        return capabilityStore.spacesProjects
      },
      expandableContent: markRaw(SpacesNavTree),
      drop: spacesDrag?.drop,
      expandOnDragOver: spacesDrag?.expandOnDragOver,
      priority: 40
    },
    {
      name: $gettext('Deleted files'),
      icon: 'delete-bin-5',
      route: {
        path: `/${appInfo.id}/trash/overview`
      },
      activeFor: [{ path: `/${appInfo.id}/trash` }],
      drop: trashDrop,
      isVisible() {
        return (
          capabilityStore.davTrashbin === '1.0' &&
          capabilityStore.filesUndelete &&
          !unref(isEmbedModeEnabled)
        )
      },
      priority: 50
    }
  ]
}

export default defineWebApplication({
  setup() {
    const { $gettext } = useGettext()
    appInfo.name = $gettext('Files')
    // the folder trees follow own changes, moves and copies, wherever they got started
    useNavTreeSync().subscribe()
    const trashDrop = createTrashNavItemDrop({ $gettext })
    const personalDrag = usePersonalNavItemDrag()
    const spacesDrag = useSpacesNavItemDrag()

    return {
      appInfo,
      routes: buildRoutes({
        App,
        Favorites,
        FilesDrop,
        SearchResults,
        Shares: {
          GuestSharedWithMe,
          SharedViaLink,
          SharedWithMe,
          SharedWithOthers
        },
        Spaces: {
          DriveResolver: SpaceDriveResolver,
          Projects: SpaceProjects
        },
        Trash: {
          Overview: TrashOverview
        }
      }),
      navItems: (globalProperties: GlobalProperties) =>
        navItems(globalProperties, { trashDrop, personalDrag, spacesDrag }),
      translations,
      extensions: extensions(appInfo),
      extensionPoints: extensionPoints()
    }
  }
})
