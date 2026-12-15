<template>
  <aside
    id="web-nav-sidebar"
    :aria-label="$gettext('Sidebar')"
    class="bg-role-surface-container z-40 flex flex-col rounded-s-xl overflow-hidden max-w-[230px] min-w-[230px]"
    :style="draggedWidth"
  >
    <custom-component-target v-if="hasTopExtension" :extension-point="dynamicExtensionPointTop" />
    <sidebar-nav-heading v-else-if="headingApp" :app="headingApp" />
    <div v-if="floatingActionButton && !isTablet" class="shrink-0 px-3 pt-3">
      <oc-button
        :id="getButtonId(floatingActionButton.id)"
        v-oc-tooltip="floatingActionButton.tooltip?.()"
        :disabled="isFloatingActionButtonDisabled"
        appearance="filled"
        color-role="primary"
        class="oc-app-floating-action-button w-full"
        @click="floatingActionButton.handler?.()"
      >
        <oc-icon :icon="floatingActionButton.icon" />
        <span v-text="floatingActionButton.label()" />
      </oc-button>
      <template v-if="floatingActionButton.dropComponent && floatingActionButton.mode() === 'drop'">
        <component
          :is="floatingActionButton.dropComponent"
          :toggle="`#${getButtonId(floatingActionButton.id)}`"
        />
      </template>
    </div>
    <div
      ref="scrollArea"
      class="oc-sidebar-nav-scroll-area flex flex-col grow min-h-0 overflow-x-hidden overflow-y-auto"
      v-on="dragAutoScrollListeners"
    >
      <div class="flex flex-col grow">
        <nav class="oc-sidebar-nav mt-3 px-1" :aria-label="$gettext('Sidebar navigation menu')">
          <oc-list class="relative">
            <sidebar-nav-item
              v-for="link in navItems"
              :key="link.id"
              :nav-item-id="link.id"
              :target="link.route"
              :active="link.active"
              :icon="link.icon"
              :fill-type="link.active ? 'fill' : 'line'"
              :name="link.name"
              :handler="link.handler"
              :drop="link.drop"
              :expandable-content="isTablet ? undefined : link.expandableContent"
            />
          </oc-list>
        </nav>
        <custom-component-target :extension-point="dynamicExtensionPointMain" />
      </div>
      <div class="flex flex-col gap-2">
        <custom-component-target :extension-point="dynamicExtensionPointBottom" />
        <support-card v-if="!options.disableSponsorLink && !isEmbedModeEnabled" class="mx-3 mt-4" />
        <version-check v-if="!isEmbedModeEnabled" class="mx-3 text-xs">
          <span v-text="backendVersion" />
        </version-check>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, ref, unref, useTemplateRef } from 'vue'
import { watchDebounced } from '@vueuse/core'
import SidebarNavItem from './SidebarNavItem.vue'
import SidebarNavHeading from './SidebarNavHeading.vue'
import SupportCard from './SupportCard.vue'
import {
  useCapabilityStore,
  VersionCheck,
  NavItem,
  getBackendVersion,
  CustomComponentTarget,
  ExtensionPoint,
  CustomComponentExtension,
  useActiveApp,
  useAppsStore,
  useExtensionRegistry,
  FloatingActionButtonExtension,
  useConfigStore,
  useEmbedMode
} from '@opencloud-eu/web-pkg'
import { useSidebarNavStore } from '../../composables/sidebarNav'
import { useIsMobile } from '@opencloud-eu/design-system/composables'
import { useDragAutoScroll } from '../../composables/dragAutoScroll'

const { navItems } = defineProps<{ navItems: NavItem[] }>()

const capabilityStore = useCapabilityStore()
const backendVersion = computed(() => getBackendVersion({ capabilityStore }))

const activeApp = useActiveApp()
const { requestExtensions } = useExtensionRegistry()

const { isTablet } = useIsMobile()

const configStore = useConfigStore()
const { options } = storeToRefs(configStore)
const { isEnabled: isEmbedModeEnabled } = useEmbedMode()

const dynamicExtensionPointTop = computed<ExtensionPoint<CustomComponentExtension>>(() => ({
  id: `app.${unref(activeApp)}.sidebar-nav.top`,
  extensionType: 'customComponent'
}))
const hasTopExtension = computed(
  () => requestExtensions<CustomComponentExtension>(unref(dynamicExtensionPointTop)).length > 0
)
const appsStore = useAppsStore()
const headingApp = computed(() => {
  const app = appsStore.apps[unref(activeApp)]
  return app?.sidebarNavHeading ? app : undefined
})
const dynamicExtensionPointMain = computed<ExtensionPoint<CustomComponentExtension>>(() => ({
  id: `app.${unref(activeApp)}.sidebar-nav.main`,
  extensionType: 'customComponent'
}))
const dynamicExtensionPointBottom = computed<ExtensionPoint<CustomComponentExtension>>(() => ({
  id: `app.${unref(activeApp)}.sidebar-nav.bottom`,
  extensionType: 'customComponent'
}))

// the user can drag the edge of the nav to make it wider, see SidebarNavResizeHandle. the mobile
// nav renders this component as well and keeps its own width.
const sidebarNavStore = useSidebarNavStore()
const draggedWidth = computed(() => {
  if (unref(isTablet)) {
    return undefined
  }
  return { minWidth: `${sidebarNavStore.width}px`, maxWidth: `${sidebarNavStore.width}px` }
})

// long content, e.g. expanded folder trees, scrolls while a drag rests near the top or bottom edge
const scrollArea = useTemplateRef<HTMLElement>('scrollArea')
const { dragAutoScrollListeners } = useDragAutoScroll({ element: scrollArea })

const isFloatingActionButtonDisabled = ref(true)

const floatingActionButton = computed(() => {
  return requestExtensions<FloatingActionButtonExtension>({
    id: `app.${unref(activeApp)}.floating-action-button`,
    extensionType: 'floatingActionButton'
  }).find(({ isVisible }) => !isVisible || isVisible())
})

function getButtonId(extensionId: string): string {
  return `app-floating-action-button-${extensionId.replace(/\./g, '-')}`
}

// debounce to avoid flickering of the floating action button in case the isFloatingActionButtonDisabled state changes rapidly
watchDebounced(
  () => unref(floatingActionButton)?.isDisabled?.() || false,
  (disabled) => {
    isFloatingActionButtonDisabled.value = disabled
  },
  { debounce: 50, immediate: true }
)
</script>
