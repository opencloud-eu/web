<template>
  <oc-filter-chip
    class="[&_.oc-filter-chip-label]:text-sm"
    :filter-label="$gettext('Sort by')"
    :selected-item-names="[$gettext(currentField.label)]"
    :selection-description="getSortDirLabel(currentSortDir)"
    :has-active-state="false"
    close-on-click
    raw
  >
    <template #icon>
      <oc-icon
        :name="currentSortDir === SortDir.Asc ? 'arrow-up' : 'arrow-down'"
        fill-type="line"
        class="ms-1 p-0.5 rounded-full bg-role-secondary-container [&_svg]:!fill-role-on-secondary-container"
        size-class="size-4"
      />
    </template>
    <template #default>
      <span
        :id="fieldsHeadingId"
        class="block px-1.5 pb-1 text-sm text-role-on-surface-variant max-sm:sr-only"
        v-text="$gettext('Sort by')"
      />
      <oc-list :aria-labelledby="fieldsHeadingId">
        <li v-for="field in sortFields" :key="field.name">
          <oc-button
            :appearance="field === currentField ? 'filled' : 'raw-inverse'"
            :color-role="field === currentField ? 'secondaryContainer' : 'surface'"
            :no-hover="field === currentField"
            :aria-current="field === currentField ? 'true' : undefined"
            :aria-label="field === currentField ? currentFieldDescription : undefined"
            justify-content="space-between"
            class="sort-filter-chip-field"
            @click="selectField(field)"
          >
            <span v-text="$gettext(field.label)" />
            <oc-icon v-if="field === currentField" name="check" />
          </oc-button>
        </li>
      </oc-list>
      <div class="mt-2 border-t pt-2">
        <span
          :id="directionsHeadingId"
          class="block px-1.5 pb-1 text-sm text-role-on-surface-variant"
          v-text="$gettext('Sort direction')"
        />
        <oc-list :aria-labelledby="directionsHeadingId">
          <li v-for="direction in sortDirections" :key="direction">
            <oc-button
              :appearance="direction === currentSortDir ? 'filled' : 'raw-inverse'"
              :color-role="direction === currentSortDir ? 'secondaryContainer' : 'surface'"
              :no-hover="direction === currentSortDir"
              :aria-current="direction === currentSortDir ? 'true' : undefined"
              justify-content="space-between"
              class="sort-filter-chip-direction"
              @click="selectDirection(direction)"
            >
              <span v-text="getSortDirLabel(direction)" />
              <oc-icon v-if="direction === currentSortDir" name="check" />
            </oc-button>
          </li>
        </oc-list>
      </div>
    </template>
  </oc-filter-chip>
</template>

<script setup lang="ts">
import { computed, unref, useId } from 'vue'
import { useGettext } from 'vue3-gettext'
import { SortDir } from '@opencloud-eu/design-system/helpers'
import { SortField } from '../composables/sort'

const {
  sortFields,
  sortBy = undefined,
  sortDir = undefined
} = defineProps<{
  /**
   * The sort options, one per field. Their labels are untranslated, they get translated when shown.
   */
  sortFields: SortField[]
  sortBy?: string
  sortDir?: SortDir
}>()

const emit = defineEmits<{
  (e: 'sort', value: { sortBy: string; sortDir: SortDir }): void
}>()

const { $gettext } = useGettext()

// this heading is visually hidden on mobile, where the bottom drawer has the same title
const fieldsHeadingId = useId()
const directionsHeadingId = useId()

const currentField = computed(() => {
  return sortFields.find(({ name }) => name === sortBy) || sortFields[0]
})
const currentSortDir = computed(() => {
  if (isSortedBy(unref(currentField))) {
    return sortDir
  }
  return getDefaultSortDir(unref(currentField))
})
const currentFieldDescription = computed(() => {
  return `${$gettext(unref(currentField).label)}, ${getSortDirLabel(unref(currentSortDir))}`
})
const sortDirections = computed(() => {
  const defaultSortDir = getDefaultSortDir(unref(currentField))
  return [defaultSortDir, getOppositeSortDir(defaultSortDir)]
})

function isSortedBy(field: SortField) {
  return field.name === sortBy && !!sortDir
}

function getDefaultSortDir(field: SortField) {
  return unref(field.sortDir) || SortDir.Desc
}

function getOppositeSortDir(direction: SortDir) {
  return direction === SortDir.Asc ? SortDir.Desc : SortDir.Asc
}

function getSortDirLabel(direction: SortDir) {
  const { sortDirLabels } = unref(currentField)
  if (sortDirLabels) {
    return $gettext(sortDirLabels[direction])
  }
  return direction === SortDir.Asc ? $gettext('Ascending') : $gettext('Descending')
}

function selectField(field: SortField) {
  emit('sort', {
    sortBy: field.name,
    sortDir: isSortedBy(field) ? getOppositeSortDir(sortDir) : getDefaultSortDir(field)
  })
}

function selectDirection(direction: SortDir) {
  emit('sort', { sortBy: unref(currentField).name, sortDir: direction })
}
</script>
