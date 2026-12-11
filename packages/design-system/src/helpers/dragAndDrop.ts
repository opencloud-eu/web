// the data types of drags inside the app (e.g. of resources) start with it
const appDragDataTypePrefix = 'application/x-opencloud-'

/**
 * Accepts drags inside the app, for dragenter and dragover listeners of their drop targets. Other
 * drags, like files of the operating system or text, can't be dropped there.
 */
export function acceptAppDrag(event: DragEvent) {
  const types = Array.from(event.dataTransfer?.types || [])
  if (!types.some((type) => type.startsWith(appDragDataTypePrefix))) {
    return
  }
  event.preventDefault()
}
