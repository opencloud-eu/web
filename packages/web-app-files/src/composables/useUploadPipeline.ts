import { computed, onBeforeUnmount, unref, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import {
  locationPublicUpload,
  useAuthStore,
  useClientService,
  useExtensionRegistry,
  useMessages,
  useResourcesStore,
  useRoute,
  useService,
  useSpacesStore,
  useUpload,
  useUserStore,
  UploadResult,
  UppyService
} from '@opencloud-eu/web-pkg'
import { HandleUpload } from '../HandleUpload'

// the public upload page sets up its own plugin with the default id
const PLUGIN_ID = 'FilesAppHandleUpload'

/**
 * Sets up the upload handling for the whole files app, so uploads with a target work in every view.
 */
export function useUploadPipeline() {
  const uppyService = useService<UppyService>('$uppyService')
  const clientService = useClientService()
  const language = useGettext()
  const route = useRoute()
  const authStore = useAuthStore()
  const userStore = useUserStore()
  const spacesStore = useSpacesStore()
  const messageStore = useMessages()
  const resourcesStore = useResourcesStore()
  const extensionRegistry = useExtensionRegistry()

  useUpload({ uppyService })

  const space = computed(() => spacesStore.currentSpace)
  const isPublicUploadPage = computed(() => unref(route).name === locationPublicUpload.name)

  function addPlugin() {
    if (uppyService.getPlugin(PLUGIN_ID)) {
      return
    }
    uppyService.addPlugin(HandleUpload, {
      id: PLUGIN_ID,
      clientService,
      language,
      route,
      space,
      authStore,
      userStore,
      spacesStore,
      messageStore,
      resourcesStore,
      uppyService,
      extensionRegistry
    })
  }

  function removePlugin() {
    const plugin = uppyService.getPlugin(PLUGIN_ID)
    if (plugin) {
      uppyService.removePlugin(plugin)
    }
  }

  async function refreshQuota(spaceId: string, driveType: string) {
    if (driveType === 'public') {
      return
    }
    const isOwnSpace = spacesStore.spaces.find(({ id }) => id === spaceId)?.isOwner(userStore.user)
    if (driveType !== 'project' && !isOwnSpace) {
      return
    }

    const { spaceQuota } = await clientService.graphAuthenticated.drives.getDrive(spaceId)
    spacesStore.updateSpaceField({ id: spaceId, field: 'spaceQuota', value: spaceQuota })
  }

  async function onUploadFinished({ successful = [], failed = [] }: UploadResult) {
    const driveTypes = new Map<string, string>()
    for (const { meta } of [...successful, ...failed]) {
      if (meta.spaceId) {
        driveTypes.set(meta.spaceId, meta.driveType)
      }
    }
    try {
      await Promise.all(
        [...driveTypes].map(([spaceId, driveType]) => refreshQuota(spaceId, driveType))
      )
    } catch (e) {
      console.error(e)
    }
  }

  const uploadCompletedSub = uppyService.subscribe('uploadCompleted', onUploadFinished)
  const uploadCancelledSub = uppyService.subscribe('uploadCancelled', onUploadFinished)

  watch(
    isPublicUploadPage,
    () => {
      if (unref(isPublicUploadPage)) {
        removePlugin()
        return
      }
      addPlugin()
    },
    { immediate: true }
  )

  onBeforeUnmount(() => {
    removePlugin()
    uppyService.unsubscribe('uploadCompleted', uploadCompletedSub)
    uppyService.unsubscribe('uploadCancelled', uploadCancelledSub)
  })
}
