import Uppy from '@uppy/core'
import { flushPromises } from '@vue/test-utils'
import { mock } from 'vitest-mock-extended'
import { UppyService } from '../../../../../src/services/uppy'
import DropTarget from '../../../../../src/services/uppy/DropTarget/plugin'

describe('DropTarget', () => {
  it('accepts a drag on entering the target, so it never reaches outer listeners', () => {
    const { target, outerListener } = getWrapper()
    const event = new Event('dragenter', { bubbles: true, cancelable: true })

    target.firstElementChild.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
    expect(outerListener).not.toHaveBeenCalled()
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
    const event = new Event('dragenter', { bubbles: true, cancelable: true })

    target.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(false)
    expect(outerListener).toHaveBeenCalled()
  })
})

function getWrapper() {
  const container = document.createElement('div')
  const target = document.createElement('div')
  target.appendChild(document.createElement('div'))
  container.appendChild(target)
  const outerListener = vi.fn()
  container.addEventListener('dragenter', outerListener)

  const uppyService = mock<UppyService>()
  const uppy = new Uppy()
  uppy.use(DropTarget, { target, uppyService })

  return { uppy, uppyService, target, outerListener }
}
