<template>
  <div class="w-full flex flex-row flex-wrap justify-between items-center">
    <span v-if="showSaved" class="flex items-center" aria-hidden="true">
      <oc-icon name="check" />
      <span class="ms-2" v-text="$gettext('Changes saved')" />
    </span>
    <span v-else>{{ unsavedChangesText }}</span>
    <oc-hidden-announcer :announcement="showSaved ? $gettext('Changes saved') : ''" />
    <div>
      <oc-button
        :disabled="!unsavedChanges"
        class="compare-save-dialog-revert-btn"
        @click="$emit('revert')"
      >
        <span v-text="$gettext('Revert')" />
      </oc-button>
      <oc-button
        appearance="filled"
        class="compare-save-dialog-confirm-btn"
        :disabled="!unsavedChanges || confirmButtonDisabled"
        @click="$emit('confirm')"
      >
        <span v-text="$gettext('Save')" />
      </oc-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, unref, watch } from 'vue'
import isEqual from 'lodash-es/isEqual'
import { useGettext } from 'vue3-gettext'
import { useTimeoutFn } from '@vueuse/core'

const SAVED_MESSAGE_TIMEOUT = 3000

const {
  originalObject,
  compareObject,
  confirmButtonDisabled = false,
  saved = false
} = defineProps<{
  originalObject: Record<string, any>
  compareObject: Record<string, any>
  confirmButtonDisabled?: boolean
  saved?: boolean
}>()

const emit = defineEmits<{
  (e: 'confirm'): void
  (e: 'revert'): void
  (e: 'update:saved', value: boolean): void
}>()

const { $gettext } = useGettext()

const { start: startSavedTimeout, stop: stopSavedTimeout } = useTimeoutFn(
  () => emit('update:saved', false),
  SAVED_MESSAGE_TIMEOUT,
  { immediate: false }
)

const unsavedChanges = computed(() => !isEqual(originalObject, compareObject))
const showSaved = computed(() => saved && !unref(unsavedChanges))
const unsavedChangesText = computed(() =>
  unref(unsavedChanges) ? $gettext('Unsaved changes') : $gettext('No changes')
)

watch(
  () => saved,
  (isSaved) => {
    if (!isSaved) {
      stopSavedTimeout()
      return
    }
    startSavedTimeout()
  }
)
</script>
