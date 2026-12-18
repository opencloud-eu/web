import { defineComponent, onUnmounted } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mock } from 'vitest-mock-extended'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  ActionExtension,
  FileAction,
  resourceDragDataType,
  useExtensionRegistry
} from '@opencloud-eu/web-pkg'
import { moveFileActionExtensionId } from '../../../src/composables/extensions/useFileActions'
import { useNavTreeSync } from '../../../src/composables/sidebarNavTree'

/** the personal space of the folders, see folder */
export const personalSpace = {
  id: 'space-1',
  driveType: 'personal',
  driveAlias: 'personal/admin',
  isOwner: () => true,
  getDriveAliasAndItem: ({ path }: Resource) => `personal/admin${path === '/' ? '' : path}`
} as unknown as SpaceResource

/** a folder of the space with the id space-1 */
export function folder(path: string, { canUpload = true } = {}) {
  return {
    id: `space-1!${path}`,
    storageId: 'space-1',
    fileId: `space-1!${path}`,
    name: path.split('/').pop(),
    path,
    isFolder: true,
    type: 'folder',
    canUpload: () => canUpload
  } as unknown as Resource
}

/** a move action that is offered and enabled for the resources if they are movable */
export function getMoveAction({ isMovable = true } = {}) {
  const action = mock<FileAction>({ isVisible: vi.fn(() => isMovable) })
  action.isDisabled = undefined
  return action
}

/**
 * Registers the move action for the context menu, where the drops of the sidebar nav trees look
 * it up, next to another action. Without an action, only the other one is registered.
 */
export function registerMoveAction(action: FileAction | null = getMoveAction()) {
  const moveExtension = { id: moveFileActionExtensionId, type: 'action', action } as ActionExtension
  vi.spyOn(useExtensionRegistry(), 'requestExtensions').mockReturnValue([
    mock<ActionExtension>({ id: 'other-action' }),
    ...(action ? [moveExtension] : [])
  ])
}

/** a drag event of the given data types, by default one of resources */
export function getDragEvent(types: string[] = [resourceDragDataType]) {
  return { dataTransfer: { types } } as unknown as DragEvent
}

/** follows own changes, transfers and uploads like the files app does, while it is mounted */
export const NavTreeSync = defineComponent({
  setup() {
    onUnmounted(useNavTreeSync().subscribe())
    return (): null => null
  }
})

/**
 * runs the refreshes of tree folders, they wait until the task that asked for them is done. flushes
 * first, so refreshes a watcher asks for get scheduled, and afterwards, so their loads finish.
 */
export async function runRefreshes() {
  await flushPromises()
  await new Promise((resolve) => setTimeout(resolve))
  await flushPromises()
}
