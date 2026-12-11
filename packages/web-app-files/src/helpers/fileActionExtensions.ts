import {
  ActionExtension,
  ExtensionRegistry,
  FileAction,
  FileActionOptions
} from '@opencloud-eu/web-pkg'
import { contextActionsExtensionPoint } from '../extensionPoints'

/**
 * A file action as registered for the context menu. Looking it up at use time respects actions the
 * admin disabled, and works where the action's composables can't run (no setup context).
 */
export function getRegisteredFileAction(
  extensionRegistry: ExtensionRegistry,
  id: string
): FileAction | undefined {
  return extensionRegistry
    .requestExtensions<ActionExtension>(contextActionsExtensionPoint)
    .find((extension) => extension.id === id)?.action as FileAction
}

/** whether the action is offered and enabled for the options, false without an action */
export function canRunFileAction(action: FileAction | undefined, options: FileActionOptions) {
  return !!action && action.isVisible(options) && !action.isDisabled?.(options)
}
