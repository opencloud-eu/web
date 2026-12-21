import { unref } from 'vue'
import type { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { TransferType, type ResourceTransfer, type TransferData } from '@opencloud-eu/web-pkg'
import { useUndoMessage } from './useUndoMessage'
import { UndoMoveActionOptions, useFileActionsUndoMove } from './files/useFileActionsUndoMove'

/**
 * Shows the result message of a move, with an undo if the moved resources can be moved back.
 * Used by every way of moving resources (move action, cut and paste, drag and drop).
 */
export function useMoveResultMessage() {
  const { createUndoOperationId, showUndoMessage, finishOperationWithoutUndo } = useUndoMessage()
  const { actions: undoMoveActions } = useFileActionsUndoMove()

  /**
   * Must be called before the caller updates the view: the undo keeps copies of `originalResources`, the view
   * update can change them in the store.
   */
  function showMoveResultMessage({
    resourceTransfer,
    transferData,
    operationId,
    sourceSpace,
    targetSpace,
    targetFolder,
    originalResources,
    successful,
    failed
  }: {
    resourceTransfer: ResourceTransfer
    transferData: TransferData[]
    operationId: number
    sourceSpace: SpaceResource
    targetSpace: SpaceResource
    targetFolder: Resource
    originalResources: Resource[]
    successful: Resource[]
    failed: { resourceName: string; error: Error }[]
  }) {
    const effectiveTransferType = transferData[0].transferType
    if (!successful.length) {
      resourceTransfer.showResultMessage(failed, successful, effectiveTransferType)
      return
    }

    const undoAction = unref(undoMoveActions)[0]
    const undoOptions: UndoMoveActionOptions = {
      space: sourceSpace,
      targetSpace,
      targetFolder,
      movedResources: successful.map((moved) => ({
        moved,
        original: { ...originalResources.find(({ id }) => id === moved.id) }
      }))
    }
    // copies and replaced resources can't be restored by moving them back
    const undoAvailable =
      effectiveTransferType === TransferType.MOVE &&
      !transferData.some(({ overwrite }) => overwrite) &&
      undoAction.isVisible(undoOptions)

    if (!undoAvailable) {
      finishOperationWithoutUndo(operationId)
      resourceTransfer.showResultMessage(failed, successful, effectiveTransferType)
      return
    }

    // the undo belongs to the success message, so a partial success shows it next to the errors
    showUndoMessage({
      operationId,
      undoAvailable: true,
      undoAction,
      actionOptions: undoOptions,
      showMessage: (undoMessageOptions) =>
        resourceTransfer.showResultMessage(
          [],
          successful,
          effectiveTransferType,
          undoMessageOptions
        )
    })
    if (failed.length) {
      resourceTransfer.showResultMessage(failed, [], effectiveTransferType)
    }
  }

  return { createUndoOperationId, showMoveResultMessage }
}
