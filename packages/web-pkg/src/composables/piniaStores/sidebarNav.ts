import { defineStore } from 'pinia'
import { ref } from 'vue'

/**
 * State of the sidebar nav for the session, kept when the nav gets rendered again, e.g. after
 * visiting the account page. Nothing gets persisted, a reload starts from scratch.
 */
export const useSidebarNavStore = defineStore('sidebarNav', () => {
  /** the nav items showing their expandable content, by their ids, see NavItem */
  const expandedItemIds = ref(new Set<string>())

  function setItemExpanded(id: string, expanded: boolean) {
    if (expanded) {
      expandedItemIds.value.add(id)
      return
    }
    expandedItemIds.value.delete(id)
  }

  return { expandedItemIds, setItemExpanded }
})

export type SidebarNavStore = ReturnType<typeof useSidebarNavStore>
