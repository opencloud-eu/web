import { mock } from 'vitest-mock-extended'
import { getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { Action, Message, useMessages } from '@opencloud-eu/web-pkg'
import { useUndoMessage } from '../../../../src/composables/actions/useUndoMessage'

type UndoOptions = { name: string; callback?: () => void }

describe('useUndoMessage', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  function pressCtrlZ() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))
  }

  function getInstance() {
    let instance: ReturnType<typeof useUndoMessage>
    const wrapper = getComposableWrapper(() => {
      instance = useUndoMessage()
    })
    return Object.assign(instance, { unmount: () => wrapper.unmount() })
  }

  function showUndoMessage(
    instance: ReturnType<typeof useUndoMessage>,
    {
      operationId = instance.createUndoOperationId(),
      undoAvailable = true,
      handler = vi.fn()
    }: {
      operationId?: number
      undoAvailable?: boolean
      handler?: Action<UndoOptions>['handler']
    } = {}
  ) {
    const undoAction = mock<Action<UndoOptions>>({ handler })
    const message = mock<Message>()
    const showMessage = vi.fn().mockReturnValue(message)
    instance.showUndoMessage({
      operationId,
      undoAvailable,
      undoAction,
      actionOptions: { name: 'options' },
      showMessage
    })
    return { undoAction, message, showMessage }
  }

  it('shows the message with the undo action and timeout', () => {
    const { undoAction, showMessage } = showUndoMessage(getInstance())

    expect(showMessage).toHaveBeenCalledWith({
      timeout: 7,
      actions: [undoAction],
      actionOptions: { name: 'options', callback: expect.any(Function) }
    })
  })

  it('removes the message and the shortcut when the undo is clicked', () => {
    const handler = vi.fn()
    const { message, showMessage } = showUndoMessage(getInstance(), { handler })

    showMessage.mock.calls[0][0].actionOptions.callback()
    pressCtrlZ()

    expect(useMessages().removeMessage).toHaveBeenCalledWith(message)
    expect(handler).not.toHaveBeenCalled()
  })

  it('undoes via Ctrl+Z once and removes the message', () => {
    const handler = vi.fn()
    const { message } = showUndoMessage(getInstance(), { handler })

    pressCtrlZ()
    pressCtrlZ()

    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith({ name: 'options', callback: expect.any(Function) })
    vi.mocked(handler).mock.calls[0][0].callback()
    expect(useMessages().removeMessage).toHaveBeenCalledWith(message)
  })

  it('keeps the shortcut after the component that showed the message unmounted', () => {
    const handler = vi.fn()
    const instance = getInstance()
    showUndoMessage(instance, { handler })

    instance.unmount()
    pressCtrlZ()

    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('removes the shortcut after the message timed out', () => {
    const handler = vi.fn()
    showUndoMessage(getInstance(), { handler })

    vi.advanceTimersByTime(7000)
    pressCtrlZ()

    expect(handler).not.toHaveBeenCalled()
  })

  it('binds no shortcut if the undo is not available', () => {
    const handler = vi.fn()
    showUndoMessage(getInstance(), { handler, undoAvailable: false })

    pressCtrlZ()

    expect(handler).not.toHaveBeenCalled()
  })

  it('only undoes the latest operation, also across composable instances', () => {
    const undoDeletion = vi.fn()
    const undoMove = vi.fn()

    showUndoMessage(getInstance(), { handler: undoDeletion })
    showUndoMessage(getInstance(), { handler: undoMove })
    pressCtrlZ()
    pressCtrlZ()

    expect(undoDeletion).not.toHaveBeenCalled()
    expect(undoMove).toHaveBeenCalledTimes(1)
  })

  it('undoes all messages of the latest operation', () => {
    const instance = getInstance()
    const operationId = instance.createUndoOperationId()
    const undoSpaceA = vi.fn()
    const undoSpaceB = vi.fn()

    showUndoMessage(instance, { operationId, handler: undoSpaceA })
    showUndoMessage(instance, { operationId, handler: undoSpaceB })
    pressCtrlZ()

    expect(undoSpaceA).toHaveBeenCalledTimes(1)
    expect(undoSpaceB).toHaveBeenCalledTimes(1)
  })

  it('does not undo an earlier operation of another instance if the latest one can not be undone', () => {
    const undoDeletion = vi.fn()
    showUndoMessage(getInstance(), { handler: undoDeletion })

    const move = getInstance()
    move.finishOperationWithoutUndo(move.createUndoOperationId())
    pressCtrlZ()

    expect(undoDeletion).not.toHaveBeenCalled()
  })

  it('does not bind a shortcut for an earlier operation that finishes after a later one', () => {
    const deletion = getInstance()
    const move = getInstance()
    const undoDeletion = vi.fn()
    const undoMove = vi.fn()
    const deletionId = deletion.createUndoOperationId()
    const moveId = move.createUndoOperationId()

    showUndoMessage(move, { operationId: moveId, handler: undoMove })
    showUndoMessage(deletion, { operationId: deletionId, handler: undoDeletion })
    pressCtrlZ()

    expect(undoDeletion).not.toHaveBeenCalled()
    expect(undoMove).toHaveBeenCalledTimes(1)
  })
})
