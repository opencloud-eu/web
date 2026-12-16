<template>
  <nav-tree v-if="projectSpaces.length" :aria-label="$gettext('Spaces')" :roots="roots" />
  <nav-tree-status
    v-else
    :is-loading="spacesStore.spacesLoading"
    :loading-label="$gettext('Loading spaces')"
    :empty-message="$gettext('No spaces yet')"
    :empty-hint="$gettext('Spaces you are a member of will show up here')"
  />
</template>

<script setup lang="ts">
import { computed, unref } from 'vue'
import { isProjectSpaceResource } from '@opencloud-eu/web-client'
import { useExtensionRegistry, useSpacesStore } from '@opencloud-eu/web-pkg'
import NavTree from './NavTree.vue'
import NavTreeStatus from './NavTreeStatus.vue'
import { useNavTreeReveal } from '../../composables/sidebarNavTree'
import { isNavTreeVaultPath, NavTreeNode, sortNavTreeResources } from '../../helpers/sidebarNavTree'

const spacesStore = useSpacesStore()
const extensionRegistry = useExtensionRegistry()

// without disabled spaces and vaults
const projectSpaces = computed(() => {
  return sortNavTreeResources(
    spacesStore.spaces.filter((space) => {
      return (
        isProjectSpaceResource(space) &&
        !space.disabled &&
        !isNavTreeVaultPath(extensionRegistry, space, '/')
      )
    })
  )
})

const roots = computed<NavTreeNode[]>(() => {
  return unref(projectSpaces).map((space) => ({ space, resource: space }))
})

useNavTreeReveal({ spaces: projectSpaces })
</script>
