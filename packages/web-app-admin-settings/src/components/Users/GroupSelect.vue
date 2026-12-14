<template>
  <div id="user-group-select-form">
    <oc-select
      :model-value="selectedOptions"
      class="mb-2"
      :multiple="true"
      :options="groupOptions"
      option-label="displayName"
      :label="$gettext('Groups')"
      :fix-message-line="true"
      v-bind="$attrs"
      :required-mark="requiredMark"
      @update:model-value="onUpdate"
    >
      <template #selected-option="{ displayName, id }">
        <span class="flex justify-center">
          <oc-avatar
            :userid="id"
            :user-name="displayName"
            :width="16"
            class="flex self-center me-2"
          />
          <span class="wrap-anywhere">{{ displayName }}</span>
        </span>
      </template>
      <template #option="{ displayName, id }">
        <div class="flex">
          <span class="flex justify-center">
            <oc-avatar
              :userid="id"
              :user-name="displayName"
              :width="16"
              class="flex self-center me-2"
            />
            <span class="wrap-anywhere">{{ displayName }}</span>
          </span>
        </div>
      </template>
    </oc-select>
  </div>
</template>
<script setup lang="ts">
import { ref, unref, watch } from 'vue'
import { Group } from '@opencloud-eu/web-client/graph/generated'
import { sortBy } from 'lodash-es'

/** a group as an option of the select: the groups of the server can't be removed */
export type GroupOption = Group & { readonly?: boolean }

const {
  selectedGroups = [],
  groupOptions,
  requiredMark = false
} = defineProps<{
  selectedGroups?: Group[]
  groupOptions: Group[]
  requiredMark?: boolean
}>()

const emit = defineEmits<{
  (e: 'selectedOptionChange', value: GroupOption[]): void
}>()

const selectedOptions = ref<GroupOption[]>([])
function onUpdate(group: GroupOption[]) {
  selectedOptions.value = group
  emit('selectedOptionChange', unref(selectedOptions))
}

watch(
  () => selectedGroups,
  () => {
    selectedOptions.value = sortBy(
      selectedGroups.map((g) => ({
        ...g,
        readonly: g.groupTypes?.includes('ReadOnly')
      })),
      (option) => !option.readonly
    )
  },
  { immediate: true }
)
</script>
