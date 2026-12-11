<template>
  <span class="sr-only oc-hidden-announcer" :aria-live="level" aria-atomic="true" v-text="text" />
</template>

<script lang="ts">
// Some screen readers (e.g. Orca) skip a live region text equal to the previous one, even if the
// region got cleared in between. A no-break space on every other announcement keeps them distinct.
// Shared between all instances because those screen readers compare across regions.
const DISTINCT_SUFFIX = '\u00a0'
let appendSuffix = false
</script>

<script setup lang="ts">
import { HTMLAttributes, ref, watch } from 'vue'
import { useTimeoutFn } from '@vueuse/core'

export interface Props {
  /**
   * @docs The announcement to be read by screen readers. Every change of it gets announced. Use the exposed `announce` method to announce a message on an action, also the same text again.
   * @default ''
   */
  announcement?: string
  /**
   * @docs Describes the politeness level for the announcement.
   * @default polite
   */
  level?: HTMLAttributes['aria-live']
}

const { announcement = '', level = 'polite' } = defineProps<Props>()

// Screen readers only announce a change of the live region's content. Clearing it first and setting
// the text after a short delay makes sure every announcement gets read, also the same text again.
const ANNOUNCEMENT_DELAY = 100

const text = ref(announcement)
const { start, stop, isPending } = useTimeoutFn(
  (message: string) => {
    text.value = appendSuffix ? message + DISTINCT_SUFFIX : message
    appendSuffix = !appendSuffix
  },
  ANNOUNCEMENT_DELAY,
  { immediate: false }
)

function announce(message: string) {
  stop()
  text.value = ''
  if (!message) {
    return
  }
  start(message)
}

watch(
  () => announcement,
  (value) => {
    announce(value)
  }
)

defineExpose({ announce, isPending })
</script>
