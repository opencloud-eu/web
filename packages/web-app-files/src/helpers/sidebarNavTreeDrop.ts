import { dirname, Resource, SpaceResource } from '@opencloud-eu/web-client'
import type { Language } from 'vue3-gettext'
import { appDragDataTypePrefix } from '@opencloud-eu/design-system/helpers'
import { canMoveBetweenSpaces } from '@opencloud-eu/web-pkg'
import { isPathAtOrBelow, normalizePath } from './path'

/** marks drags of folders out of the sidebar nav trees */
export const navTreeDragDataType = `${appDragDataTypePrefix}nav-tree-folders`

export function isNavTreeDrag(event: DragEvent) {
  return (event.dataTransfer?.types || []).includes(navTreeDragDataType)
}

/**
 * why resources or files of the operating system can't be dropped onto a folder of the sidebar
 * nav tree
 */
export type NavTreeDropRefusal =
  | 'notMovable'
  | 'otherSpace'
  | 'intoItself'
  | 'sameFolder'
  | 'noPermission'
  /** files of the operating system can't be uploaded into the target */
  | 'noUploadPermission'
  /** the permissions of the target aren't known yet, e.g. of a project space nobody opened */
  | 'permissionsPending'

/**
 * Decides whether dragged resources can be moved into a folder of the sidebar nav tree. Cheap and
 * synchronous, it runs on every dragover. Returns the reason for refusing the drop, if any.
 */
export function getNavTreeDropRefusal({
  resources,
  sourceSpace,
  areMovable,
  targetSpace,
  targetFolder,
  canUploadIntoTarget
}: {
  /** the dragged resources, possibly of different folders and spaces */
  resources: Resource[]
  /** the space of all resources, e.g. the open share they got dragged out of */
  sourceSpace?: SpaceResource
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
  // resources carry the id of the space they're stored in as storage id, like the location picker
  // uses it
  const getSpaceId = ({ storageId }: Resource) => sourceSpace?.id ?? storageId
  if (resources.some((resource) => !canMoveBetweenSpaces(getSpaceId(resource), targetSpace.id))) {
    return 'otherSpace'
  }

  const targetPath = normalizePath(targetFolder.path)
  const isInTargetSpace = (resource: Resource) => getSpaceId(resource) === targetSpace.id
  const isIntoItself = resources.some(
    (resource) => isInTargetSpace(resource) && isPathAtOrBelow(targetPath, resource.path)
  )
  if (isIntoItself) {
    return 'intoItself'
  }
  const isInTargetFolder = (resource: Resource) =>
    isInTargetSpace(resource) && normalizePath(dirname(resource.path)) === targetPath
  if (resources.every(isInTargetFolder)) {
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
    noUploadPermission: () => $gettext("You don't have permission to upload here"),
    // no hint while they're loading
    permissionsPending: () => ''
  }
  return messages[refusal]()
}
