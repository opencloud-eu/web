<template>
  <oc-tree class="oc-nav-tree">
    <slot />
  </oc-tree>
</template>

<script setup lang="ts">
import { provideNavTreeDrop } from '../../composables/sidebarNavTree'

provideNavTreeDrop()
</script>
