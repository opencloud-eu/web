<template>
  <oc-button
    id="oc-notifications-bell"
    v-oc-tooltip="notificationsLabel"
    class="relative p-0.5 -m-0.5"
    appearance="raw-inverse"
    color-role="chrome"
    :aria-label="notificationsLabel"
    no-hover
  >
    <oc-icon class="cursor-pointer flex items-center" name="notification-3" fill-type="line" />
    <span
      v-if="notificationCount"
      :key="notificationCount"
      :class="{ 'motion-safe:animate-shake transform-[translate3d(0, 0, 0)]': animate }"
      class="badge absolute top-[-4px] inset-e-[-7px] p-1 text-xs leading-2 font-normal text-center bg-red-600 text-white rounded-4xl box-content min-w-2 h-2 shadow-sm"
      aria-hidden="true"
      v-text="notificationCountLabel"
    />
  </oc-button>
</template>
<script setup lang="ts">
import { computed, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { ref } from 'vue'
import { watch } from 'vue'
import { useTimeoutFn } from '@vueuse/core'

const { notificationCount } = defineProps<{
  notificationCount: number
}>()

const { $gettext } = useGettext()
const animate = ref(false)
const notificationCountLabel = computed(() => {
  if (notificationCount > 99) {
    return '99+'
  }
  return `${notificationCount}`
})
const notificationsLabel = computed(() =>
  notificationCount > 0
    ? $gettext('Notifications, %{count} unread', { count: unref(notificationCountLabel) })
    : $gettext('Notifications')
)

const { start: startAnimationTimeout } = useTimeoutFn(
  () => {
    animate.value = false
  },
  600,
  { immediate: false }
)

watch(
  () => notificationCount,
  () => {
    animate.value = true
    startAnimationTimeout()
  }
)
</script>
