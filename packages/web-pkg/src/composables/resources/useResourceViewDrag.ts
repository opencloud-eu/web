import { computed, Ref, ref, unref } from 'vue'
import { useResourcesStore } from '../piniaStores'
import { Resource } from '@opencloud-eu/web-client'
import { useResourceDragSource } from './useResourceDragSource'
import { appDragDataTypePrefix } from '@opencloud-eu/design-system/helpers'

/**
 * Data type that marks drags of resources out of a resource view, so drop targets can tell them
 * apart from other drags (like files from the operating system).
 */
export const resourceDragDataType = `${appDragDataTypePrefix}resources`

export function isResourceDrag(event: DragEvent) {
  return (event.dataTransfer?.types || []).includes(resourceDragDataType)
}

export const useResourceViewDrag = ({
  selectedIds,
  resources,
  emit,
  isDragEnabled = ref(true),
  isDropEnabled = ref(true),
  isResourceDisabled = () => false
}: {
  selectedIds: Ref<string[]>
  resources: Ref<Resource[]>
  emit: ReturnType<typeof defineEmits>
  /** Disabled resources can't be dragged, e.g. by the link a file being processed keeps. */
  isResourceDisabled?: (resource: Resource) => boolean
  /**
   * Whether resources can be dragged.
   */
  isDragEnabled?: Ref<boolean>
  /**
   * Whether resources are drop targets for resources dragged out of a resource view. Dragging
   * itself is not affected.
   */
  isDropEnabled?: Ref<boolean>
}) => {
  const resourcesStore = useResourcesStore()

  const { ghostElement, dragItem, startDrag } = useResourceDragSource()

  // the dragged resource and the selection it belongs to, for drop targets outside of the view
  function getDraggedResources(resource: Resource) {
    const selectedIdsSet = new Set(unref(selectedIds))
    return selectedIdsSet.has(resource.id)
      ? unref(resources).filter(({ id }) => selectedIdsSet.has(id))
      : [resource]
  }

  const dragStart = async (resource: Resource, event: DragEvent) => {
    // only the row or tile itself is a drag source. children that are draggable by default (like
    // images and links) start a native drag with their own data, which must never become a
    // resource drag. they get draggable="false", anything missed is cancelled here.
    if (
      !unref(isDragEnabled) ||
      event.target !== event.currentTarget ||
      isResourceDisabled(resource)
    ) {
      event.preventDefault()
      return
    }
    const dragStarted = startDrag(event, {
      item: resource,
      resources: getDraggedResources(resource),
      dataType: resourceDragDataType
    })
    if (!unref(selectedIds).includes(resource.id)) {
      resourcesStore.setSelection([resource.id])
      emit('update:selectedIds', [resource.id])
    }
    await dragStarted
  }

  const dragSelection = computed(() => {
    const selectedIdsSet = new Set(unref(selectedIds))
    const draggedId = unref(dragItem)?.id
    return unref(resources).filter(({ id }) => selectedIdsSet.has(id) && id !== draggedId)
  })

  const fileDropped = (resource: Resource, event: DragEvent) => {
    if (!unref(isDropEnabled) || !isResourceDrag(event)) {
      return
    }
    dragItem.value = null
    setDropStyling(resource, true, event)
    emit('fileDropped', resource.id)
  }

  const setDropStyling = (resource: Resource, leaving: boolean, event: DragEvent) => {
    if (!unref(isDropEnabled) || !isResourceDrag(event)) {
      return
    }
    if ((event.currentTarget as HTMLElement)?.contains(event.relatedTarget as HTMLElement)) {
      return
    }
    if (unref(selectedIds).includes(resource.id) || resource.type !== 'folder') {
      return
    }

    const el = document.querySelectorAll(`[data-item-id='${resource.id}']`)?.[0]
    if (!el) {
      return
    }

    const className = '!bg-role-secondary-container'
    leaving ? el.classList.remove(className) : el.classList.add(className)
  }

  return {
    ghostElement,
    dragItem,
    dragSelection,
    dragStart,
    fileDropped,
    setDropStyling
  }
}
