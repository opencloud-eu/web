import clamp from 'lodash-es/clamp'
import { defineStore } from 'pinia'
import { ref } from 'vue'

/** the width of the sidebar nav, and how wide the user can make it */
export const sidebarNavMinWidth = 230
export const sidebarNavMaxWidth = 395

/**
 * State of the sidebar nav for the session, kept when the nav gets rendered again, e.g. after
 * visiting the account page. Nothing gets persisted, a reload starts from scratch.
 */
export const useSidebarNavStore = defineStore('sidebarNav', () => {
  /** the width in pixels, the user can drag the edge of the nav */
  const width = ref(sidebarNavMinWidth)

  function setWidth(value: number) {
    width.value = Math.round(clamp(value, sidebarNavMinWidth, sidebarNavMaxWidth))
  }

  return { width, setWidth }
})
