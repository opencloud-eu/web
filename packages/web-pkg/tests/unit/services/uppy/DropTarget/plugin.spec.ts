import Uppy from '@uppy/core'
import DropTarget from '../../../../../src/services/uppy/DropTarget/plugin'

describe('DropTarget', () => {
  it('accepts a drag on entering the target, so it never reaches outer listeners', () => {
    const { target, outerListener } = getWrapper()
    const event = new Event('dragenter', { bubbles: true, cancelable: true })

    target.firstElementChild.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
    expect(outerListener).not.toHaveBeenCalled()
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

  const uppy = new Uppy()
  uppy.use(DropTarget, { target })

  return { uppy, target, outerListener }
}
