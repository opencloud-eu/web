import { ComponentPublicInstance, nextTick, ref, unref, useTemplateRef } from 'vue'
import { Resource } from '@opencloud-eu/web-client'
import { useResourcesStore } from '../piniaStores'
import ResourceGhostElement from '../../components/FilesList/ResourceGhostElement.vue'

/**
 * Starts drags of resources, e.g. out of a resource view or a folder tree: tells the drop targets
 * what gets dragged and shows the ghost element instead of the dragged element. The component
 * renders a `ResourceGhostElement` with the ref `ghostElement` while `dragItem` is set.
 */
export function useResourceDragSource() {
  const resourcesStore = useResourcesStore()

  const dragItem = ref<Resource>()
  const ghostElement =
    useTemplateRef<ComponentPublicInstance<typeof ResourceGhostElement>>('ghostElement')

  async function showGhostElement(item: Resource, event: DragEvent) {
    dragItem.value = item
    await nextTick()
    // the drag can end or the component can unmount before the ghost got rendered
    const el = unref(ghostElement)?.$el
    if (!el || unref(dragItem)?.id !== item.id) {
      return
    }
    el.ariaHidden = 'true'
    el.style.left = '-99999px'
    el.style.top = '-99999px'
    event.dataTransfer.setDragImage(el, 0, 0)
    event.dataTransfer.dropEffect = 'move'
    event.dataTransfer.effectAllowed = 'move'
  }

  function endDrag() {
    // removes the ghost element, it's only needed while dragging
    dragItem.value = null
    resourcesStore.setDraggedResources([])
  }

  /**
   * Has to be called synchronously in the dragstart event, the drag data can't be changed later.
   * The data type marks the drag, so drop targets can tell where it comes from.
   */
  function startDrag(
    event: DragEvent,
    { item, resources, dataType }: { item: Resource; resources: Resource[]; dataType: string }
  ) {
    event.dataTransfer.setData(dataType, resources.map(({ id }) => id).join())
    resourcesStore.setDraggedResources(resources)
    // dragend fires on the drag source, also after a drop or when the drag gets cancelled
    event.target?.addEventListener('dragend', endDrag, { once: true })
    return showGhostElement(item, event)
  }

  return { ghostElement, dragItem, startDrag }
}
