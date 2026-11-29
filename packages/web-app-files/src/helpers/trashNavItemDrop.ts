import type { Language } from 'vue3-gettext'
import {
  AppNavigationItemDrop,
  FileActionOptions,
  isResourceDrag,
  useExtensionRegistry,
  useResourcesStore
} from '@opencloud-eu/web-pkg'
import { getRegisteredFileAction } from './fileActionExtensions'
import { isNavTreeDrag } from './sidebarNavTreeDrop'
import { deleteFileActionExtensionId } from '../composables/extensions/useFileActions'

/**
 * Lets resources dragged out of a resource view or a sidebar folder tree be dropped onto the trash
 * navigation item.
 * The drop deletes them via the delete file action, which also decides whether a drop is allowed.
 */
export function createTrashNavItemDrop({
  $gettext
}: {
  $gettext: Language['$gettext']
}): AppNavigationItemDrop {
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
    const deleteAction = getDeleteAction()
    if (!options || !deleteAction) {
      return false
    }
    return deleteAction.isVisible(options) && !deleteAction.isDisabled?.(options)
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
