<template>
  <nav-tree-root
    v-if="projectSpaces.length"
    class="oc-spaces-nav-tree"
    :aria-label="$gettext('Spaces')"
  >
    <nav-tree-node
      v-for="(space, index) in projectSpaces"
      :key="space.id"
      :space="space"
      :resource="space"
      :level="0"
      :posinset="index + 1"
      :setsize="projectSpaces.length"
    />
  </nav-tree-root>
  <nav-tree-status
    v-else
    :is-loading="spacesStore.spacesLoading"
    :loading-label="$gettext('Loading spaces')"
    :empty-message="$gettext('No spaces yet')"
    :empty-hint="$gettext('Spaces you are a member of will show up here')"
  />
</template>

<script setup lang="ts">
import { computed, onMounted, unref } from 'vue'
import { isProjectSpaceResource } from '@opencloud-eu/web-client'
import { useExtensionRegistry, useSpacesStore } from '@opencloud-eu/web-pkg'
import NavTreeNode from './NavTreeNode.vue'
import NavTreeRoot from './NavTreeRoot.vue'
import NavTreeStatus from './NavTreeStatus.vue'
import { useSidebarNavTreeStore } from '../../composables/piniaStores'
import { useNavTreeExpand, useNavTreeReveal } from '../../composables/sidebarNavTree'
import {
  getNavTreeNodeKey,
  isNavTreeVaultPath,
  sortNavTreeResources
} from '../../helpers/sidebarNavTree'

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

useNavTreeReveal({ spaces: projectSpaces })

// the tree got expanded (again), its remembered expanded spaces and folders are visible again
const navTreeStore = useSidebarNavTreeStore()
const { expandFolder } = useNavTreeExpand()
onMounted(() => {
  for (const space of unref(projectSpaces)) {
    if (navTreeStore.isExpanded(getNavTreeNodeKey(space.id, '/'))) {
      expandFolder(space, '/')
    }
  }
})
</script>
