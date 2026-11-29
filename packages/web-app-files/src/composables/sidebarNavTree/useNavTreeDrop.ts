import { inject, InjectionKey, provide, ref, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { useEventListener } from '@vueuse/core'
import { dirname, HttpError, Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  DragDropContext,
  DragDropTarget,
  FileActionOptions,
  getVaultClaim,
  useExtensionRegistry,
  useResourcesStore,
  useRouteName,
  useSpacesStore,
  useUserStore
} from '@opencloud-eu/web-pkg'
import { moveFileActionExtensionId } from '../extensions/useFileActions'
import { useResourcesMove } from '../resourcesMove'
import { getRegisteredFileAction } from '../../helpers/fileActionExtensions'
import { getNavTreeNodeKey } from '../../helpers/sidebarNavTree'
import {
  canAutoExpand,
  getNavTreeDraggedResources,
  getNavTreeDropRefusal,
  getNavTreeDropRefusalMessage,
  NavTreeDropRefusal
} from '../../helpers/sidebarNavTreeDrop'
import { useSidebarNavTreeStore } from '../piniaStores'
import { useNavTreeLoader } from './useNavTreeLoader'

/** a folder of the sidebar nav tree, or the root of a space when the resource is the space */
export interface NavTreeDropTarget {
  space: SpaceResource
  resource: Resource
}

interface DropEvaluation {
  /** the dragged resources, null for drags the tree doesn't accept */
  resources: Resource[] | null
  refusal: NavTreeDropRefusal | null
}

/**
 * Drops of resources onto folders of the sidebar nav tree, or the roots of spaces: dropping moves
 * them there. See getNavTreeDraggedResources for the drags that count. Created once per tree, the
 * nodes get their drop targets from it.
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
  const { refreshFolder } = useNavTreeLoader()

  // isAllowed and notAllowedMessage evaluate the same dragover
  let lastEvaluation: { event: DragEvent; target: NavTreeDropTarget; result: DropEvaluation }

  /** the resources of a drag the trees accept, see getNavTreeDraggedResources */
  function getDraggedResources(event: DragEvent) {
    return getNavTreeDraggedResources({
      event,
      draggedResources: resourcesStore.draggedResources,
      currentSpace: spacesStore.currentSpace,
      routeName: unref(routeName)
    })
  }

  function evaluate(event: DragEvent, target: NavTreeDropTarget): DropEvaluation {
    if (lastEvaluation?.event === event && lastEvaluation.target === target) {
      return lastEvaluation.result
    }
    const resources = getDraggedResources(event)
    const result = { resources, refusal: resources ? getRefusal(resources, target) : null }
    lastEvaluation = { event, target, result }
    return result
  }

  function getRefusal(
    resources: Resource[],
    { space: targetSpace, resource: targetFolder }: NavTreeDropTarget
  ) {
    // looked up like the trash drop does, so a move action disabled by the admin disables the drop.
    // it decides about each resource itself, like for the resources of favorites or search results
    const moveAction = getRegisteredFileAction(extensionRegistry, moveFileActionExtensionId)
    const options: FileActionOptions = { space: null, resources }
    const areMovable =
      !!moveAction && moveAction.isVisible(options) && !moveAction.isDisabled?.(options)

    // the move action only knows the vaults of resources out of a resource view, the folders of
    // the trees don't tell. resources of another space get refused before.
    const isVaultInvolved = [targetFolder, ...resources].some(({ path }) => {
      return !!getVaultClaim(extensionRegistry, targetSpace, path)
    })

    return getNavTreeDropRefusal({
      resources,
      areMovable,
      targetSpace,
      targetFolder,
      isVaultInvolved,
      canUploadIntoTarget: targetFolder.canUpload?.({ user: userStore.user }) === true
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

  async function drop(event: DragEvent, target: NavTreeDropTarget, context: DragDropContext = {}) {
    const { resources, refusal } = evaluate(event, target)
    if (!resources || refusal) {
      return
    }
    // the drag state gets reset when the drag ends, the move updates the tree
    await moveResources({
      resources: [...resources],
      targetSpace: target.space,
      targetFolder: target.resource,
      // moved folders show up in the target, the target can't be collapsed then. the transfer
      // sync expands it, once it forgot the old paths of the moved folders
      onMoved: (successful) => {
        if (!successful.some(({ isFolder }) => isFolder)) {
          return
        }
        if (context.expand) {
          context.expand()
          return
        }
        const key = getNavTreeNodeKey(target.space.id, target.resource.path)
        navTreeStore.requestExpandAfterTransfer(key)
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
      }
    }
  }

  /** whether the folder expands while the drag rests on it, see canAutoExpand */
  function canExpandOnDragOver(event: DragEvent, target: NavTreeDropTarget) {
    const { resources, refusal } = evaluate(event, target)
    return !!resources && canAutoExpand(refusal)
  }

  return { getDropTarget, canExpandOnDragOver, getDraggedResources }
}

interface NavTreeDropContext extends ReturnType<typeof useNavTreeDrop> {
  /** announces a drop hint, the tree has one announcer for all its nodes */
  announce: (message: string) => void
}

const navTreeDropKey: InjectionKey<NavTreeDropContext> = Symbol('navTreeDrop')

/** provides the drops of a tree to its nodes, returns the hint to announce */
export function provideNavTreeDrop() {
  const announcement = ref('')

  function announce(message: string) {
    // a node clearing its hint must not clear the one of the node the drag moved to
    if (message) {
      announcement.value = message
    }
  }

  useEventListener(document, 'dragend', () => {
    announcement.value = ''
  })
  provide(navTreeDropKey, { ...useNavTreeDrop(), announce })

  return { announcement }
}

export function useNavTreeDropContext() {
  return inject(navTreeDropKey)
}
