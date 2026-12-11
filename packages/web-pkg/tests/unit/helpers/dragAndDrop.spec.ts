import { isOsFileDrag, refuseUnhandledOsFileDrop } from '../../../src/helpers/dragAndDrop'
import { resourceDragDataType } from '../../../src/composables/resources/useResourceViewDrag'

function getDragEvent(types: string[], { defaultPrevented = false } = {}) {
  return {
    dataTransfer: { types, dropEffect: 'copy' },
    defaultPrevented,
    preventDefault: vi.fn()
  } as unknown as DragEvent
}

describe('isOsFileDrag', () => {
  it.each([
    { types: ['Files'], expected: true },
    { types: ['application/x-moz-file', 'Files'], expected: true },
    { types: [resourceDragDataType, 'Files'], expected: false },
    { types: ['application/x-opencloud-nav-tree-folders', 'Files'], expected: false },
    { types: ['text/plain', 'text/uri-list'], expected: false },
    { types: [], expected: false }
  ])('is $expected for a drag of $types', ({ types, expected }) => {
    expect(isOsFileDrag(getDragEvent(types))).toBe(expected)
  })
  it('is false without data', () => {
    expect(isOsFileDrag({} as DragEvent)).toBe(false)
  })
})

describe('refuseUnhandledOsFileDrop', () => {
  it('refuses files of the operating system nothing accepted, so the browser does not open them', () => {
    const event = getDragEvent(['Files'])

    refuseUnhandledOsFileDrop(event)

    expect(event.preventDefault).toHaveBeenCalledOnce()
    expect(event.dataTransfer.dropEffect).toBe('none')
  })
  it.each([
    {
      name: 'files a drop target accepted',
      event: getDragEvent(['Files'], { defaultPrevented: true })
    },
    { name: 'drags inside the app', event: getDragEvent([resourceDragDataType, 'Files']) }
  ])('leaves $name alone', ({ event }) => {
    refuseUnhandledOsFileDrop(event)

    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(event.dataTransfer.dropEffect).toBe('copy')
  })
})
