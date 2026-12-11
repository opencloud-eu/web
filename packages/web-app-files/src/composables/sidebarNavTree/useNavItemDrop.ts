import { computed, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { isProjectSpaceResource, Resource } from '@opencloud-eu/web-client'
import { AppNavigationItemDrop, isOsFileDrag, useSpacesStore } from '@opencloud-eu/web-pkg'
import { getNavTreeDropRefusalMessage } from '../../helpers/sidebarNavTreeDrop'
import { useNavTreeDrop } from './useNavTreeDrop'

/**
 * The Personal nav item is a drop target for the root of the personal space, the same as its
 * node would be, and expands while a drag that could go into it rests on it.
 */
export function usePersonalNavItemDrop(): AppNavigationItemDrop {
  const spacesStore = useSpacesStore()
  const { getDropTarget } = useNavTreeDrop()

  // the personal space isn't known before the spaces got loaded. one target, so the evaluation of a
  // dragover gets reused
  const dropTarget = computed(() => {
    const space = spacesStore.personalSpace
    return space ? getDropTarget({ space, resource: space }) : undefined
  })

  return {
    isAllowed: (event) => !!unref(dropTarget)?.isAllowed(event),
    handler: (event, context) => unref(dropTarget)?.handler(event, context),
    notAllowedMessage: (event) => unref(dropTarget)?.notAllowedMessage(event) || '',
    expandsOnDragOver: (event) => !!unref(dropTarget)?.expandsOnDragOver(event)
  }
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
