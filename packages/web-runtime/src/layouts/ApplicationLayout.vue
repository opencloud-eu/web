<template>
  <div id="web-content" class="flex flex-col flex-nowrap h-dvh">
    <div
      id="global-progress-bar"
      class="w-full absolute top-0 z-100"
      :style="{ '--oc-progress-bar-topbar-offset-y': `${headerHeight}px` }"
    >
      <custom-component-target
        :extension-point="progressBarExtensionPoint"
        :component-props="{ progress: globalProgress, active: isGlobalProgressActive }"
      />
    </div>
    <div id="web-content-header" ref="header" class="shrink basis-auto grow-0">
      <announcement />
      <div v-if="isIE11" class="bg-role-surface-container text-center py-4">
        <p class="m-0" v-text="ieDeprecationWarning" />
      </div>
      <top-bar />
    </div>
    <div
      id="web-content-main"
      class="flex flex-col items-start justify-start grow shrink basis-auto px-2 pb-2 overflow-y-hidden"
    >
      <!-- relative for the floating action button, so it stays inside the app content, e.g. above the embed actions -->
      <div
        class="app-container relative flex bg-role-surface-container rounded-xl size-full overflow-hidden"
      >
        <app-loading-spinner v-if="isLoading" />
        <template v-else>
          <sidebar-nav v-if="isSidebarVisible" :nav-items="navItems" />
          <sidebar-nav-resize-handle v-if="isSidebarVisible" />
          <app-floating-action-button />
          <router-view
            v-for="name in ['default', 'app', 'fullscreen']"
            :key="`router-view-${name}`"
            class="app-content border w-full bg-role-surface rounded-xl transition-all duration-350 ease-[cubic-bezier(0.34,0.11,0,1.12)]"
            :name="name"
          />
        </template>
      </div>

      <div id="app-runtime-bottom-drawer" />
      <div id="mobile-right-sidebar" />
      <div id="app-runtime-footer" class="w-full" />
    </div>
    <div
      class="snackbars absolute inset-x-[20px] sm:inset-s-auto z-[calc(var(--z-index-modal)+1)]"
      :class="{ 'bottom-[70px]': isEmbedModeEnabled, 'bottom-[20px]': !isEmbedModeEnabled }"
    >
      <message-bar />
      <upload-info />
      <custom-component-target :extension-point="snackbarExtensionPoint" />
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  AppLoadingSpinner,
  CustomComponentExtension,
  ExtensionPoint,
  CustomComponentTarget,
  FloatingActionButtonExtension,
  progressBarExtensionPoint,
  useActiveApp,
  useEmbedMode,
  useExtensionRegistry
} from '@opencloud-eu/web-pkg'
import { useIsMobile } from '@opencloud-eu/design-system/composables'
import TopBar from '../components/Topbar/TopBar.vue'
import Announcement from '../components/AnnouncementBanner.vue'
import MessageBar from '../components/MessageBar.vue'
import SidebarNav from '../components/SidebarNav/SidebarNav.vue'
import SidebarNavResizeHandle from '../components/SidebarNav/SidebarNavResizeHandle.vue'
import UploadInfo from '../components/UploadInfo.vue'
import { useRouteMeta, useSpacesLoading, useNavItems } from '@opencloud-eu/web-pkg'
import { computed, nextTick, onMounted, unref, useTemplateRef } from 'vue'
import { useElementSize } from '@vueuse/core'
import { useGettext } from 'vue3-gettext'
import { snackbarExtensionPoint } from '../extensionPoints'
import { useLoadingState } from '../composables/loadingState'
import AppFloatingActionButton from '../components/AppFloatingActionButton.vue'

const { $gettext } = useGettext()
const { navItems } = useNavItems()
const { requestExtensions } = useExtensionRegistry()
const activeApp = useActiveApp()
const { isLoading: isGlobalProgressActive, currentProgress: globalProgress } = useLoadingState()

const { height: headerHeight } = useElementSize(useTemplateRef<HTMLElement>('header'))
const { isEnabled: isEmbedModeEnabled } = useEmbedMode()

const requiredAuthContext = useRouteMeta('authContext')
const { areSpacesLoading } = useSpacesLoading()
const isLoading = computed(() => {
  if (['anonymous', 'idp'].includes(unref(requiredAuthContext))) {
    return false
  }
  return unref(areSpacesLoading)
})

const { isTablet } = useIsMobile()

const hasFloatingActionButton = computed(() => {
  return !!requestExtensions<FloatingActionButtonExtension>({
    id: `app.${unref(activeApp)}.floating-action-button`,
    extensionType: 'floatingActionButton'
  }).filter(({ isVisible }) => !isVisible || isVisible()).length
})

const hasSidebarNavExtension = computed(() => {
  const topExtensionPoint: ExtensionPoint<CustomComponentExtension> = {
    id: `app.${unref(activeApp)}.sidebar-nav.top`,
    extensionType: 'customComponent'
  }
  const mainExtensionPoint: ExtensionPoint<CustomComponentExtension> = {
    id: `app.${unref(activeApp)}.sidebar-nav.main`,
    extensionType: 'customComponent'
  }
  const bottomExtensionPoint: ExtensionPoint<CustomComponentExtension> = {
    id: `app.${unref(activeApp)}.sidebar-nav.bottom`,
    extensionType: 'customComponent'
  }
  return (
    requestExtensions(topExtensionPoint).length > 0 ||
    requestExtensions(mainExtensionPoint).length > 0 ||
    requestExtensions(bottomExtensionPoint).length > 0
  )
})

const isSidebarVisible = computed(() => {
  return (
    !unref(isTablet) &&
    (unref(navItems).length || unref(hasFloatingActionButton) || unref(hasSidebarNavExtension))
  )
})

const isIE11 = !!(window as any).MSInputMethodContext && !!(document as any).documentMode

const ieDeprecationWarning = computed(() =>
  $gettext(
    'Internet Explorer (your current browser) is not officially supported. For security reasons, please switch to another browser.'
  )
)

onMounted(async () => {
  await nextTick()
})
</script>
