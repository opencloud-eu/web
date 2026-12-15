import { isAppDrag } from '@opencloud-eu/design-system/helpers'

/**
 * Whether files or folders of the operating system get dragged. Browsers can add files to drags
 * inside the page as well, drags of the app itself don't count.
 */
export function isOsFileDrag(event: DragEvent) {
  return (event.dataTransfer?.types || []).includes('Files') && !isAppDrag(event)
}

/**
 * Keeps the browser from opening files of the operating system that get dropped onto an area
 * where nothing accepts them, for its dragenter, dragover and drop listeners. Drop targets inside
 * the area accept a drop by preventing the default, this refuses the rest.
 */
export function refuseUnhandledOsFileDrop(event: DragEvent) {
  if (event.defaultPrevented || !isOsFileDrag(event)) {
    return
  }
  event.preventDefault()
  // shows the drop as not possible, instead of letting the browser open the files
  event.dataTransfer.dropEffect = 'none'
}
