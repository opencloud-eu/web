/** the data types of drags inside the app, e.g. of resources, start with it */
export const appDragDataTypePrefix = 'application/x-opencloud-'

/**
 * Whether the drag started inside the app, e.g. of resources. Browsers can add files of the
 * operating system to such drags as well.
 */
export function isAppDrag(event: DragEvent) {
  const types = Array.from(event.dataTransfer?.types || [])
  return types.some((type) => type.startsWith(appDragDataTypePrefix))
}

/**
 * Accepts drags inside the app, for dragenter and dragover listeners of their drop targets. Other
 * drags, like files of the operating system or text, can't be dropped there.
 */
export function acceptAppDrag(event: DragEvent) {
  if (!isAppDrag(event)) {
    return
  }
  event.preventDefault()
}
