import { computed, Ref, unref } from 'vue'
import { useClipboardStore, useResourcesStore } from '../piniaStores'
import { useRouter } from '../router'
import { useEventBus } from '../eventBus'
import { useInterceptModifierClick } from '../keyboardActions'
import { embedModeFilePickMessageData, useEmbedMode } from '../embedMode'
import { isProjectSpaceResource, Resource, SpaceResource } from '@opencloud-eu/web-client'
import { routeToContextQuery } from '../appDefaults'
import { useGetMatchingSpace } from '../spaces'
import { useResourceViewDrag } from './useResourceViewDrag'
import { useCanBeOpenedWithSecureView } from './useCanBeOpenedWithSecureView'
import { useIsResourceDisabled } from './useIsResourceDisabled'
import { useResourceViewContextMenu } from './useResourceViewContextMenu'
import { useResourceViewSelection } from './useResourceViewSelection'
import { ClipboardActions } from '../../helpers'
import { storeToRefs } from 'pinia'
import { useResourceLink } from './useResourceLink'
import { useFileActions } from '../actions'

/**
 * Shared helpers for resource view components (like ResourceTable and ResourceTiles).
 */
export const useResourceViewHelpers = ({
  space,
  resources,
  emit,
  isDragEnabled,
  isDropEnabled
}: {
  space: Ref<SpaceResource>
  resources: Ref<Resource[]>
  emit: ReturnType<typeof defineEmits>
  isDragEnabled?: Ref<boolean>
  isDropEnabled?: Ref<boolean>
}) => {
  const resourcesStore = useResourcesStore()
  const { selectedIds } = storeToRefs(resourcesStore)
  const router = useRouter()
  const eventBus = useEventBus()
  const { interceptModifierClick } = useInterceptModifierClick()
  const { getMatchingSpace } = useGetMatchingSpace()
  const { canBeOpenedWithSecureView } = useCanBeOpenedWithSecureView()
  const { isResourceDisabled, isResourceInDeleteQueue } = useIsResourceDisabled()
  const { canOpenWhileProcessing } = useFileActions()
  const { isEnabled: isEmbedModeEnabled, isFilePicker, postMessage } = useEmbedMode()

  const clipboardStore = useClipboardStore()
  const { resources: clipboardResources, action: clipboardAction } = storeToRefs(clipboardStore)

  const selectedIdsSet = computed(() => new Set(unref(selectedIds)))

  const isResourceSelected = (item: Resource) => {
    return unref(selectedIdsSet).has(item.id)
  }

  const disabledResources = computed(() => {
    return (
      unref(resources)
        ?.filter(isResourceDisabled)
        ?.map((resource) => resource.id) || []
    )
  })

  const isResourceClickable = (resource: Resource, areResourcesClickable: boolean) => {
    if (!areResourcesClickable) {
      return false
    }

    if (isProjectSpaceResource(resource) && resource.disabled) {
      return false
    }

    if (!resource.isFolder && !resource.canDownload() && !canBeOpenedWithSecureView(resource)) {
      return false
    }

    if (!isResourceDisabled(resource)) {
      return true
    }

    // files being processed stay disabled, but may be opened read-only in an app that can do that
    return (
      resource.processing === true &&
      !isResourceInDeleteQueue(resource.id) &&
      canOpenWhileProcessing({ space: getMatchingSpace(resource), resources: [resource] })
    )
  }

  const isResourceCut = (resource: Resource) => {
    if (unref(clipboardAction) !== ClipboardActions.Cut) {
      return false
    }
    return unref(clipboardResources).some((r) => r.id === resource.id)
  }

  // tr or tile containing the file clicked
  const fileContainerClicked = ({
    resource,
    event
  }: {
    resource: Resource
    event: MouseEvent | KeyboardEvent
  }) => {
    if (isResourceDisabled(resource)) {
      return
    }

    if (unref(isEmbedModeEnabled) && unref(isFilePicker) && !resource.isFolder) {
      return postMessage<embedModeFilePickMessageData>('opencloud-embed:file-pick', {
        resource: JSON.parse(JSON.stringify(resource)),
        locationQuery: JSON.parse(JSON.stringify(routeToContextQuery(unref(router.currentRoute))))
      })
    }

    // a link in the row already navigates, selecting would cancel that navigation
    if (event.defaultPrevented) {
      return
    }

    if (!event.shiftKey && !event.metaKey && !event.ctrlKey) {
      eventBus.publish('app.files.shiftAnchor.reset')
    }

    const eventTarget = event?.target as HTMLElement
    const contextActionClicked = eventTarget?.closest('div')?.id === 'oc-files-context-menu'
    if (contextActionClicked) {
      return
    }
    if (event?.metaKey) {
      return eventBus.publish('app.files.list.clicked.meta', resource)
    }
    if (event?.shiftKey) {
      return eventBus.publish('app.files.list.clicked.shift', {
        resource,
        skipTargetSelection: false
      })
    }

    const isCheckboxClicked = eventTarget.getAttribute('type') === 'checkbox'
    if (isCheckboxClicked) {
      return
    }

    if (isResourceSelected(resource)) {
      return
    }

    eventBus.publish('app.files.list.clicked')
    emit('update:selectedIds', [resource.id])
  }

  // file name link clicked
  const fileNameClicked = ({
    resource,
    event
  }: {
    resource: Resource
    event: MouseEvent | KeyboardEvent
  }) => {
    if (interceptModifierClick(event, resource)) {
      return
    }

    if (unref(isEmbedModeEnabled)) {
      if (!unref(isFilePicker)) {
        emit('update:selectedIds', [resource.id])
      }

      if (unref(isFilePicker) && !resource.isFolder) {
        return postMessage<embedModeFilePickMessageData>('opencloud-embed:file-pick', {
          resource: JSON.parse(JSON.stringify(resource)),
          locationQuery: JSON.parse(JSON.stringify(routeToContextQuery(unref(router.currentRoute))))
        })
      }

      return
    }

    emit('fileClick', { space: getMatchingSpace(resource), resources: [resource] })
  }

  // checkbox for a single file clicked
  const fileCheckboxClicked = ({
    resource,
    event
  }: {
    resource: Resource
    event: MouseEvent | KeyboardEvent
  }) => {
    if (interceptModifierClick(event, resource)) {
      const eventTarget = event.target as HTMLInputElement
      if (eventTarget?.getAttribute('type') === 'checkbox') {
        eventTarget.checked = isResourceSelected(resource)
      }
      return
    }
    eventBus.publish('app.files.shiftAnchor.reset')
    resourcesStore.toggleSelection(resource.id)
    eventBus.publish('app.files.list.clicked')
    emit('update:selectedIds', [...resourcesStore.selectedIds])
  }

  return {
    disabledResources,
    isResourceSelected,
    isResourceInDeleteQueue,
    isResourceDisabled,
    isResourceClickable,
    isResourceCut,
    fileContainerClicked,
    fileNameClicked,
    fileCheckboxClicked,
    ...useResourceLink({ space }),
    ...useResourceViewDrag({
      selectedIds,
      resources,
      emit,
      isDragEnabled,
      isDropEnabled,
      isResourceDisabled
    }),
    ...useResourceViewContextMenu({ isResourceDisabled, isResourceSelected, emit }),
    ...useResourceViewSelection({ resources, disabledResources, selectedIds, emit })
  }
}
