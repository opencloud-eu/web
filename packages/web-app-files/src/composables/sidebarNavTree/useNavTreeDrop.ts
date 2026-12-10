import { inject, InjectionKey, provide, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { useEventListener } from '@vueuse/core'
import {
  dirname,
  HttpError,
  isPersonalSpaceResource,
  isProjectSpaceResource,
  Resource,
  SpaceResource
} from '@opencloud-eu/web-client'
import type { DragDropContext, DragDropTarget } from '@opencloud-eu/design-system/composables'
import {
  FileActionOptions,
  isResourceDrag,
  locationSpacesGeneric,
  useExtensionRegistry,
  useResourcesStore,
  useRouteName,
  useSpacesStore,
  useUserStore
} from '@opencloud-eu/web-pkg'
import { moveFileActionExtensionId } from '../extensions/useFileActions'
import { useResourcesMove } from '../resourcesMove'
import { getRegisteredFileAction } from '../../helpers/fileActionExtensions'
import {
  getNavTreeDropRefusal,
  getNavTreeDropRefusalMessage,
  isNavTreeDrag,
  NavTreeDropRefusal
} from '../../helpers/sidebarNavTreeDrop'
import { useSidebarNavTreeStore } from '../piniaStores'
import { useNavTreeLoader } from './useNavTreeLoader'

/** a folder of the sidebar nav tree, or the root of a space when the resource is the space */
export interface NavTreeDropTarget {
  space: SpaceResource
  resource: Resource
}

// views that list resources of several folders and spaces
const commonSourceRouteNames: (string | symbol)[] = [
  'files-common-favorites',
  'files-common-search'
]

interface DropEvaluation {
  /** the dragged resources, null for drags the tree doesn't accept */
  resources: Resource[] | null
  refusal: NavTreeDropRefusal | null
}

/**
 * Drops of resources onto folders of the sidebar nav tree, or the roots of spaces: dropping moves
 * them there. See getDraggedResources for the drags that count. Created once per tree, the nodes
 * get their drop targets from it. The Personal nav item uses it for the root of the personal space,
 * the Spaces nav item to decide about expanding.
 */
export function useNavTreeDrop() {
  const { $gettext } = useGettext()
  const resourcesStore = useResourcesStore()
  const spacesStore = useSpacesStore()
  const userStore = useUserStore()
  const routeName = useRouteName()
  const extensionRegistry = useExtensionRegistry()
  const { moveResources } = useResourcesMove()
  const navTreeStore = useSidebarNavTreeStore()
  const { refreshFolder, loadSpacePermissions } = useNavTreeLoader()

  // isAllowed, notAllowedMessage, expandsOnDragOver and the drop evaluate the same drag event
  let lastEvaluation: { event: DragEvent; target: NavTreeDropTarget; result: DropEvaluation }
  // once per drag, a failed request gets retried with the next one
  const requestedPermissions = new Set<string>()
  useEventListener(document, 'dragstart', () => requestedPermissions.clear())

  /**
   * The resources of a drag the trees accept: folders dragged out of the trees, and resources
   * dragged out of the folder view of a personal or project space, out of the favorites or out of
   * search results. A drag out of a view happens on the current page, so the open view is its
   * source. Other views with draggable resources, like shares, the trash or public links, are no
   * sources.
   */
  function getDraggedResources(event: DragEvent): Resource[] | null {
    const { draggedResources } = resourcesStore
    if (!draggedResources.length) {
      return null
    }
    // the trees only list folders of personal and project spaces
    if (isNavTreeDrag(event)) {
      return draggedResources
    }
    if (!isResourceDrag(event)) {
      return null
    }
    const currentSpace = spacesStore.currentSpace
    const isFolderViewOfSpace =
      unref(routeName) === locationSpacesGeneric.name &&
      (isPersonalSpaceResource(currentSpace) || isProjectSpaceResource(currentSpace))
    if (!isFolderViewOfSpace && !commonSourceRouteNames.includes(unref(routeName))) {
      return null
    }
    return draggedResources
  }

  function evaluate(event: DragEvent, target: NavTreeDropTarget): DropEvaluation {
    if (lastEvaluation?.event === event && lastEvaluation.target === target) {
      return lastEvaluation.result
    }
    const resources = getDraggedResources(event)
    const result = { resources, refusal: resources ? getRefusal(resources, target) : null }
    if (result.refusal === 'permissionsPending') {
      requestPermissions(target.space)
    }
    lastEvaluation = { event, target, result }
    return result
  }

  // the root of a project space only knows whether resources can be dropped into it once the
  // permissions of the space got loaded, e.g. not yet after a fresh load into the favorites
  function arePermissionsUnknown({ resource }: NavTreeDropTarget) {
    return isProjectSpaceResource(resource) && resource.graphPermissions === undefined
  }

  // a drag onto such a root asks for them
  function requestPermissions(space: SpaceResource) {
    if (requestedPermissions.has(space.id)) {
      return
    }
    requestedPermissions.add(space.id)
    loadSpacePermissions(space)
  }

  function getRefusal(resources: Resource[], target: NavTreeDropTarget) {
    const { space: targetSpace, resource: targetFolder } = target
    // looked up like the trash drop does, so a move action disabled by the admin disables the drop.
    // it decides about each resource itself, like for the resources of favorites or search results
    const moveAction = getRegisteredFileAction(extensionRegistry, moveFileActionExtensionId)
    const options: FileActionOptions = { space: null, resources }
    const areMovable =
      !!moveAction && moveAction.isVisible(options) && !moveAction.isDisabled?.(options)

    return getNavTreeDropRefusal({
      resources,
      areMovable,
      targetSpace,
      targetFolder,
      canUploadIntoTarget: arePermissionsUnknown(target)
        ? null
        : targetFolder.canUpload?.({ user: userStore.user }) === true
    })
  }

  // the target got moved, renamed or deleted elsewhere, its parent knows. other failures (e.g. a
  // network error or a locked file) leave the tree alone.
  function onMoveFailed(
    { space, resource }: NavTreeDropTarget,
    errors: unknown[],
    started: boolean
  ) {
    const statusCodes = errors.map((error) =>
      error instanceof HttpError ? error.statusCode : null
    )
    // the move didn't start, the target is gone, e.g. deleted by someone else
    if (!started && statusCodes.includes(404)) {
      navTreeStore.removeFolder(space.id, resource.path)
    }
    if (statusCodes.some((statusCode) => [404, 409].includes(statusCode))) {
      refreshFolder(space, dirname(resource.path))
    }
  }

  // only gets called for allowed drops, isAllowed evaluated the drop event already
  async function drop(event: DragEvent, target: NavTreeDropTarget, context: DragDropContext = {}) {
    const { resources } = evaluate(event, target)
    // the drag state gets reset when the drag ends, the move updates the tree
    await moveResources({
      resources: [...resources],
      targetSpace: target.space,
      targetFolder: target.resource,
      // moved folders show up in the target, the target can't stay collapsed then. the tree forgot
      // their old paths already, it follows the transfer before this gets called.
      onMoved: (successful) => {
        if (successful.some(({ isFolder }) => isFolder)) {
          context.expand?.()
        }
      },
      onFailed: (failed, { started }) => {
        onMoveFailed(
          target,
          failed.map(({ error }) => error),
          started
        )
      }
    })
  }

  function getDropTarget(target: NavTreeDropTarget): DragDropTarget {
    return {
      isAllowed: (event) => {
        const { resources, refusal } = evaluate(event, target)
        return !!resources && !refusal
      },
      handler: (event, context) => drop(event, target, context),
      notAllowedMessage: (event) => {
        const { refusal } = evaluate(event, target)
        return refusal ? getNavTreeDropRefusalMessage(refusal, $gettext) : ''
      },
      // when the drop is allowed, or only refused because the items already are in the folder, as
      // they can still be dropped into a subfolder, or because its permissions are still loading,
      // the folders below know theirs. for every other reason nothing below could accept them.
      expandsOnDragOver: (event) => {
        const { resources, refusal } = evaluate(event, target)
        if (!resources) {
          return false
        }
        return refusal === null || refusal === 'sameFolder' || refusal === 'permissionsPending'
      }
    }
  }

  return { getDropTarget, getDraggedResources }
}

const navTreeDropKey: InjectionKey<ReturnType<typeof useNavTreeDrop>> = Symbol('navTreeDrop')

/** provides the drops of a tree to its nodes */
export function provideNavTreeDrop() {
  provide(navTreeDropKey, useNavTreeDrop())
}

export function useNavTreeDropContext() {
  return inject(navTreeDropKey)
}
