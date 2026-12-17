<template>
  <div
    :role="isFilter ? undefined : 'search'"
    class="oc-search flex items-center"
    :class="{ 'oc-search-small': small }"
  >
    <div class="flex-1 relative">
      <input
        :id="inputId"
        v-model="model"
        :class="inputClass"
        :aria-label="label"
        :role="popupId ? 'combobox' : undefined"
        :aria-autocomplete="popupId ? 'list' : undefined"
        :aria-controls="popupId || undefined"
        :aria-activedescendant="(popupId && activeDescendantId) || undefined"
        :disabled="loading"
        :placeholder="placeholder"
        type="search"
        @keydown.enter="onSearch"
        @keydown.esc="onEscape"
        @keyup="$emit('keyup', $event)"
      />
      <slot name="locationFilter" />
      <oc-button
        v-if="icon"
        :aria-label="$gettext('Search')"
        class="absolute top-[50%] transform-[translateY(-50%)] inset-e-0 p-1 mx-3 mb-4 mt-0"
        appearance="raw"
        no-hover
        @click.prevent.stop="$emit('advancedSearch', $event)"
      >
        <oc-icon v-show="!loading" :icon="icon" size-class="size-4" fill-type="line" />
        <oc-spinner
          v-show="loading"
          :size="small ? 'xsmall' : 'medium'"
          :aria-label="loadingAccessibleLabelValue"
        />
      </oc-button>
    </div>
    <div v-if="!buttonHidden" class="oc-search-button-wrapper">
      <oc-button
        class="oc-search-button z-0 ms-4 rounded-s-none transform-[translateX(-1px)] rtl:transform-[translateX(1px)]"
        appearance="filled"
        :size="small ? 'small' : 'medium'"
        :disabled="loading || model.length < 1"
        @click="onSearch"
      >
        {{ buttonLabel || $gettext('Search') }}
      </oc-button>
    </div>
    <oc-button
      v-if="showCancelButton"
      :appearance="cancelButtonAppearance"
      :color-role="cancelButtonColorRole"
      class="ms-4"
      no-hover
      @click="onCancel"
    >
      <span v-text="$gettext('Cancel')" />
    </oc-button>
  </div>
</template>

<script lang="ts" setup>
import { computed, unref, useId, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import OcButton, { Props as OcButtonProps } from '../OcButton/OcButton.vue'
import OcIcon from '../OcIcon/OcIcon.vue'
import OcSpinner from '../OcSpinner/OcSpinner.vue'
import { AppearanceType, Icon } from '../../helpers'

export interface Props {
  /**
   * @docs The icon to be displayed in the search bar.
   */
  icon?: Icon
  /**
   * @docs The placeholder text of the search bar input.
   */
  placeholder?: string
  /**
   * @docs The label of the search bar input.
   */
  label: string
  /**
   * @docs Determines if the search bar is small.
   * @default false
   */
  small?: boolean
  /**
   * @docs The label of the search button. Falls back to the translated "Search".
   * @default ''
   */
  buttonLabel?: string
  /**
   * @docs Determines if the search button is hidden.
   * @default false
   */
  buttonHidden?: boolean
  /**
   * @docs Determines if the search bar should perform a search on each keyup event.
   * @default false
   */
  typeAhead?: boolean
  /**
   * @docs Determines if the search query should be trimmed.
   * @default true
   */
  trimQuery?: boolean
  /**
   * @docs Determines if the search bar is in a loading state.
   * @default false
   */
  loading?: boolean
  /**
   * @docs Determines if the search bar acts as a local filter. If set to `true`, the `role` attribute will not be set.
   * @default false
   */
  isFilter?: boolean
  /**
   * @docs The accessible label for the loading spinner.
   */
  loadingAccessibleLabel?: string
  /**
   * @docs Determines if the cancel button should be shown. This is mostly used in mobile views.
   * @default false
   */
  showCancelButton?: boolean
  /**
   * @docs The appearance of the cancel button.
   * @default raw
   */
  cancelButtonAppearance?: AppearanceType
  /**
   * @docs The color role of the cancel button.
   * @default secondary
   */
  cancelButtonColorRole?: OcButtonProps['colorRole']
  /**
   * @docs Determines if the search bar should have rounded corners.
   * @default true
   */
  isRounded?: boolean
  /**
   * @docs The handler for the cancel button.
   */
  cancelHandler?: () => void
  /**
   * @docs The id of a listbox or grid with suggestions for the search term. Turns the input into a combobox that controls it. The popup may be absent while it is closed. The `aria-expanded` state is left to the drop that has the input as its toggle.
   */
  popupId?: string
  /**
   * @docs The id of the active option or cell in the popup of `popupId`, while the focus stays in the input. Ignored without `popupId`.
   */
  activeDescendantId?: string
}

export interface Emits {
  /**
   * @docs Emitted when the search button has been clicked.
   */
  (e: 'advancedSearch', event: MouseEvent): void

  /**
   * @docs Emitted when the user has typed.
   */
  (e: 'keyup', event: KeyboardEvent): void

  /**
   * @docs Emitted when the user has performed a search.
   */
  (e: 'search', query: string): void
}

export interface Slots {
  /**
   * @docs Can be used to add additional filter options inside the search input.
   */
  locationFilter?: () => unknown
}

const {
  icon = 'search',
  placeholder = '',
  label,
  small = false,
  buttonLabel = '',
  buttonHidden = false,
  typeAhead = false,
  trimQuery = true,
  loading = false,
  isFilter = false,
  loadingAccessibleLabel = '',
  showCancelButton = false,
  cancelButtonAppearance = 'raw',
  cancelButtonColorRole = 'secondary',
  isRounded = true,
  cancelHandler = () => {},
  popupId = '',
  activeDescendantId = ''
} = defineProps<Props>()

const model = defineModel<string>({ default: '' })
watch(model, () => {
  if (typeAhead) {
    onSearch()
  }
})

const emit = defineEmits<Emits>()
defineSlots<Slots>()

const { $gettext } = useGettext()

const inputId = `search-input-${useId()}`
const inputClass = computed(() => {
  const classes = [
    'oc-search-input',
    'oc-input',
    'placeholder:text-role-outline',
    'disabled:cursor-not-allowed',
    'focus:bg-none'
  ]
  if (!buttonHidden) {
    classes.push(...['oc-search-input-button', 'rounded-e-none'])
  }
  if (small) {
    classes.push(...['leading-7', 'h-8'])
  } else {
    classes.push('h-9')
  }
  if (isRounded) {
    classes.push(...['rounded-4xl', 'ps-4', icon ? 'pe-10' : 'pe-4', 'py-4'])
  } else if (icon) {
    classes.push('pe-10')
  }
  return classes
})

const loadingAccessibleLabelValue = computed(() => {
  return loadingAccessibleLabel || $gettext('Loading results')
})

const onSearch = () => {
  emit('search', trimQuery ? unref(model).trim() : unref(model))
}

const clearSearch = () => {
  model.value = ''
  if (!typeAhead) {
    // a parent-bound model still holds the old term in this tick
    emit('search', '')
  }
}

const onCancel = () => {
  clearSearch()
  cancelHandler()
}

// browsers differ on Escape in search inputs (Firefox doesn't clear), so handle it consistently
const onEscape = (event: KeyboardEvent) => {
  if (!showCancelButton && !unref(model)) {
    return
  }
  // a surrounding modal stays open, the next Escape closes it
  event.preventDefault()
  event.stopPropagation()
  if (showCancelButton) {
    onCancel()
    return
  }
  clearSearch()
}
</script>

<style scoped>
[type='search']::-webkit-search-cancel-button,
[type='search']::-webkit-search-decoration {
  -webkit-appearance: none;
  appearance: none;
}
</style>
