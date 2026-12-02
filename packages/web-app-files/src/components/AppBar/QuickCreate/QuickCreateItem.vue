<template>
  <!-- wrapper keeps the tooltip working on disabled buttons -->
  <div v-oc-tooltip="tooltip" class="quick-create-item flex min-w-0">
    <oc-button
      :id="placeholder ? undefined : action.id"
      :type="componentType"
      :to="route"
      :href="href"
      class="w-full min-w-0 px-3"
      :class="[
        placeholder ? null : action.class,
        action.ext && !placeholder ? `quick-create-item-${action.ext}` : null,
        { 'rounded-lg outline-role-surface-container-highest': appearance === 'outline' }
      ]"
      :appearance="appearance"
      :justify-content="iconOnly ? 'center' : 'left'"
      :gap-size="iconOnly ? 'none' : 'medium'"
      :disabled="isDisabled"
      :aria-label="iconOnly ? label : undefined"
      v-on="listeners"
    >
      <resource-icon v-if="action.ext" :resource="iconResource" class="shrink-0" />
      <oc-icon v-else :icon="icon" :fill-type="action.iconFillType || 'line'" class="shrink-0" />
      <!-- kept invisible in icon only mode so the button height doesn't change with the mode -->
      <span
        class="quick-create-item-text flex min-w-0 flex-col text-start leading-tight"
        :class="{ 'invisible w-0 overflow-hidden': iconOnly }"
        :aria-hidden="iconOnly ? 'true' : undefined"
      >
        <span class="truncate" v-text="label" />
        <span
          v-if="description"
          class="quick-create-item-description truncate text-xs text-role-on-surface-variant"
          v-text="description"
        />
      </span>
    </oc-button>
  </div>
</template>

<script setup lang="ts">
import { computed, unref } from 'vue'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { FileAction, ResourceIcon } from '@opencloud-eu/web-pkg'
import { AppearanceType } from '@opencloud-eu/design-system/helpers'

const {
  action,
  space,
  iconOnly = false,
  appearance = 'outline',
  placeholder = false
} = defineProps<{
  action: FileAction
  space: SpaceResource
  iconOnly?: boolean
  appearance?: AppearanceType
  // only rendered for measuring, without being identifiable or interactive
  placeholder?: boolean
}>()

const label = computed(() => action.label({ space }))

const description = computed(() => action.description?.({ space }))

const isDisabled = computed(() => action.isDisabled?.({ space }) ?? false)

const tooltip = computed(() => {
  if (placeholder) {
    return null
  }
  if (unref(isDisabled) && action.disabledTooltip) {
    return action.disabledTooltip({ space })
  }
  return iconOnly ? unref(label) : null
})

const icon = computed(() =>
  typeof action.icon === 'function' ? action.icon({ space }) : action.icon
)

const route = computed(() => (placeholder ? undefined : action.route?.({ space })))
const href = computed(() => (placeholder ? undefined : action.href?.({ space })))

const componentType = computed(() => {
  if (unref(route)) {
    return 'router-link'
  }
  return unref(href) ? 'a' : 'button'
})

const listeners = computed(() => {
  if (placeholder || typeof action.handler !== 'function') {
    return {}
  }
  return { click: () => action.handler({ space }) }
})

const iconResource = computed(() => ({ type: 'file', extension: action.ext }) as Resource)
</script>
