import { unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import {
  dirname,
  HttpError,
  isPersonalSpaceResource,
  isProjectSpaceResource,
  isShareSpaceResource,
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
  isLocationCommonActive,
  useResourcesStore,
  useRouteName,
  useRouter,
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
import { NavTreeNode } from '../../helpers/sidebarNavTree'
import { useNavTreeLoader } from './useNavTreeLoader'

interface DropEvaluation {
  /** the dragged resources to move, none for files or folders of the operating system to upload */
  resources?: Resource[]
  /** the space all dragged resources are in, if they come out of the folder view of a space */
  sourceSpace?: SpaceResource
  refusal: NavTreeDropRefusal | null
}

/**
 * Drops onto folders of the sidebar nav tree, or the roots of spaces: dropping resources moves
 * them there (see getDraggedResources for the drags that count), dropping files or folders of the
 * operating system uploads them there. Created once per tree, the nodes get their drop targets
 * from it. The Personal nav item uses it for the root of the personal space, the Spaces nav item
 * the drags it accepts to decide about expanding.
 */
export function useNavTreeDrop() {
  const { $gettext } = useGettext()
  const resourcesStore = useResourcesStore()
  const spacesStore = useSpacesStore()
  const userStore = useUserStore()
  const uppyService = useService<UppyService>('$uppyService')
  const router = useRouter()
  const routeName = useRouteName()
  const extensionRegistry = useExtensionRegistry()
  const { moveResources } = useResourcesMove()
  const { refreshFolder, loadSpacePermissions } = useNavTreeLoader()

  // once per space, a failed request gets retried by loading the root, e.g. collapsing and expanding
  // it. reloaded spaces are new objects without permissions (e.g. after the Spaces overview), they
  // get requested again.
  const requestedPermissions = new WeakSet<SpaceResource>()

  /**
   * The resources of a drag the trees accept: folders dragged out of the trees, and resources
   * dragged out of the folder view of a personal, project or share space, out of the favorites or
   * out of search results. A drag out of a view happens on the current page, so the open view is
   * its source. Other views with draggable resources, like the trash or public links, are no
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
      (isPersonalSpaceResource(currentSpace) ||
        isProjectSpaceResource(currentSpace) ||
        isShareSpaceResource(currentSpace))
    if (
      !isFolderViewOfSpace &&
      !isLocationCommonActive(router, 'files-common-favorites', 'files-common-search')
    ) {
      return null
    }
    return draggedResources
  }

  // the paths of resources of a share are relative to the share, not to the space they're stored in
  function getSourceSpace(event: DragEvent) {
    if (isNavTreeDrag(event) || unref(routeName) !== locationSpacesGeneric.name) {
      return undefined
    }
    return spacesStore.currentSpace
  }

  /** null for drags the trees ignore */
  function evaluate(event: DragEvent, target: NavTreeNode): DropEvaluation | null {
    // drags inside the app never count as files of the operating system
    const resources = getDraggedResources(event)
    let result: DropEvaluation | null = null
    if (resources) {
      const sourceSpace = getSourceSpace(event)
      result = { resources, sourceSpace, refusal: getMoveRefusal(resources, sourceSpace, target) }
    } else if (isOsFileDrag(event)) {
      result = { refusal: getUploadRefusal(target) }
    }
    if (result?.refusal === 'permissionsPending') {
      requestPermissions(target.space)
    }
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
   * favorites, or after the spaces got reloaded. a drag onto it asks for them.
   */
  function canUploadInto({ resource }: NavTreeNode) {
    if (isProjectSpaceResource(resource) && resource.graphPermissions === undefined) {
      return null
    }
    return resource.canUpload?.({ user: userStore.user }) === true
  }

  function getUploadRefusal(target: NavTreeNode): NavTreeDropRefusal | null {
    const canUpload = canUploadInto(target)
    if (canUpload === null) {
      return 'permissionsPending'
    }
    return canUpload ? null : 'noUploadPermission'
  }

  function getMoveRefusal(
    resources: Resource[],
    sourceSpace: SpaceResource | undefined,
    target: NavTreeNode
  ) {
    const { space: targetSpace, resource: targetFolder } = target
    // looked up like the trash drop does, so a move action disabled by the admin disables the drop.
    // it decides about each resource itself, like for the resources of favorites or search results
    const moveAction = getRegisteredFileAction(extensionRegistry, moveFileActionExtensionId)
    const areMovable = canRunFileAction(moveAction, { space: null, resources })

    return getNavTreeDropRefusal({
      resources,
      sourceSpace,
      areMovable,
      targetSpace,
      targetFolder,
      canUploadIntoTarget: canUploadInto(target)
    })
  }

  // the target got moved, renamed or deleted elsewhere, its parent knows. other failures (e.g. a
  // network error or a locked file) leave the tree alone.
  function onMoveFailed({ space, resource }: NavTreeNode, errors: unknown[]) {
    const statusCodes = errors.map((error) =>
      error instanceof HttpError ? error.statusCode : null
    )
    if (statusCodes.some((statusCode) => [404, 409].includes(statusCode))) {
      refreshFolder(space, dirname(resource.path))
    }
  }

  // only gets called for allowed drops
  function drop(event: DragEvent, target: NavTreeNode, context: DragDropContext = {}) {
    const { resources, sourceSpace } = evaluate(event, target)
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
    return move(resources, sourceSpace, target, context)
  }

  async function move(
    resources: Resource[],
    sourceSpace: SpaceResource | undefined,
    target: NavTreeNode,
    context: DragDropContext
  ) {
    // the drag state gets reset when the drag ends, the move updates the tree
    await moveResources({
      resources: [...resources],
      sourceSpace,
      targetSpace: target.space,
      targetFolder: target.resource,
      // moved folders show up in the target, the target can't stay collapsed then. the tree follows
      // the transfer before this gets called.
      onMoved: (successful) => {
        if (successful.some(({ isFolder }) => isFolder)) {
          context.expand?.()
        }
      },
      onFailed: (failed) => {
        onMoveFailed(
          target,
          failed.map(({ error }) => error)
        )
      }
    })
  }

  function getDropTarget(target: NavTreeNode): DragDropTarget {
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
