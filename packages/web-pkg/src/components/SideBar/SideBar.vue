<template>
  <Teleport to="#mobile-right-sidebar" :disabled="!isMobile">
    <component
      :is="isMobile ? 'oc-bottom-drawer' : 'div'"
      id="app-sidebar"
      tabindex="-1"
      v-bind="sidebarProps"
    >
      <side-bar-panels
        :loading="loading"
        :available-panels="availablePanels"
        :panel-context="panelContext"
        :active-panel="activePanel"
        @select-panel="setSidebarPanel"
        @close="closeSideBar"
      >
        <template #body>
          <slot name="body" />
        </template>
        <template #rootHeader>
          <slot name="rootHeader" />
        </template>
        <template #subHeader>
          <slot name="subHeader" />
        </template>
      </side-bar-panels>
    </component>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onUnmounted, unref, useAttrs } from 'vue'
import { SideBarPanel, SideBarPanelContext } from './types'
import SideBarPanels from './SideBarPanels.vue'
import { useIsMobile } from '@opencloud-eu/design-system/composables'
import { useSideBar } from '../../composables'
import { storeToRefs } from 'pinia'
import { useGettext } from 'vue3-gettext'

const { loading, availablePanels, panelContext } = defineProps<{
  loading: boolean
  availablePanels: SideBarPanel<unknown, unknown, unknown>[]
  panelContext: SideBarPanelContext<unknown, unknown, unknown>
}>()

const emit = defineEmits<{
  (e: 'selectPanel', panel: string): void
  (e: 'close'): void
}>()

defineSlots<{
  body: () => unknown
  rootHeader: () => unknown
  subHeader: () => unknown
}>()

defineOptions({ inheritAttrs: false })
const attrs = useAttrs()

const { $gettext } = useGettext()
const { isMobile } = useIsMobile()
const sidebarStore = useSideBar()
const { sideBarActivePanel: activePanel } = storeToRefs(sidebarStore)

const sidebarProps = computed(() => {
  if (unref(isMobile)) {
    // bottom drawer props for mobile
    return {
      ...unref(attrs),
      isFocusTrapActive: !loading,
      hasFullHeight: true,
      maxHeight: 'max-h-[80dvh]',
      class: 'z-100',
      ariaLabel: $gettext('Sidebar'),
      onClicked: onBottomDrawerClicked
    }
  }

  const classes = [
    'border-s',
    'rounded-e-xl',
    'focus:outline-0',
    'focus-visible:outline-0',
    'w-[360px]',
    'min-w-[360px]',
    'overflow-hidden',
    'relative',
    'focus:shadow-none',
    'focus-visible:shadow-none',
    ...(unref(attrs)?.class ? [unref(attrs).class] : [])
  ]
  return {
    ...unref(attrs),
    class: classes
  }
})

const onBottomDrawerClicked = (event: MouseEvent) => {
  if (!event.target) {
    return
  }

  const bottomDrawerOutsideClicked = event.target === event.currentTarget
  const linkClicked = event.target instanceof HTMLAnchorElement
  if (bottomDrawerOutsideClicked || linkClicked) {
    // in some scenarios we want to close the bottom drawer, e.g. when clicking outside or on a link
    closeSideBar()
  }
}
const closeSideBar = () => {
  sidebarStore.closeSideBar()
  emit('close')
}
const setSidebarPanel = (panel: string) => {
  sidebarStore.openSideBarPanel(panel)
  emit('selectPanel', panel)
}

// the element that opened the sidebar gets the focus back when it closes
const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null

onUnmounted(() => {
  const activeElement = document.activeElement
  const focusLost = !activeElement || activeElement === document.body
  if (focusLost && opener?.isConnected) {
    opener.focus({ preventScroll: true })
  }

  if (unref(isMobile)) {
    // in mobile, when the sidebar is unmounted, we assume a route change > close bottom drawer
    closeSideBar()
  }
})
</script>
