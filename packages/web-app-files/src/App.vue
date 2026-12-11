<template>
  <main id="files" class="flex h-full max-h-full relative">
    <router-view class="files-wrapper flex-1 h-full flex-nowrap sm:flex-wrap" />
  </main>
</template>
<script setup lang="ts">
import { watch, unref } from 'vue'
import { useRoute, useResourcesStore } from '@opencloud-eu/web-pkg'
import { useUploadPipeline } from './composables'

const { resetSelection } = useResourcesStore()
const route = useRoute()

useUploadPipeline()

watch(
  () => unref(route).path,
  () => {
    resetSelection()
  }
)
</script>
