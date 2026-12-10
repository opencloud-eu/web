/** dragleave also fires when the drag moves onto a child of the element, which isn't leaving it */
export function isLeavingElement(event: DragEvent) {
  return !(event.currentTarget as HTMLElement).contains(event.relatedTarget as HTMLElement)
}
