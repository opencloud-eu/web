import {
  SpaceDetails,
  SpaceDetailsMultiple,
  SpaceNoSelection,
  isLocationTrashActive,
  isLocationSpacesActive,
  isLocationSharesActive,
  isLocationGuestActive,
  useRouter,
  SidebarPanelExtension,
  useIsFilesAppActive,
  useGetMatchingSpace,
  useCapabilityStore,
  useCanListShares,
  useCanListVersions,
  useResourcesStore,
  useAuthStore,
  defineLazyComponent
} from '@opencloud-eu/web-pkg'
import { isProjectSpaceResource, SpaceResource } from '@opencloud-eu/web-client'
import { isPublicSpaceResource, Resource } from '@opencloud-eu/web-client'
import { useGettext } from 'vue3-gettext'
import { markRaw, unref } from 'vue'
import { fileSideBarExtensionPoint } from '../../extensionPoints'
import { isEmpty } from 'lodash-es'

// Loaded once a panel is shown, so the panels stay out of the app's entry.
const FileDetails = defineLazyComponent(
  () => import('../../components/SideBar/Details/FileDetails.vue')
)
const FileDetailsMultiple = defineLazyComponent(
  () => import('../../components/SideBar/Details/FileDetailsMultiple.vue')
)
const ExifPanel = defineLazyComponent(() => import('../../components/SideBar/Exif/ExifPanel.vue'))
const FileVersions = defineLazyComponent(
  () => import('../../components/SideBar/Versions/FileVersions.vue')
)
const SharesPanel = defineLazyComponent(
  () => import('../../components/SideBar/Shares/SharesPanel.vue')
)
const NoSelection = defineLazyComponent(() => import('../../components/SideBar/NoSelection.vue'))
const TrashNoSelection = defineLazyComponent(
  () => import('../../components/SideBar/TrashNoSelection.vue')
)
const ActivitiesPanel = defineLazyComponent(
  () => import('../../components/SideBar/ActivitiesPanel.vue')
)
const AudioMetaPanel = defineLazyComponent(
  () => import('../../components/SideBar/Audio/AudioMetaPanel.vue')
)

export const useSideBarPanels = (): SidebarPanelExtension<SpaceResource, Resource, Resource>[] => {
  const router = useRouter()
  const capabilityStore = useCapabilityStore()
  const { $gettext } = useGettext()
  const isFilesAppActive = useIsFilesAppActive()
  const { isPersonalSpaceRoot } = useGetMatchingSpace()
  const { canListShares } = useCanListShares()
  const { canListVersions } = useCanListVersions()
  const resourcesStore = useResourcesStore()
  const authStore = useAuthStore()

  return [
    {
      id: 'com.github.opencloud-eu.web.files.sidebar-panel.no-selection',
      type: 'sidebarPanel',
      extensionPointIds: [fileSideBarExtensionPoint.id],
      panel: {
        name: 'no-selection',
        icon: 'questionnaire-line',
        title: () => $gettext('Details'),
        component: markRaw(NoSelection),
        isRoot: () => true,
        isVisible: ({ parent, items }) => {
          if (isLocationTrashActive(router, 'files-trash-overview')) {
            // trash overview has its own "no selection" panel
            return false
          }
          if (isLocationSpacesActive(router, 'files-spaces-projects')) {
            // project spaces overview has its own "no selection" panel
            return false
          }
          if (items?.length > 0) {
            return false
          }
          // empty selection in a project space root shows a "details" panel for the space itself
          return !isProjectSpaceResource(parent)
        }
      }
    },
    {
      id: 'com.github.opencloud-eu.web.files.sidebar-panel.trash-no-selection',
      type: 'sidebarPanel',
      extensionPointIds: [fileSideBarExtensionPoint.id],
      panel: {
        name: 'no-selection',
        icon: 'questionnaire-line',
        title: () => $gettext('Details'),
        component: markRaw(TrashNoSelection),
        isRoot: () => true,
        isVisible: () => {
          return isLocationTrashActive(router, 'files-trash-overview')
        }
      }
    },
    {
      id: 'com.github.opencloud-eu.web.files.sidebar-panel.details-single-selection',
      type: 'sidebarPanel',
      extensionPointIds: [fileSideBarExtensionPoint.id],
      panel: {
        name: 'details',
        icon: 'questionnaire-line',
        title: () => $gettext('Details'),
        component: markRaw(FileDetails),
        componentAttrs: ({ items }) => ({
          previewEnabled: unref(isFilesAppActive),
          tagsEnabled:
            !isPersonalSpaceRoot(items[0]) && !isLocationTrashActive(router, 'files-trash-generic'),
          versionsEnabled: !isLocationTrashActive(router, 'files-trash-generic')
        }),
        isRoot: () => true,
        isVisible: ({ items }) => {
          if (items?.length !== 1) {
            return false
          }
          // project spaces have their own "details" panel
          return !isProjectSpaceResource(items[0])
        }
      }
    },
    {
      id: 'com.github.opencloud-eu.web.files.sidebar-panel.details-multi-selection',
      type: 'sidebarPanel',
      extensionPointIds: [fileSideBarExtensionPoint.id],
      panel: {
        name: 'details-multiple',
        icon: 'questionnaire-line',
        title: () => $gettext('Details'),
        component: markRaw(FileDetailsMultiple),
        componentAttrs: () => ({
          get showSpaceCount() {
            return (
              !isLocationSpacesActive(router, 'files-spaces-generic') &&
              !isLocationSharesActive(router, 'files-shares-with-me') &&
              !isLocationGuestActive(router) &&
              !isLocationTrashActive(router, 'files-trash-generic')
            )
          }
        }),
        isRoot: () => true,
        isVisible: ({ items }) => {
          if (isLocationSpacesActive(router, 'files-spaces-projects')) {
            // project spaces overview has its own "no selection" panel
            return false
          }
          return items?.length > 1
        }
      }
    },
    {
      id: 'com.github.opencloud-eu.web.files.sidebar-panel.exif',
      type: 'sidebarPanel',
      extensionPointIds: ['global.files.sidebar'],
      panel: {
        name: 'exif',
        icon: { name: 'image', fillType: 'line' },
        title: () => $gettext('Image Info'),
        component: markRaw(ExifPanel),
        isVisible: ({ items }) => {
          if (items?.length !== 1) {
            return false
          }
          const item = items[0]
          if (item.type !== 'file') {
            return false
          }
          return !isEmpty(item.image) || !isEmpty(item.photo)
        }
      }
    },
    {
      id: 'com.github.opencloud-eu.web.files.sidebar-panel.audio-meta',
      type: 'sidebarPanel',
      extensionPointIds: ['global.files.sidebar'],
      panel: {
        name: 'audio-meta',
        icon: { name: 'music', fillType: 'line' },
        title: () => $gettext('Audio Info'),
        component: markRaw(AudioMetaPanel),
        isVisible: ({ items }) => {
          if (items?.length !== 1) {
            return false
          }
          const item = items[0]
          if (item.type !== 'file') {
            return false
          }
          return !isEmpty(item.audio)
        }
      }
    },
    {
      id: 'com.github.opencloud-eu.web.files.sidebar-panel.sharing',
      type: 'sidebarPanel',
      extensionPointIds: [fileSideBarExtensionPoint.id],
      panel: {
        name: 'sharing',
        icon: { name: 'user-add', fillType: 'line' },
        title: () => $gettext('Shares'),
        component: markRaw(SharesPanel),
        componentAttrs: () => ({
          showSpaceMembers: false,
          get showLinks() {
            return capabilityStore.sharingPublicEnabled
          }
        }),
        isVisible: ({ items, root }) => {
          if (items?.length !== 1) {
            return false
          }
          if (isProjectSpaceResource(items[0])) {
            // project space roots have their own "sharing" panel (= space members)
            return false
          }
          return canListShares({ space: root, resource: items[0] })
        }
      }
    },
    {
      id: 'com.github.opencloud-eu.web.files.sidebar-panel.versions',
      type: 'sidebarPanel',
      extensionPointIds: [fileSideBarExtensionPoint.id],
      panel: {
        name: 'versions',
        icon: { name: 'git-branch', fillType: 'line' },
        title: () => $gettext('Versions'),
        component: markRaw(FileVersions),
        componentAttrs: () => ({
          isReadOnly: !unref(isFilesAppActive)
        }),
        isVisible: ({ items, root }) => {
          if (items?.length !== 1) {
            return false
          }
          return canListVersions({ space: root, resource: items[0] })
        }
      }
    },
    {
      id: 'com.github.opencloud-eu.web.files.sidebar-panel.projects.no-selection',
      type: 'sidebarPanel',
      extensionPointIds: [fileSideBarExtensionPoint.id],
      panel: {
        name: 'no-selection',
        icon: 'questionnaire-line',
        title: () => $gettext('Details'),
        component: markRaw(SpaceNoSelection),
        componentAttrs: () => ({
          get spacesCount() {
            return resourcesStore.resources.length
          }
        }),
        isRoot: () => true,
        isVisible: ({ items }) => {
          if (!isLocationSpacesActive(router, 'files-spaces-projects')) {
            // only for project spaces overview
            return false
          }
          return items?.length === 0
        }
      }
    },
    {
      id: 'com.github.opencloud-eu.web.files.sidebar-panel.projects.details-single-selection',
      type: 'sidebarPanel',
      extensionPointIds: [fileSideBarExtensionPoint.id],
      panel: {
        name: 'details-space',
        icon: 'questionnaire-line',
        title: () => $gettext('Details'),
        component: markRaw(SpaceDetails),
        isRoot: () => true,
        isVisible: ({ items }) => {
          return items?.length === 1 && isProjectSpaceResource(items[0])
        }
      }
    },
    {
      id: 'com.github.opencloud-eu.web.files.sidebar-panel.projects.details-multi-selection',
      type: 'sidebarPanel',
      extensionPointIds: [fileSideBarExtensionPoint.id],
      panel: {
        name: 'details-space-multiple',
        icon: 'questionnaire-line',
        title: () => $gettext('Details'),
        component: markRaw(SpaceDetailsMultiple),
        componentAttrs: ({ items }) => ({
          selectedSpaces: items
        }),
        isRoot: () => true,
        isVisible: ({ items }) => {
          return items?.length > 1 && isLocationSpacesActive(router, 'files-spaces-projects')
        }
      }
    },
    {
      id: 'com.github.opencloud-eu.web.files.sidebar-panel.projects.sharing',
      type: 'sidebarPanel',
      extensionPointIds: [fileSideBarExtensionPoint.id],
      panel: {
        name: 'space-share',
        icon: { name: 'group', fillType: 'line' },
        title: () => $gettext('Members'),
        component: markRaw(SharesPanel),
        componentAttrs: () => ({
          showSpaceMembers: true,
          get showLinks() {
            return capabilityStore.sharingPublicEnabled
          }
        }),
        isVisible: ({ items }) => {
          return items?.length === 1 && isProjectSpaceResource(items[0]) && !items[0].disabled
        }
      }
    },
    {
      id: 'com.github.opencloud-eu.web.files.sidebar-panel.activities',
      type: 'sidebarPanel',
      extensionPointIds: [fileSideBarExtensionPoint.id],
      panel: {
        name: 'activities',
        icon: { name: 'time', fillType: 'line' },
        title: () => $gettext('Activities'),
        component: markRaw(ActivitiesPanel),
        isVisible: ({ items, root }) => {
          if (items?.length !== 1) {
            return false
          }
          if (isLocationTrashActive(router, 'files-trash-generic')) {
            return false
          }
          return !isPublicSpaceResource(root) && !authStore.isGuestContext
        }
      }
    }
  ]
}
