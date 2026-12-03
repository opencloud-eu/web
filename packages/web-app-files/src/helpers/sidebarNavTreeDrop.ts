import {
  dirname,
  isPersonalSpaceResource,
  isProjectSpaceResource,
  Resource,
  SpaceResource
} from '@opencloud-eu/web-client'
import type { Language } from 'vue3-gettext'
import { isResourceDrag, locationSpacesGeneric } from '@opencloud-eu/web-pkg'
import { isPathAtOrBelow, normalizePath } from './path'

// views that list resources of several folders and spaces
const commonSourceRouteNames: (string | symbol)[] = [
  'files-common-favorites',
  'files-common-search'
]

/** marks drags of folders out of the sidebar nav trees */
export const navTreeDragDataType = 'application/x-opencloud-nav-tree-folders'

export function isNavTreeDrag(event: DragEvent) {
  return (event.dataTransfer?.types || []).includes(navTreeDragDataType)
}

/**
 * The resources of a drag the sidebar nav trees accept: folders dragged out of the trees, and
 * resources dragged out of the folder view of a personal or project space, out of the favorites or
 * out of search results. A drag out of a view happens on the current page, so the open view is its
 * source. Other views with draggable resources, like shares, the trash or public links, are no
 * sources.
 */
export function getNavTreeDraggedResources({
  event,
  draggedResources,
  currentSpace,
  routeName
}: {
  event: DragEvent
  draggedResources: Resource[]
  currentSpace: SpaceResource | undefined
  routeName: string | symbol | undefined
}): Resource[] | null {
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
  const isFolderViewOfSpace =
    routeName === locationSpacesGeneric.name &&
    (isPersonalSpaceResource(currentSpace) || isProjectSpaceResource(currentSpace))
  if (!isFolderViewOfSpace && !commonSourceRouteNames.includes(routeName)) {
    return null
  }
  return draggedResources
}

/** why resources can't be dropped onto a folder of the sidebar nav tree */
export type NavTreeDropRefusal =
  | 'notMovable'
  | 'otherSpace'
  | 'intoItself'
  | 'sameFolder'
  | 'noPermission'
  /** the permissions of the target aren't known yet, e.g. of a project space nobody opened */
  | 'permissionsPending'

/**
 * Decides whether dragged resources can be moved into a folder of the sidebar nav tree. Cheap and
 * synchronous, it runs on every dragover. Returns the reason for refusing the drop, if any.
 */
export function getNavTreeDropRefusal({
  resources,
  areMovable,
  targetSpace,
  targetFolder,
  canUploadIntoTarget
}: {
  /** the dragged resources, possibly of different folders and spaces */
  resources: Resource[]
  /** whether the move action allows moving the resources */
  areMovable: boolean
  targetSpace: SpaceResource
  targetFolder: Resource
  /** null while the permissions of the target aren't known */
  canUploadIntoTarget: boolean | null
}): NavTreeDropRefusal | null {
  if (!areMovable) {
    return 'notMovable'
  }
  // moves into another space become copies. resources carry the id of the space they're stored in
  // as storage id, like the location picker uses it.
  if (resources.some(({ storageId }) => storageId !== targetSpace.id)) {
    return 'otherSpace'
  }

  const targetPath = normalizePath(targetFolder.path)
  const isIntoItself = resources.some(({ path }) => isPathAtOrBelow(targetPath, path))
  if (isIntoItself) {
    return 'intoItself'
  }
  if (resources.every(({ path }) => normalizePath(dirname(path)) === targetPath)) {
    return 'sameFolder'
  }
  if (canUploadIntoTarget === null) {
    return 'permissionsPending'
  }
  if (!canUploadIntoTarget) {
    return 'noPermission'
  }
  return null
}

export function getNavTreeDropRefusalMessage(
  refusal: NavTreeDropRefusal,
  $gettext: Language['$gettext']
) {
  const messages: Record<NavTreeDropRefusal, () => string> = {
    notMovable: () => $gettext("One or more items can't be moved"),
    otherSpace: () => $gettext("Items can't be moved to another space"),
    intoItself: () => $gettext("A folder can't be moved into itself"),
    sameFolder: () => $gettext('The items are already in this folder'),
    noPermission: () => $gettext("You don't have permission to move items here"),
    // no hint while they're loading
    permissionsPending: () => ''
  }
  return messages[refusal]()
}

/**
 * Whether a folder expands while a drag rests on it: when the drop is allowed, or only refused
 * because the items already are in the folder, as they can still be dropped into a subfolder, or
 * because its permissions are still loading, the folders below know theirs. For every other reason
 * nothing below could accept them either.
 */
export function canAutoExpand(refusal: NavTreeDropRefusal | null) {
  return refusal === null || refusal === 'sameFolder' || refusal === 'permissionsPending'
}
