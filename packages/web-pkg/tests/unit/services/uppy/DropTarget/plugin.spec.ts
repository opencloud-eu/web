import Uppy from '@uppy/core'
import { flushPromises } from '@vue/test-utils'
import { mock } from 'vitest-mock-extended'
import { UppyService } from '../../../../../src/services/uppy'
import DropTarget from '../../../../../src/services/uppy/DropTarget/plugin'

describe('DropTarget', () => {
  it.each(['dragenter', 'dragover'])(
    'accepts files of the operating system on %s, so they never reach outer listeners',
    (type) => {
      const { target, outerListener } = getWrapper()
      const event = getDragEvent(type, ['Files'])

      target.firstElementChild.dispatchEvent(event)

      expect(event.defaultPrevented).toBe(true)
      expect(outerListener).not.toHaveBeenCalled()
    }
  )
  it.each([
    { type: 'dragenter', types: ['application/x-opencloud-resources'] },
    { type: 'dragover', types: ['application/x-opencloud-nav-tree-folders'] },
    { type: 'dragover', types: ['application/x-opencloud-resources', 'Files'] },
    { type: 'dragenter', types: ['text/plain'] }
  ])('leaves other drags on $type to the elements inside ($types)', ({ type, types }) => {
    const { target, outerListener } = getWrapper()
    const event = getDragEvent(type, types)

    target.firstElementChild.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(false)
    expect(outerListener).toHaveBeenCalled()
  })
  it('uploads what gets dropped onto the target and tells about the drop', async () => {
    const { target, uppyService } = getWrapper()
    const dataTransfer = { types: ['Files'], items: [] } as unknown as DataTransfer
    const event = new Event('drop', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'dataTransfer', { value: dataTransfer })

    target.dispatchEvent(event)
    await flushPromises()

    expect(uppyService.uploadDroppedItems).toHaveBeenCalledExactlyOnceWith(dataTransfer)
    expect(uppyService.publish).toHaveBeenCalledWith('drop', event)
  })
  it('stops handling drags once removed', () => {
    const { uppy, target, outerListener } = getWrapper()
    uppy.removePlugin(uppy.getPlugin('DropTarget'))
    const event = getDragEvent('dragenter', ['Files'])

    target.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(false)
    expect(outerListener).toHaveBeenCalled()
  })
})

function getDragEvent(type: string, types: string[]) {
  const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent
  Object.defineProperty(event, 'dataTransfer', { value: { types } })
  return event
}

function getWrapper() {
  const container = document.createElement('div')
  const target = document.createElement('div')
  target.appendChild(document.createElement('div'))
  container.appendChild(target)
  const outerListener = vi.fn()
  container.addEventListener('dragenter', outerListener)
  container.addEventListener('dragover', outerListener)

  const uppyService = mock<UppyService>()
  const uppy = new Uppy()
  uppy.use(DropTarget, { target, uppyService })

  return { uppy, uppyService, target, outerListener }
}
