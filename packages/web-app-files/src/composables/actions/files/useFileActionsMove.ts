import {
  Resource,
  isShareResource,
  isShareRoot,
  isProjectSpaceResource,
  isSpaceResource,
  isTrashResource
} from '@opencloud-eu/web-client'
import { storeToRefs } from 'pinia'
import { computed, markRaw, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import {
  canBeMoved,
  FileAction,
  FileActionOptions,
  LocationPickerModal,
  useFolderLink,
  useGetMatchingSpace,
  useModals,
  useResourcesStore,
  useSpacesStore
} from '@opencloud-eu/web-pkg'
import { useResourcesMove } from '../../resourcesMove'

export const useFileActionsMove = () => {
  const { getMatchingSpace } = useGetMatchingSpace()
  const { $gettext } = useGettext()
  const { dispatchModal } = useModals()
  const resourcesStore = useResourcesStore()
  const spacesStore = useSpacesStore()
  const { currentFolder } = storeToRefs(resourcesStore)
  const { getParentFolderLink } = useFolderLink()
  const { moveResources } = useResourcesMove()

  const onLocationPicked = async ({
    sourceResources,
    targetResources
  }: {
    sourceResources: Resource[]
    targetResources: Resource[]
  }) => {
    const targetFolder = targetResources[0]

    if (!targetFolder) {
      return
    }

    // the location picker posts a space root as plain JSON, without the methods of a space
    const targetSpace = isProjectSpaceResource(targetFolder)
      ? spacesStore.getSpace(targetFolder.id) || targetFolder
      : getMatchingSpace(targetFolder)

    await moveResources({ resources: sourceResources, targetSpace, targetFolder })
  }

  const handler = ({ resources }: FileActionOptions) => {
    if (!resources.length) {
      return
    }

    resourcesStore.setSelection(resources.map(({ id }) => id))
    const parentFolderLink = getParentFolderLink(resources[0])

    dispatchModal({
      elementClass: 'location-picker-modal',
      title: $gettext('Move to'),
      customComponent: markRaw(LocationPickerModal),
      hideActions: true,
      customComponentAttrs: () => ({
        submitButtonTitle: $gettext('Move here'),
        parentFolderLink,
        callbackFn: (targetResources: Resource[]) =>
          onLocationPicked({ sourceResources: resources, targetResources })
      }),
      focusTrapInitial: false
    })
  }

  const actions = computed((): FileAction[] => [
    {
      name: 'move',
      icon: 'folder-transfer',
      handler,
      label: () => $gettext('Move to'),
      isVisible: ({ resources }) => {
        if (resources.length === 0) {
          return false
        }
        if (resources.some((r) => isSpaceResource(r) || isTrashResource(r) || isShareRoot(r))) {
          return false
        }

        if (!unref(currentFolder) && resources.some(isShareResource)) {
          return false
        }

        if (resources.length === 1 && resources[0].locked) {
          return false
        }

        // Moving a vault entry would either expose ciphertext outside the
        // vault (cross-vault move) or rename the encrypted blob in a way
        // the client can't replay against rclone-crypt's path-derived
        // encryption. Hide the action for any vault resource.
        if (resources.some((r) => r.isInVault)) {
          return false
        }

        const moveDisabled = resources.some((resource) => {
          return canBeMoved(resource, unref(currentFolder)?.path) === false
        })
        return !moveDisabled
      },
      class: 'oc-files-actions-move-trigger'
    }
  ])

  return {
    actions
  }
}
