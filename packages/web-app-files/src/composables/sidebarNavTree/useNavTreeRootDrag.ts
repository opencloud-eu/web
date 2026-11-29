import { computed, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { isProjectSpaceResource, Resource } from '@opencloud-eu/web-client'
import { AppNavigationItemDrop, useSpacesStore } from '@opencloud-eu/web-pkg'
import { getNavTreeDropRefusalMessage } from '../../helpers/sidebarNavTreeDrop'
import { useNavTreeDrop } from './useNavTreeDrop'

export interface NavTreeRootDrag {
  drop: AppNavigationItemDrop
  expandOnDragOver: (event: DragEvent) => boolean
}

/**
 * The Personal nav item is a drop target for the root of the personal space, the same as its
 * node would be, and expands while a drag that could go into it rests on it.
 */
export function usePersonalNavItemDrag(): NavTreeRootDrag {
  const spacesStore = useSpacesStore()
  const { getDropTarget, canExpandOnDragOver } = useNavTreeDrop()

  // the personal space isn't known before the spaces got loaded. one target object, so the
  // evaluation of a dragover gets reused
  const target = computed(() => {
    const space = spacesStore.personalSpace
    return space ? { space, resource: space } : undefined
  })
  const dropTarget = computed(() => unref(target) && getDropTarget(unref(target)))

  return {
    drop: {
      isAllowed: (event) => !!unref(dropTarget)?.isAllowed(event),
      handler: (event, context) => unref(dropTarget)?.handler(event, context),
      notAllowedMessage: (event) => unref(dropTarget)?.notAllowedMessage(event) || ''
    },
    expandOnDragOver: (event) => !!unref(target) && canExpandOnDragOver(event, unref(target))
  }
}

/**
 * The Spaces nav item is no drop target, but explains that items not all of one project space
 * can't go into it. It expands while a drag that could go into their space rests on it.
 */
export function useSpacesNavItemDrag(): NavTreeRootDrag {
  const { $gettext } = useGettext()
  const spacesStore = useSpacesStore()
  const { canExpandOnDragOver, getDraggedResources } = useNavTreeDrop()

  // items can only be moved within their space, so they all have to be of the same project space
  function getSourceProjectSpace(resources: Resource[]) {
    const spaceIds = new Set(resources.map(({ storageId }) => storageId))
    if (spaceIds.size !== 1) {
      return undefined
    }
    const space = spacesStore.spaces.find(({ id }) => spaceIds.has(id))
    return isProjectSpaceResource(space) ? space : undefined
  }

  function expandOnDragOver(event: DragEvent) {
    const source = getDraggedResources(event)
    const space = source && getSourceProjectSpace(source)
    if (!space) {
      return false
    }
    return canExpandOnDragOver(event, { space, resource: space })
  }

  function notAllowedMessage(event: DragEvent) {
    const source = getDraggedResources(event)
    if (!source || getSourceProjectSpace(source)) {
      return ''
    }
    return getNavTreeDropRefusalMessage('otherSpace', $gettext)
  }

  return {
    drop: { isAllowed: () => false, handler: () => undefined, notAllowedMessage },
    expandOnDragOver
  }
}
