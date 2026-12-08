import { effectScope } from 'vue'
import type { Language } from 'vue3-gettext'
import type { Action, ActionOptions, KeyboardActions, Message } from '@opencloud-eu/web-pkg'
import { isMacOs, Key, Modifier, useKeyboardActions, useMessages } from '@opencloud-eu/web-pkg'

// messages offering an undo close after this time (in seconds), the undo shortcut is removed along with them
export const undoMessageTimeout = 7

export type UndoMessageOptions = Pick<Message, 'timeout' | 'actions' | 'actionOptions'>

type UndoActionOptions = ActionOptions & { callback?: () => void }

interface UndoShortcut {
  id: string
  operationId: number
  remove: () => void
}

// Ctrl+Z only undoes the latest operation, no matter if it was a deletion or a move. Kept at module level
// because there must only be one undo shortcut for the app.
let operationCount = 0
let latestNotifiedOperationId = 0
let undoShortcuts: UndoShortcut[] = []

// the shortcut must live as long as its message, not as long as the component that started the operation
let undoKeyboardActions: KeyboardActions
function getUndoKeyboardActions() {
  if (!undoKeyboardActions) {
    undoKeyboardActions = effectScope(true).run(() => useKeyboardActions())
  }
  return undoKeyboardActions
}

function removeUndoShortcuts(predicate: (shortcut: UndoShortcut) => boolean) {
  undoShortcuts.filter(predicate).forEach(({ remove }) => remove())
  undoShortcuts = undoShortcuts.filter((shortcut) => !predicate(shortcut))
}

/**
 * Marks the given operation as the latest one and drops the shortcuts of all earlier ones.
 * Returns false for an earlier operation that finishes late, it must not get a shortcut.
 */
function claimLatestOperation(operationId: number) {
  if (operationId < latestNotifiedOperationId) {
    return false
  }
  latestNotifiedOperationId = operationId
  removeUndoShortcuts((shortcut) => shortcut.operationId !== operationId)
  return true
}

export function getUndoShortcutLabel($gettext: Language['$gettext']) {
  if (isMacOs()) {
    return $gettext('⌘ + Z')
  }
  return $gettext('Ctrl + Z')
}

export function useUndoMessage() {
  const { removeMessage } = useMessages()

  function createUndoOperationId() {
    return ++operationCount
  }

  function bindUndoShortcut(operationId: number, onUndo: () => Promise<void> | void) {
    const { bindKeyAction, removeKeyAction } = getUndoKeyboardActions()
    const id = bindKeyAction({ primary: Key.Z, modifier: Modifier.Ctrl }, () => {
      removeShortcut()
      return onUndo()
    })
    undoShortcuts.push({ id, operationId, remove: () => removeKeyAction(id) })

    function removeShortcut() {
      removeUndoShortcuts((shortcut) => shortcut.id === id)
    }

    setTimeout(removeShortcut, undoMessageTimeout * 1000)
    return removeShortcut
  }

  /**
   * Shows a message with the given undo action via `showMessage`, which gets the undo related message options.
   * Ctrl+Z triggers the undo as well, as long as the operation is the latest one and the undo is available.
   * One operation can show several undo messages (e.g. one per space), Ctrl+Z then undoes all of them.
   * Clicking the undo, using the shortcut or the message timeout removes the shortcut again.
   */
  function showUndoMessage<T extends UndoActionOptions>({
    operationId,
    undoAvailable,
    undoAction,
    actionOptions,
    showMessage
  }: {
    operationId: number
    undoAvailable: boolean
    undoAction: Action<T>
    actionOptions: T
    showMessage: (options: UndoMessageOptions) => Message
  }) {
    let removeShortcut = () => {}
    if (claimLatestOperation(operationId) && undoAvailable) {
      removeShortcut = bindUndoShortcut(operationId, () =>
        undoAction.handler({
          ...actionOptions,
          callback: () => {
            removeMessage(message)
          }
        })
      )
    }

    const message = showMessage({
      timeout: undoMessageTimeout,
      actions: [undoAction],
      actionOptions: {
        ...actionOptions,
        callback: () => {
          removeMessage(message)
          removeShortcut()
        }
      }
    })
    return message
  }

  /**
   * Finishes an operation that can't be undone, it still drops the undo shortcuts of all earlier operations.
   */
  function finishOperationWithoutUndo(operationId: number) {
    claimLatestOperation(operationId)
  }

  return { createUndoOperationId, showUndoMessage, finishOperationWithoutUndo }
}
