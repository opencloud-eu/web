<template>
  <div
    v-if="actions.length"
    ref="container"
    class="quick-create-bar relative flex w-full items-stretch gap-2 py-1"
  >
    <!-- renders all items invisibly to measure their natural widths, clipped to not cause scrolling -->
    <div class="invisible absolute inset-x-0 top-0 h-0 overflow-hidden" aria-hidden="true" inert>
      <div ref="measure" class="quick-create-bar-measure flex w-max gap-2">
        <quick-create-item
          v-for="action in actions"
          :key="getKey(action)"
          :action="action"
          :space="space"
          :icon-only="iconOnly"
          placeholder
        />
      </div>
    </div>
    <quick-create-item
      v-for="action in visibleActions"
      :key="getKey(action)"
      :action="action"
      :space="space"
      :icon-only="iconOnly"
      class="shrink-0"
    />
    <template v-if="overflowActions.length">
      <oc-button
        id="quick-create-more-btn"
        v-oc-tooltip="$gettext('More')"
        :aria-label="$gettext('More')"
        class="w-9 shrink-0 self-stretch rounded-lg outline-role-surface-container-highest"
        appearance="outline"
      >
        <oc-icon name="more-2" fill-type="line" />
      </oc-button>
      <oc-drop
        drop-id="quick-create-more-drop"
        toggle="#quick-create-more-btn"
        mode="click"
        close-on-click
        padding-size="small"
      >
        <oc-list>
          <li v-for="action in overflowActions" :key="getKey(action)">
            <quick-create-item :action="action" :space="space" appearance="raw" />
          </li>
        </oc-list>
      </oc-drop>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, unref, useTemplateRef, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useElementSize, useResizeObserver } from '@vueuse/core'
import { SpaceResource } from '@opencloud-eu/web-client'
import { FileAction, useFileActions, useResourcesStore } from '@opencloud-eu/web-pkg'
import { quickCreateExtensionPoint } from '../../../extensionPoints'
import QuickCreateItem from './QuickCreateItem.vue'

const { space } = defineProps<{
  space: SpaceResource
}>()

// rem values matching the tailwind classes used in the template
const MORE_BUTTON_WIDTH_REM = 2.25
const GAP_REM = 0.5
const ICON_ONLY_BREAKPOINT_REM = 40

const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
function toPx(rem: number) {
  return rem * rootFontSize
}

const { getExtensionActions } = useFileActions()
const { currentFolder } = storeToRefs(useResourcesStore())

const container = useTemplateRef('container')
const measure = useTemplateRef('measure')
const { width } = useElementSize(container)

const availableActions = computed(() =>
  getExtensionActions(quickCreateExtensionPoint.id).filter((action) => action.isVisible({ space }))
)

// the folder loader clears the current folder on navigation, which hides all actions until
// the next folder is loaded. keep the previous actions meanwhile to avoid flickering.
const actions = ref<FileAction[]>([])
watch(
  [availableActions, currentFolder],
  ([available, folder]) => {
    if (folder) {
      actions.value = available
    }
  },
  { immediate: true }
)

const iconOnly = computed(() => unref(width) > 0 && unref(width) < toPx(ICON_ONLY_BREAKPOINT_REM))

const itemWidths = ref<number[]>([])
function measureItemWidths() {
  itemWidths.value = Array.from(
    unref(measure)?.children || [],
    (item) => item.getBoundingClientRect().width
  )
}
onMounted(measureItemWidths)
watch([actions, iconOnly], measureItemWidths, { flush: 'post' })
// e.g. when fonts finish loading
useResizeObserver(measure, measureItemWidths)

function getRowWidth(count: number) {
  const itemsWidth = unref(itemWidths)
    .slice(0, count)
    .reduce((sum, itemWidth) => sum + itemWidth, 0)
  return itemsWidth + Math.max(0, count - 1) * toPx(GAP_REM)
}

const visibleCount = computed(() => {
  const count = unref(actions).length
  // not measured yet
  if (!unref(width) || unref(itemWidths).length !== count) {
    return count
  }
  if (getRowWidth(count) <= unref(width)) {
    return count
  }
  // reserve space for the "more" button
  const available = unref(width) - toPx(MORE_BUTTON_WIDTH_REM) - toPx(GAP_REM)
  let fitting = 0
  while (fitting < count && getRowWidth(fitting + 1) <= available) {
    fitting++
  }
  return fitting
})

const visibleActions = computed(() => unref(actions).slice(0, unref(visibleCount)))
const overflowActions = computed(() => unref(actions).slice(unref(visibleCount)))

function getKey(action: FileAction) {
  return `${action.name}-${action.ext || action.id || action.label({ space })}`
}
</script>
