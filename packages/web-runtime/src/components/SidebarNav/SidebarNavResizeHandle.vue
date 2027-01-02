<template>
  <div
    class="oc-sidebar-nav-resize-handle relative z-40 -mx-1 w-2 shrink-0 cursor-col-resize touch-none"
    role="separator"
    aria-orientation="vertical"
    aria-controls="web-nav-sidebar"
    tabindex="0"
    data-custom-key-bindings-disabled="true"
    :aria-label="$gettext('Resize sidebar')"
    :aria-valuenow="width"
    :aria-valuemin="sidebarNavMinWidth"
    :aria-valuemax="sidebarNavMaxWidth"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="stop"
    @pointercancel="stop"
    @lostpointercapture="stop"
    @dblclick="toggle"
    @keydown="onKeydown"
  />
</template>

<script setup lang="ts">
import { unref } from 'vue'
import {
  useSidebarNavWidth,
  sidebarNavMinWidth,
  sidebarNavMaxWidth
} from '../../composables/sidebarNav'
import { isRtl } from '@opencloud-eu/design-system/helpers'

// the edge between the sidebar nav and the content: dragging it makes the nav wider, up to a limit,
// and back to its default width. a double click and the keyboard do the same (window splitter of
// the WAI-ARIA authoring practices). the width is kept for the session only, see useSidebarNavWidth for the apps with a width of their own. the handle takes no
// room, it lies over the edge, and only the cursor and the focus tell about it.
const { width, setWidth } = useSidebarNavWidth()

const KEYBOARD_STEP = 20

let dragStart: { x: number; width: number; direction: number } | null = null

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0) {
    return
  }
  // no text selection while dragging
  event.preventDefault()
  // the drag goes on over the content, also over the iframe of an app
  const handle = event.currentTarget as HTMLElement
  handle.setPointerCapture?.(event.pointerId)
  dragStart = { x: event.clientX, width: unref(width), direction: isRtl() ? -1 : 1 }
}

function onPointerMove(event: PointerEvent) {
  if (!dragStart) {
    return
  }
  setWidth(dragStart.width + (event.clientX - dragStart.x) * dragStart.direction)
}

function stop() {
  dragStart = null
}

// for pointers that can't drag
function toggle() {
  const isWidened = unref(width) > sidebarNavMinWidth
  setWidth(isWidened ? sidebarNavMinWidth : sidebarNavMaxWidth)
}

function onKeydown(event: KeyboardEvent) {
  // the arrow that points to the content widens the nav
  const step = isRtl() ? -KEYBOARD_STEP : KEYBOARD_STEP
  const widths: Record<string, number> = {
    ArrowRight: unref(width) + step,
    ArrowLeft: unref(width) - step,
    Home: sidebarNavMinWidth,
    End: sidebarNavMaxWidth
  }
  if (!(event.key in widths)) {
    return
  }
  event.preventDefault()
  setWidth(widths[event.key])
}
</script>
