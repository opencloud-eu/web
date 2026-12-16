import { defineStore } from 'pinia'
import { nextTick, ref, unref } from 'vue'

export const useSideBar = defineStore('sideBar', () => {
  const isSideBarOpen = ref(false)
  const sideBarActivePanel = ref<string | null>(null)

  const focusSidebar = async () => {
    await nextTick()
    const appSideBar = document.getElementById('app-sidebar')
    if (!appSideBar || appSideBar.contains(document.activeElement)) {
      return
    }
    appSideBar.focus()
  }

  const toggleSideBar = () => {
    isSideBarOpen.value = !unref(isSideBarOpen)
    if (unref(isSideBarOpen)) {
      focusSidebar()
    }
  }
  const closeSideBar = () => {
    isSideBarOpen.value = false
    sideBarActivePanel.value = null
  }
  const openSideBar = () => {
    isSideBarOpen.value = true
    sideBarActivePanel.value = null
    focusSidebar()
  }
  const openSideBarPanel = (panelName: string) => {
    isSideBarOpen.value = true
    sideBarActivePanel.value = panelName
    focusSidebar()
  }
  const setActiveSideBarPanel = (panelName: string) => {
    sideBarActivePanel.value = panelName
  }

  /** @deprecated the open state isn't persisted anymore, the sidebar always starts closed */
  const onInitialLoad = () => {}

  return {
    isSideBarOpen,
    sideBarActivePanel,
    focusSidebar,
    onInitialLoad,
    toggleSideBar,
    closeSideBar,
    openSideBar,
    openSideBarPanel,
    setActiveSideBarPanel
  }
})

export type SideBarStore = ReturnType<typeof useSideBar>
