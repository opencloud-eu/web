<template>
  <div class="oc-nav-tree-status ps-9 pe-2 text-role-on-surface-variant">
    <div v-if="isLoading" class="flex h-8 items-center">
      <oc-spinner size="xsmall" :aria-label="loadingLabel" />
    </div>
    <div v-else class="py-1 ps-2">
      <p class="oc-nav-tree-status-message m-0 text-sm leading-snug" v-text="emptyMessage" />
      <p
        class="oc-nav-tree-status-hint m-0 mt-0.5 text-xs leading-snug text-balance"
        v-text="emptyHint"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
const {
  isLoading = false,
  loadingLabel,
  emptyMessage,
  emptyHint
} = defineProps<{
  isLoading?: boolean
  loadingLabel: string
  emptyMessage: string
  /** tells below the message how the tree gets its first entries */
  emptyHint: string
}>()
</script>
