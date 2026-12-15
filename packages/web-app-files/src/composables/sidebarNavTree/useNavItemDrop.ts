import { computed, ComputedRef } from 'vue'
import { useGettext } from 'vue3-gettext'
import {
  AppNavigationItemDrop,
  FileActionOptions,
  isOsFileDrag,
  isResourceDrag,
  useExtensionRegistry,
  useResourcesStore,
  useSpacesStore
} from '@opencloud-eu/web-pkg'
import { canRunFileAction, getRegisteredFileAction } from '../../helpers/fileActionExtensions'
import { isNavTreeDrag } from '../../helpers/sidebarNavTreeDrop'
import { deleteFileActionExtensionId } from '../extensions/useFileActions'
import { useNavTreeDrop } from './useNavTreeDrop'

/**
 * The Personal nav item is a drop target for the root of the personal space, the same as its
 * node would be, and expands while a drag that could go into it rests on it. The personal space
 * isn't known before the spaces got loaded, there is no drop target until then.
 */
export function usePersonalNavItemDrop(): ComputedRef<AppNavigationItemDrop | undefined> {
  const spacesStore = useSpacesStore()
  const { getDropTarget } = useNavTreeDrop()

  // one target, so the evaluation of a dragover gets reused
  return computed(() => {
    const space = spacesStore.personalSpace
    return space ? getDropTarget({ space, resource: space }) : undefined
  })
}

/**
 * The Spaces nav item is no drop target and shows no hint. It expands while a drag the trees accept
 * rests on it, so the spaces below it can take the drop.
 */
export function useSpacesNavItemDrop(): AppNavigationItemDrop {
  const { getDraggedResources } = useNavTreeDrop()

  function expandsOnDragOver(event: DragEvent) {
    return !!getDraggedResources(event) || isOsFileDrag(event)
  }

  return { isAllowed: () => false, handler: () => undefined, expandsOnDragOver }
}

/**
 * Lets resources dragged out of a resource view or a sidebar folder tree be dropped onto the trash
 * navigation item.
 * The drop deletes them via the delete file action, which also decides whether a drop is allowed.
 */
export function useTrashNavItemDrop(): AppNavigationItemDrop {
  const { $gettext } = useGettext()
  const resourcesStore = useResourcesStore()
  const extensionRegistry = useExtensionRegistry()

  // the registered action gets looked up at drop time, which respects actions disabled by the admin
  function getDeleteAction() {
    return getRegisteredFileAction(extensionRegistry, deleteFileActionExtensionId)
  }

  function getActionOptions(event: DragEvent): FileActionOptions {
    // external drags (like files from the operating system) are no resource drags
    const isAcceptedDrag = isResourceDrag(event) || isNavTreeDrag(event)
    if (!isAcceptedDrag || !resourcesStore.draggedResources.length) {
      return null
    }
    // the delete action resolves the space of each resource itself
    return { space: null, resources: resourcesStore.draggedResources }
  }

  function isAllowed(event: DragEvent) {
    const options = getActionOptions(event)
    return !!options && canRunFileAction(getDeleteAction(), options)
  }

  function handler(event: DragEvent) {
    getDeleteAction().handler(getActionOptions(event))
  }

  function notAllowedMessage(event: DragEvent) {
    if (!getActionOptions(event)) {
      return ''
    }
    return $gettext("One or more items can't be deleted")
  }

  return { isAllowed, handler, notAllowedMessage }
}
