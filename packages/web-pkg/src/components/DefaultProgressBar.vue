<template>
  <div v-if="active" id="oc-default-progress-bar" class="w-full">
    <oc-progress
      :aria-label="$gettext('Loading')"
      :max="100"
      :indeterminate="progress === null"
      :value="progress"
      :transition-duration="updateInterval"
      :transition-timing-function="updateInterval === undefined ? undefined : 'linear'"
      size="xsmall"
    />
  </div>
</template>

<script setup lang="ts">
import { ProgressBarProps } from '../extensionPoints'

const { progress, active, updateInterval = undefined } = defineProps<ProgressBarProps>()
</script>
<style>
#oc-default-progress-bar .oc-progress-indeterminate-first {
  animation-duration: 4s;
}

#oc-default-progress-bar .oc-progress-indeterminate-second {
  animation-duration: 4s;
  animation-delay: 1s;
}
</style>
