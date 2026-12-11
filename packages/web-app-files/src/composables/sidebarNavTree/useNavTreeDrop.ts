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
  hasDroppedFolders,
  isOsFileDrag,
  isResourceDrag,
  locationSpacesGeneric,
  UppyService,
  useExtensionRegistry,
  useResourcesStore,
  useRouteName,
  useService,
  useSpacesStore,
  useUserStore
} from '@opencloud-eu/web-pkg'
import { moveFileActionExtensionId } from '../extensions/useFileActions'
import { useResourcesMove } from '../resourcesMove'
import { canRunFileAction, getRegisteredFileAction } from '../../helpers/fileActionExtensions'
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
  /** the dragged resources to move, none for files or folders of the operating system to upload */
  resources?: Resource[]
  refusal: NavTreeDropRefusal | null
}

/**
 * Drops onto folders of the sidebar nav tree, or the roots of spaces: dropping resources moves
 * them there (see getDraggedResources for the drags that count), dropping files or folders of the
 * operating system uploads them there. Created once per tree, the nodes get their drop targets
 * from it. The Personal nav item uses it for the root of the personal space, the Spaces nav item
 * to decide about expanding.
 */
export function useNavTreeDrop() {
  const { $gettext } = useGettext()
  const resourcesStore = useResourcesStore()
  const spacesStore = useSpacesStore()
  const userStore = useUserStore()
  const uppyService = useService<UppyService>('$uppyService')
  const routeName = useRouteName()
  const extensionRegistry = useExtensionRegistry()
  const { moveResources } = useResourcesMove()
  const navTreeStore = useSidebarNavTreeStore()
  const { refreshFolder, loadSpacePermissions } = useNavTreeLoader()

  // isAllowed, notAllowedMessage, expandsOnDragOver and the drop evaluate the same drag event
  let lastEvaluation: {
    event: DragEvent
    target: NavTreeDropTarget
    result: DropEvaluation | null
  }
  // once per drag and space, a failed request gets retried with the next one. reloaded spaces are
  // new objects without permissions, they get requested again. drags of files of the operating
  // system start no drag on the page.
  let requestedPermissions = new WeakSet<SpaceResource>()
  useEventListener(document, 'dragstart', () => {
    requestedPermissions = new WeakSet()
  })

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

  /** null for drags the trees ignore */
  function evaluate(event: DragEvent, target: NavTreeDropTarget): DropEvaluation | null {
    if (lastEvaluation?.event === event && lastEvaluation.target === target) {
      return lastEvaluation.result
    }
    // drags inside the app never count as files of the operating system
    const resources = getDraggedResources(event)
    let result: DropEvaluation | null = null
    if (resources) {
      result = { resources, refusal: getMoveRefusal(resources, target) }
    } else if (isOsFileDrag(event)) {
      result = { refusal: getUploadRefusal(target) }
    }
    if (result?.refusal === 'permissionsPending') {
      requestPermissions(target.space)
    }
    lastEvaluation = { event, target, result }
    return result
  }

  // a drag onto a root without known permissions asks for them
  function requestPermissions(space: SpaceResource) {
    if (requestedPermissions.has(space)) {
      return
    }
    requestedPermissions.add(space)
    loadSpacePermissions(space)
  }

  /**
   * null while the permissions of the target aren't known: the root of a project space only knows
   * them once the permissions of the space got loaded, e.g. not yet after a fresh load into the
   * favorites
   */
  function canUploadInto({ resource }: NavTreeDropTarget) {
    if (isProjectSpaceResource(resource) && resource.graphPermissions === undefined) {
      return null
    }
    return resource.canUpload?.({ user: userStore.user }) === true
  }

  function getUploadRefusal(target: NavTreeDropTarget): NavTreeDropRefusal | null {
    const canUpload = canUploadInto(target)
    if (canUpload === null) {
      return 'permissionsPending'
    }
    return canUpload ? null : 'noUploadPermission'
  }

  function getMoveRefusal(resources: Resource[], target: NavTreeDropTarget) {
    const { space: targetSpace, resource: targetFolder } = target
    // looked up like the trash drop does, so a move action disabled by the admin disables the drop.
    // it decides about each resource itself, like for the resources of favorites or search results
    const moveAction = getRegisteredFileAction(extensionRegistry, moveFileActionExtensionId)
    const areMovable = canRunFileAction(moveAction, { space: null, resources })

    return getNavTreeDropRefusal({
      resources,
      areMovable,
      targetSpace,
      targetFolder,
      canUploadIntoTarget: canUploadInto(target)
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
  function drop(event: DragEvent, target: NavTreeDropTarget, context: DragDropContext = {}) {
    const { resources } = evaluate(event, target)
    if (!resources) {
      // right away, the dropped items can only be read while the drop event gets handled. the
      // upload pipeline of the files app takes it from there, the trees follow the upload.
      uppyService.uploadDroppedItems(event.dataTransfer, {
        space: target.space,
        folder: target.resource
      })
      // dropped folders show up in the target, like moved ones
      if (hasDroppedFolders(event.dataTransfer)) {
        context.expand?.()
      }
      return
    }
    return move(resources, target, context)
  }

  async function move(resources: Resource[], target: NavTreeDropTarget, context: DragDropContext) {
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
        const evaluation = evaluate(event, target)
        return !!evaluation && !evaluation.refusal
      },
      handler: (event, context) => drop(event, target, context),
      notAllowedMessage: (event) => {
        const refusal = evaluate(event, target)?.refusal
        return refusal ? getNavTreeDropRefusalMessage(refusal, $gettext) : ''
      },
      // when the drop is allowed, or only refused because the items already are in the folder, as
      // they can still be dropped into a subfolder, or because its permissions are still loading,
      // the folders below know theirs. for every other reason nothing below could accept them.
      expandsOnDragOver: (event) => {
        // undefined for drags the trees ignore
        const refusal = evaluate(event, target)?.refusal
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
