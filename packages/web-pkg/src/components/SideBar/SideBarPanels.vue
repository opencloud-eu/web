<template>
  <div ref="panelsRef" class="sidebar-panels relative size-full">
    <div
      v-for="panel in displayPanels"
      :id="`sidebar-panel-${panel.name}`"
      :key="`panel-${panel.name}`"
      :data-testid="`sidebar-panel-${panel.name}`"
      :tabindex="activePanelName === panel.name ? -1 : null"
      class="sidebar-panel absolute top-0 grid grid-rows-[auto_1fr] bg-role-surface w-full size-full max-w-full max-h-full motion-reduce:transition-none"
      :inert="activePanelName !== panel.name || loading"
      :class="{
        'is-root-panel transition-[right] duration-[0.4s,0s]': panel.isRoot?.(panelContext),
        'is-active-sub-panel': hasActiveSubPanel && activeSubPanelName === panel.name, // only one specific sub panel can be active
        'is-active-root-panel transition-[right] duration-[0.4s,0s]':
          hasActiveRootPanel && panel.isRoot?.(panelContext) // all root panels are active if no sub panel is active
      }"
    >
      <div
        v-if="[activePanelName, oldPanelName].includes(panel.name)"
        class="sidebar-panel__header header grid grid-cols-[1fr_auto] items-center pt-2 px-2 pb-2"
      >
        <div class="sidebar-panel__header-info min-w-0">
          <slot v-if="panel.isRoot?.(panelContext)" name="rootHeader" />
          <slot v-else name="subHeader" />
        </div>

        <div class="flex items-center gap-1 shrink-0">
          <oc-button
            v-if="!panel.isRoot?.(panelContext)"
            v-oc-tooltip="accessibleLabelBack"
            class="header__back p-1"
            appearance="raw"
            :aria-label="accessibleLabelBack"
            @click="closePanel"
          >
            <oc-icon name="arrow-left-s" fill-type="line" />
          </oc-button>

          <oc-button
            appearance="raw"
            class="header__close p-1"
            :aria-label="$gettext('Close file sidebar')"
            @click="closeSidebar"
          >
            <oc-icon name="close" />
          </oc-button>
        </div>
      </div>
      <div
        class="sidebar-panel__body relative flex flex-col px-2 pb-(--oc-floating-action-button-space,--spacing(2)) pt-0 overflow-y-auto overflow-x-hidden"
        :class="[`sidebar-panel__body-${panel.name}`]"
      >
        <div
          class="sidebar-panel__body-content"
          :class="{
            'flex-1 flex flex-col': !panel.isRoot?.(panelContext)
          }"
        >
          <slot name="body">
            <div
              v-for="(p, index) in panel.isRoot?.(panelContext) ? rootPanels : [panel]"
              :key="`sidebar-panel-${p.name}`"
              :class="{ 'flex-1 flex flex-col': !panel.isRoot?.(panelContext) }"
            >
              <component
                :is="p.component"
                v-if="
                  hasActiveRootPanel
                    ? p.isRoot?.(panelContext)
                    : [activePanelName, oldPanelName].includes(p.name)
                "
                :class="{ 'multi-root-panel-separator mt-4 pt-2 border-t': index > 0 }"
                class="rounded-sm"
                v-bind="p.componentAttrs?.(panelContext) || {}"
              />
            </div>
          </slot>
        </div>

        <div v-if="panel.isRoot?.(panelContext) && subPanels.length > 0" class="mt-2">
          <oc-button
            v-for="panelSelect in subPanels"
            :id="`sidebar-panel-${panelSelect.name}-select`"
            :key="`panel-select-${panelSelect.name}`"
            :data-testid="`sidebar-panel-${panelSelect.name}-select`"
            appearance="raw-inverse"
            color-role="surface"
            class="!grid !grid-cols-[auto_1fr_auto] text-start px-2 w-full h-12"
            @click="openPanel(panelSelect.name)"
          >
            <oc-icon :icon="panelSelect.icon" :fill-type="panelSelect.iconFillType" />
            {{ panelSelect.title(panelContext) }}
            <oc-icon name="arrow-right-s" fill-type="line" />
          </oc-button>
        </div>
      </div>
    </div>
    <div
      v-if="loading"
      class="sidebar-panels-loading absolute inset-0 z-10 flex items-center justify-center"
    >
      <oc-spinner :aria-label="$gettext('Loading sidebar content')" />
    </div>
  </div>
</template>
<script setup lang="ts">
import { computed, nextTick, ref, unref, useTemplateRef, watch } from 'vue'
import { SideBarPanel, SideBarPanelContext } from './types'
import { useGettext } from 'vue3-gettext'

const {
  loading,
  availablePanels,
  panelContext,
  activePanel = ''
} = defineProps<{
  loading: boolean
  availablePanels: SideBarPanel<unknown, unknown, unknown>[]
  panelContext: SideBarPanelContext<unknown, unknown, unknown>
  activePanel?: string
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

const { $gettext } = useGettext()

const rootPanels = computed(() => {
  return availablePanels.filter((p) => p.isVisible(panelContext) && p.isRoot?.(panelContext))
})
const subPanels = computed(() =>
  availablePanels.filter((p) => p.isVisible(panelContext) && !p.isRoot?.(panelContext))
)
const displayPanels = computed<SideBarPanel<unknown, unknown, unknown>[]>(() => {
  if (unref(rootPanels).length) {
    return [unref(rootPanels)[0], ...unref(subPanels)]
  }
  return unref(subPanels)
})

const activeSubPanelName = computed(() => {
  const panelName = activePanel?.split('#')[0]
  if (!panelName) {
    return null
  }
  if (
    !unref(subPanels)
      .map((p) => p.name)
      .includes(panelName)
  ) {
    return null
  }
  return panelName
})
const hasActiveSubPanel = computed(() => {
  return unref(activeSubPanelName) !== null
})
const hasActiveRootPanel = computed(() => {
  return unref(activeSubPanelName) === null
})

const oldPanelName = ref<string>(null)
const setOldPanelName = (name: string) => {
  oldPanelName.value = name
}
const activePanelName = computed<string>(() => {
  if (unref(hasActiveSubPanel)) {
    return unref(activeSubPanelName)
  }
  return unref(rootPanels)[0].name
})

const accessibleLabelBack = computed(() => {
  if (unref(rootPanels).length === 1) {
    return $gettext('Back to %{panel} panel', {
      panel: unref(rootPanels)[0].title(panelContext)
    })
  }
  return $gettext('Back to main panels')
})

const setSidebarPanel = (panel: string) => {
  emit('selectPanel', panel)
}

const resetSidebarPanel = () => {
  emit('selectPanel', null)
}

const closeSidebar = () => {
  emit('close')
}

const panelsRef = useTemplateRef<HTMLElement>('panelsRef')

function findById(id: string) {
  return unref(panelsRef)?.querySelector<HTMLElement>(`[id="${id}"]`)
}

let focusRequested = false

// call after the panel change, so the reset runs after the render flush
function requestFocus() {
  focusRequested = true
  nextTick(() => (focusRequested = false))
}

const openPanel = (panel: string) => {
  setOldPanelName(unref(activePanelName))
  setSidebarPanel(panel)
  requestFocus()
}

const closePanel = () => {
  setOldPanelName(unref(activePanelName))
  resetSidebarPanel()
  requestFocus()
}

// the previously focused panel becomes inert, so focus moves along. panels can also be
// switched from outside (e.g. the store), then only a focus inside the panels moves.
watch(
  activeSubPanelName,
  (subPanelName, previousSubPanelName) => {
    if (!focusRequested && !unref(panelsRef)?.contains(document.activeElement)) {
      return
    }

    const target = subPanelName
      ? findById(`sidebar-panel-${subPanelName}`)?.querySelector<HTMLElement>('.header__back')
      : findById(`sidebar-panel-${previousSubPanelName}-select`)
    const fallback = findById(`sidebar-panel-${unref(activePanelName)}`)
    ;(target || fallback)?.focus({ preventScroll: true })
  },
  { flush: 'post' }
)
</script>
<style scoped>
@reference '@opencloud-eu/design-system/tailwind';

@layer components {
  .sidebar-panel {
    /* visibility is here to prevent focusing panel child elements,
     * the transition delay keeps care that it will only apply if the element is visible or not.
     * hidden: if element is off screen
     * visible: if element is on screen */
    @apply invisible;
    transform: translateX(100%);
    transition:
      transform 0.4s ease,
      visibility 0.4s 0s;
  }
  [dir='rtl'] .sidebar-panel {
    transform: translateX(-100%);
  }
  .sidebar-panel.is-root-panel {
    inset-inline-end: 100px;
  }

  .sidebar-panel__header-info :deep(*) {
    min-width: 0;
  }

  .sidebar-panel__header-info :deep(.truncate) {
    @apply overflow-hidden text-ellipsis whitespace-nowrap;
  }
}

@layer utilities {
  .sidebar-panel.is-active-root-panel {
    @apply inset-e-0;
  }
  .sidebar-panel.is-active-root-panel,
  .sidebar-panel.is-active-sub-panel,
  .sidebar-panel.is-root-panel {
    transform: translateX(0);
  }
  .sidebar-panel.is-active-root-panel,
  .sidebar-panel.is-active-sub-panel {
    visibility: unset;
  }

  .sidebar-panel.is-root-panel {
    @apply visible;
  }
}
</style>
