import { computed, ComputedRef } from 'vue'
import { useGettext } from 'vue3-gettext'
import { isProjectSpaceResource, Resource } from '@opencloud-eu/web-client'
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
import { getNavTreeDropRefusalMessage, isNavTreeDrag } from '../../helpers/sidebarNavTreeDrop'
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
 * The Spaces nav item is no drop target, but explains that items not all of one project space
 * can't go into it. It expands while a drag that could go into their space rests on it, or files
 * of the operating system, which could go into any space.
 */
export function useSpacesNavItemDrop(): AppNavigationItemDrop {
  const { $gettext } = useGettext()
  const spacesStore = useSpacesStore()
  const { getDropTarget, getDraggedResources } = useNavTreeDrop()

  // items can only be moved within their space, so they all have to be of the same project space
  function getSourceProjectSpace(resources: Resource[]) {
    const spaceIds = new Set(resources.map(({ storageId }) => storageId))
    if (spaceIds.size !== 1) {
      return undefined
    }
    const space = spacesStore.spaces.find(({ id }) => spaceIds.has(id))
    return isProjectSpaceResource(space) ? space : undefined
  }

  function expandsOnDragOver(event: DragEvent) {
    if (isOsFileDrag(event)) {
      return true
    }
    const source = getDraggedResources(event)
    const space = source && getSourceProjectSpace(source)
    if (!space) {
      return false
    }
    return getDropTarget({ space, resource: space }).expandsOnDragOver(event)
  }

  function notAllowedMessage(event: DragEvent) {
    const source = getDraggedResources(event)
    if (!source || getSourceProjectSpace(source)) {
      return ''
    }
    return getNavTreeDropRefusalMessage('otherSpace', $gettext)
  }

  return { isAllowed: () => false, handler: () => undefined, notAllowedMessage, expandsOnDragOver }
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
