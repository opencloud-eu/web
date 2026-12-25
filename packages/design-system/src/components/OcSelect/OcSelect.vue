<template>
  <div :class="{ 'flex items-center': inlineLabel }">
    <label
      v-if="!labelHidden"
      :aria-hidden="true"
      :for="id"
      class="inline-block"
      :class="{ 'me-2': inlineLabel, 'mb-0.5': !inlineLabel }"
    >
      {{ label }}
      <span v-if="requiredMark" class="text-role-error" aria-hidden="true">*</span>
    </label>
    <oc-contextual-helper
      v-if="contextualHelper?.isEnabled"
      v-bind="contextualHelper?.data"
      class="ps-1"
    />
    <vue-select
      ref="selectRef"
      :input-id="id"
      :label="optionLabel"
      :get-option-label="resolveOptionLabel"
      :disabled="isDisabled"
      :filter="filter"
      :loading="loading"
      :searchable="searchable"
      :clearable="clearable"
      :multiple="multiple"
      :options="options"
      :model-value="modelValue"
      :reduce="reduce"
      class="oc-select"
      :class="{
        'oc-select-position-fixed': positionFixed,
        'oc-select-no-border': !hasBorder,
        'oc-select-keyboard-navigation': keyboardNavigation
      }"
      :dropdown-should-open="dropdownShouldOpen ?? opensDropdown"
      :map-keydown="composeKeydownMap"
      v-bind="$attrs"
      @update:model-value="emit('update:modelValue', $event)"
      @click="dropdownEnabled = true"
      @search:blur="dropdownEnabled = false"
      @option:selecting="keepFocusAfterPick"
      @keydown="onKeydown"
      @mousemove="keyboardNavigation = false"
      @mousedown.capture="syncOpenState"
      @pointerdown.capture="trackTouchInput"
      @keydown.capture="trackTouchInput"
    >
      <template #search="{ attributes, events }">
        <input
          class="vs__search"
          v-bind="attributes"
          :aria-required="requiredMark ? 'true' : undefined"
          :aria-describedby="selectedOptionId"
          :aria-label="accessibleLabel"
          @input="onSearchInput"
          v-on="events"
        />
      </template>
      <template v-for="(_, name) in $slots" #[name]="data">
        <slot v-if="name !== 'search'" :name="name" v-bind="data" />
      </template>
      <template #no-options>
        <div v-text="$gettext('No options available.')" />
      </template>
      <template #spinner="{ loading: isLoading }">
        <oc-spinner v-if="isLoading" />
      </template>
      <template #selected-option-container="{ option, deselect }">
        <span
          :id="multiple ? undefined : `${id}-selected`"
          class="vs__selected"
          :class="{ 'vs__selected-readonly': option.readonly }"
        >
          <slot name="selected-option" v-bind="option">
            <oc-icon v-if="readOnly && !multiple" name="lock" class="me-1" size-class="size-4" />
            {{ resolveOptionLabel(option) }}
          </slot>
          <span v-if="multiple" class="flex items-center ms-2 me-1 empty:hidden">
            <oc-icon
              v-if="option.readonly || readOnly"
              class="vs__deselect-lock"
              name="lock"
              size-class="size-4"
            />
            <oc-button
              v-else-if="!disabled"
              appearance="raw"
              :title="$gettext('Deselect %{label}', { label: resolveOptionLabel(option) })"
              :aria-label="$gettext('Deselect %{label}', { label: resolveOptionLabel(option) })"
              class="vs__deselect mx-0"
              no-hover
              @mousedown.stop.prevent
              @click="deselect(option)"
            >
              <oc-icon name="close" size-class="size-4" />
            </oc-button>
          </span>
        </span>
      </template>
      <template #open-indicator>
        <oc-icon name="arrow-down-s" size-class="size-4" />
      </template>
    </vue-select>

    <div
      v-if="fixMessageLine || errorMessage || descriptionMessage"
      class="oc-text-input-message text-sm mt-1 min-h-4.5 wrap-anywhere"
      :class="{
        'oc-text-input-description': !!descriptionMessage,
        'oc-text-input-danger': !!errorMessage
      }"
    >
      <oc-icon
        v-if="errorMessage"
        name="error-warning"
        size-class="size-4"
        fill-type="line"
        aria-hidden="true"
        class="me-1"
      />
      <span
        :id="`${id}-message`"
        :class="{
          'oc-text-input-description': !!descriptionMessage,
          'oc-text-input-danger': !!errorMessage
        }"
        v-text="errorMessage || descriptionMessage"
      />
    </div>
  </div>
</template>

<script setup lang="ts" generic="T, M extends boolean = false, R = T">
import Fuse from 'fuse.js'
import { ref, unref, nextTick, watch, computed, onMounted, useTemplateRef } from 'vue'
import { useGettext } from 'vue3-gettext'
import { useEventListener } from '@vueuse/core'
import 'vue-select/dist/vue-select.css'
import { ContextualHelper, SelectValue, uniqueId } from '../../helpers'
// @ts-ignore
import VueSelect from 'vue-select'

export type KeydownMap = Record<number, (e: KeyboardEvent) => void>

/** what `vue-select` knows when it decides whether its dropdown opens */
export interface DropdownState {
  noDrop: boolean
  open: boolean
  mutableLoading: boolean
  search: string
}

/**
 * @template T Type of an option, taken from `options`.
 * @template M Whether several options can be selected, taken from `multiple`. The value is a list of options then.
 * @template R Type of the value, taken from what `reduce` returns. Without `reduce` the value is an option.
 */
export interface Props<T, M extends boolean, R = T> {
  /**
   * @docs The options of the select.
   */
  options?: T[]
  /**
   * @docs The selected option, or the selected options of a select with `multiple`.
   */
  modelValue?: SelectValue<R, M> | null
  /**
   * @docs Turns an option into the value of the select, e.g. its id. Without it the value is the option itself.
   */
  reduce?: (option: T) => R
  /**
   * @docs The element ID of the select.
   */
  id?: string
  /**
   * @docs The filter function for the select. Defaults to searching by label.
   */
  filter?: (items: T[], search: string, { label }: { label?: string }) => T[]
  /**
   * @docs Determines if the select is disabled.
   * @default false
   */
  disabled?: boolean
  /**
   * @docs The label of the select input.
   */
  label: string
  /**
   * @docs Determines if the label will be displayed next to the select input field.
   * @default false
   * */
  inlineLabel?: boolean
  /**
   * @docs Determines if the label is visually hidden. Note that it will still be read by screen readers.
   * @default false
   */
  labelHidden?: boolean
  /**
   * @docs The contextual helper for the select. Please refer to the component source for the `ContextualHelper` type definition.
   */
  contextualHelper?: ContextualHelper
  /**
   * @docs The label key of the options object.
   * @default label
   */
  optionLabel?: string
  /**
   * @docs The getOptionLabel function of the options object. Takes precedence over the `optionLabel` prop.
   * @default function
   */
  getOptionLabel?: (option: T) => string
  /**
   * @docs Determines if the options of the select are searchable.
   * @default true
   */
  searchable?: boolean
  /**
   * @docs Determines if the select is clearable.
   * @default false
   */
  clearable?: boolean
  /**
   * @docs Determines if the select is in a loading state.
   * @default false
   */
  loading?: boolean
  /**
   * @docs The error message to be displayed below the select.
   */
  errorMessage?: string
  /**
   * @docs Determines if the message line should be fixed.
   * @default false
   */
  fixMessageLine?: boolean
  /**
   * @docs The description message to be displayed below the select.
   */
  descriptionMessage?: string
  /**
   * @docs Determines if the select allows multiple selections.
   * @default false
   */
  multiple?: M & boolean
  /**
   * @docs Decides whether the dropdown opens, instead of the select itself: it opens on click and stays closed while loading.
   */
  dropdownShouldOpen?: (state: DropdownState) => boolean
  /**
   * @docs Determines if the select is read-only.
   * @default false
   */
  readOnly?: boolean
  /**
   * @docs Determines if the dropdown menu should be fixed to the viewport.
   * @default false
   */
  positionFixed?: boolean
  /**
   * @docs Determines if a required mark (*) should be displayed next to the label.
   * @default false
   */
  requiredMark?: boolean
  /**
   * @docs Determines if the select input field has a surrounding border.
   * @default true
   */
  hasBorder?: boolean
  /**
   * @docs Customizes the keydown handlers of `vue-select`, keyed by key code. Enter is wrapped (the list opens first), Escape is always handled by this component, so a mapping for it is ignored.
   */
  mapKeydown?: (map: KeydownMap) => KeydownMap
}

/** a value of another type than the options needs a `reduce` that makes it */
export type NeedsReduce<T, R> = [R] extends [T] ? unknown : { reduce: (option: T) => R }

export interface Emits<T, M extends boolean, R = T> {
  /**
   * @docs Emitted when the user has typed.
   */
  (e: 'search:input', search: string): void

  /**
   * @docs Emitted when the user has selected an option.
   */
  (e: 'update:modelValue', value: SelectValue<R, M> | null): void
}

export interface Slots<T> {
  /**
   * @docs Slot for when an option is selected.
   */
  'selected-option'?: (option: T) => unknown
  /**
   * @docs Slot for an option in the list.
   */
  option?: (option: T) => unknown

  /**
   * @docs This component inherits all slots from `vue-select`. See https://vue-select.org/api/slots for more information.
   */
  [dynamicSlot: string]: unknown
}

const {
  id = uniqueId('oc-select-'),
  options = undefined,
  modelValue = undefined,
  reduce = undefined,
  filter = (items: T[], search: string, { label }: { label?: string }) => {
    if (!search.length) {
      return items
    }

    const fuse = new Fuse(items, {
      ...(label && { keys: [label] }),
      threshold: 0,
      ignoreLocation: true
    })
    return fuse.search(search).map(({ item }) => item)
  },
  disabled = false,
  label,
  inlineLabel = false,
  labelHidden = false,
  contextualHelper = undefined,
  optionLabel = 'label',
  getOptionLabel: getOptionLabelProp = null,
  searchable = true,
  clearable = false,
  loading = false,
  errorMessage = undefined,
  fixMessageLine = false,
  descriptionMessage = undefined,
  multiple = false as M,
  dropdownShouldOpen = undefined,
  readOnly = false,
  positionFixed = false,
  requiredMark = false,
  hasBorder = true,
  mapKeydown: mapKeydownProp = null
} = defineProps<Props<T, M, R> & /* @vue-ignore */ NeedsReduce<T, R>>()

const emit = defineEmits<Emits<T, M, R>>()
defineSlots<Slots<T>>()

const { $gettext } = useGettext()
const isDisabled = computed(() => disabled || readOnly)
const selectRef = useTemplateRef<typeof VueSelect>('selectRef')

function resolveOptionLabel(option: T): string {
  if (getOptionLabelProp) {
    return getOptionLabelProp(option)
  }
  return typeof option === 'object'
    ? (((option as Record<string, unknown>)[optionLabel] as string) ?? '')
    : String(option)
}

// the input of a single select doesn't contain the value, so screen readers get it from the selected option
const selectedOptionId = computed(() =>
  !multiple && unref(selectRef)?.selectedValue.length ? `${id}-selected` : undefined
)
// the name comes from aria-labelledby, the same aria-label on the input keeps checkers like axe
// from treating the description as its only label while the select is out of view
const accessibleLabel = computed(() => `${label} - ${$gettext('Search for option')}`)

// the dropdown only opens on explicit user interaction, not when the select gets focused
const dropdownEnabled = ref(false)
const dropdownOpen = computed<boolean>(() => unref(selectRef)?.dropdownOpen)

function opensDropdown({ noDrop, open, mutableLoading }: DropdownState) {
  return !noDrop && open && !mutableLoading && unref(dropdownEnabled)
}

// outlines the option that Enter picks while the keyboard is in use, mouse hover only tints it
const keyboardNavigation = ref(false)

// vue-select still maps keydown handlers by the deprecated keyCode
const enterKeyCode = 13
const escapeKeyCode = 27

function composeKeydownMap(defaultMap: KeydownMap) {
  const map = mapKeydownProp ? mapKeydownProp(defaultMap) : defaultMap
  return {
    ...map,
    [enterKeyCode]: (e: KeyboardEvent) => {
      if (!unref(dropdownEnabled)) {
        // only opens the list, must not submit a surrounding form
        e.preventDefault()
        dropdownEnabled.value = true
        return
      }
      map[enterKeyCode](e)
    },
    // vue-select blurs the input on escape, here it only closes the list and keeps the focus
    [escapeKeyCode]: (e: KeyboardEvent) => {
      if (unref(dropdownOpen)) {
        // keeps a surrounding modal open
        e.stopPropagation()
        dropdownEnabled.value = false
      }
      unref(selectRef).search = ''
    }
  }
}

// a touch pick is not refocused, so the soft keyboard closes after it
let touchPick = false

function trackTouchInput(e: PointerEvent | KeyboardEvent) {
  touchPick =
    'pointerType' in e &&
    e.pointerType === 'touch' &&
    !!(e.target as Element).closest('.vs__dropdown-menu')
}

// vue-select blurs the input after a pick, which would leave the focus on the body
async function keepFocusAfterPick() {
  const wasTouchPick = touchPick
  touchPick = false
  if (wasTouchPick) {
    return
  }
  await nextTick()
  if (document.activeElement !== document.body) {
    return
  }
  unref(selectRef)?.searchEl?.focus()
}

// vue-select counts a focused select as open while its list is hidden, so a click on the toggle
// would blur it instead of showing the list
function syncOpenState(e: MouseEvent) {
  if (unref(dropdownOpen) || (e.target as Element).closest('button')) {
    return
  }
  unref(selectRef).open = false
}

// covers input without a keydown, e.g. a paste from the context menu
function onSearchInput(e: Event) {
  dropdownEnabled.value = true
  emit('search:input', (e.target as HTMLInputElement).value)
}

function onKeydown(e: KeyboardEvent) {
  keyboardNavigation.value = true
  if (!['Enter', 'Tab', 'Escape'].includes(e.key)) {
    dropdownEnabled.value = true
  }
}

function setDropdownPosition() {
  const menu: HTMLElement = unref(selectRef)?.$refs.dropdownMenu
  if (!menu) {
    return
  }

  const { top, bottom, left, width } = unref(selectRef).$refs.toggle.getBoundingClientRect()
  const spaceBelow = window.innerHeight - bottom - 25
  // opens upwards if the menu doesn't fit below, e.g. for a select at the bottom of the screen
  const openUpwards = menu.scrollHeight > spaceBelow && top > spaceBelow
  Object.assign(menu.style, {
    top: openUpwards ? 'auto' : `${bottom + 1}px`,
    bottom: openUpwards ? `${window.innerHeight - top + 1}px` : 'auto',
    left: `${left}px`,
    width: `${width}px`,
    maxHeight: `${openUpwards ? top - 25 : spaceBelow}px`
  })
}

watch(dropdownOpen, async (open) => {
  if (positionFixed && open) {
    await nextTick()
    setDropdownPosition()
  }
})

if (positionFixed) {
  useEventListener(window, 'resize', setDropdownPosition)
}

onMounted(() => {
  const toggle = unref(selectRef).$el.querySelector('.vs__dropdown-toggle')
  toggle?.setAttribute('aria-label', unref(accessibleLabel))
  toggle?.setAttribute('aria-controls', toggle.getAttribute('aria-owns'))
})
</script>

<style>
@reference '@opencloud-eu/design-system/tailwind';

/* not layered on purpose, otherwise the unlayered vue-select styles would always win */
.oc-select {
  --vs-font-size: inherit;
  --vs-line-height: inherit;
  --vs-controls-color: var(--oc-role-on-surface);
  --vs-controls--deselect-text-shadow: none;
  --vs-search-input-color: var(--oc-role-on-surface);
  --vs-search-input-placeholder-color: var(--oc-role-outline);
  --vs-selected-bg: var(--oc-role-surface-container);
  --vs-selected-color: var(--oc-role-on-surface);
  --vs-selected-border-color: var(--oc-role-outline-variant);
  --vs-border-radius: var(--radius-sm);
  --vs-dropdown-bg: var(--oc-role-surface);
  --vs-dropdown-color: var(--oc-role-on-surface);
  --vs-dropdown-option-padding: 6px 0.6rem;
  --vs-dropdown-option--active-bg: var(--oc-role-surface-container);
  --vs-dropdown-option--active-color: var(--oc-role-on-surface);
  --vs-disabled-bg: var(--oc-role-surface-container);
  --vs-disabled-color: var(--oc-role-on-surface);
  --vs-actions-padding: 0 4px;

  @apply text-role-on-surface;
}

.oc-select :is(.vs__dropdown-toggle, .vs__dropdown-menu) {
  @apply min-h-9 p-1 -mt-px rounded-sm border border-role-outline bg-role-surface;
}

.oc-select:focus-within:not(.vs--open) .vs__dropdown-toggle {
  @apply outline-1 outline-role-secondary -outline-offset-2;
}

.oc-select .vs__selected-options {
  @apply p-0;
}

.oc-select .vs__selected-options > * {
  @apply m-0.5;
}

.oc-select :is(.vs__search, .vs__search:focus) {
  @apply z-0 px-1;
}

/* vue-select fades a typed search term while the dropdown is closed, which breaks text contrast */
.oc-select.vs--single.vs--searching:not(.vs--open):not(.vs--loading) .vs__search {
  @apply opacity-100;
}

.oc-select .vs__actions {
  @apply gap-1 cursor-pointer;
}

.oc-select .vs__selected-readonly {
  @apply bg-role-surface-container-low;
}

.oc-select :is(.vs__dropdown-option, .vs__no-options) {
  @apply whitespace-normal rounded-sm;
}

.oc-select .vs__dropdown-option--selected {
  @apply bg-role-secondary-container;
}

.oc-select-keyboard-navigation .vs__dropdown-option--highlight {
  @apply outline outline-role-outline;
}

.oc-select.vs--single.vs--open .vs__selected {
  @apply opacity-80;
}

.oc-select.vs--disabled .vs__dropdown-toggle {
  @apply bg-role-surface-container cursor-not-allowed;
}

.oc-select.vs--disabled .vs__actions {
  @apply opacity-30;
}

.oc-select-no-border .vs__dropdown-toggle {
  @apply border-none bg-transparent;
}

.oc-select-position-fixed .vs__dropdown-menu {
  @apply fixed;
}
</style>
