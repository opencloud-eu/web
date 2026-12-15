<template>
  <div class="flex items-center gap-3 mx-3 mt-3 pb-3 border-b border-role-outline-variant">
    <oc-application-icon :icon="app.icon" :color-primary="app.color" class="shrink-0" />
    <h2 class="m-0 truncate text-xl font-bold leading-none" v-text="app.name" />
  </div>
</template>

<script setup lang="ts">
import { ApplicationInformation } from '@opencloud-eu/web-pkg'

const { app } = defineProps<{ app: ApplicationInformation }>()
</script>
