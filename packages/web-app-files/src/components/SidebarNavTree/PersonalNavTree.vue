<template>
  <nav-tree-root
    v-if="folders.length"
    class="oc-personal-nav-tree"
    :aria-label="$gettext('Personal folders')"
  >
    <nav-tree-node
      v-for="(folder, index) in folders"
      :key="folder.path"
      :space="personalSpace"
      :resource="folder"
      :level="0"
      :posinset="index + 1"
      :setsize="folders.length"
    />
  </nav-tree-root>
  <nav-tree-status
    v-else-if="isLoading || areFoldersKnown"
    :is-loading="isLoading"
    :loading-label="$gettext('Loading folders')"
    :empty-message="$gettext('No folders yet')"
    :empty-hint="$gettext('Folders you create will show up here')"
  />
</template>

<script setup lang="ts">
import { computed, unref, watch } from 'vue'
import { SpaceResource } from '@opencloud-eu/web-client'
import { useSpacesStore } from '@opencloud-eu/web-pkg'
import NavTreeNode from './NavTreeNode.vue'
import NavTreeRoot from './NavTreeRoot.vue'
import NavTreeStatus from './NavTreeStatus.vue'
import { useSidebarNavTreeStore } from '../../composables/piniaStores'
import { useNavTreeExpand, useNavTreeReveal } from '../../composables/sidebarNavTree'
import { getNavTreeNodeKey } from '../../helpers/sidebarNavTree'

const spacesStore = useSpacesStore()
const navTreeStore = useSidebarNavTreeStore()

const personalSpace = computed(() => spacesStore.personalSpace)
const treeSpaces = computed<SpaceResource[]>(() => {
  return unref(personalSpace) ? [unref(personalSpace)] : []
})
const rootKey = computed(() => {
  return unref(personalSpace) ? getNavTreeNodeKey(unref(personalSpace).id, '/') : null
})

const folders = computed(() => (unref(rootKey) && navTreeStore.getFolders(unref(rootKey))) || [])
const isLoading = computed(() => !!unref(rootKey) && navTreeStore.isLoading(unref(rootKey)))
// a failed load leaves them unknown, there is nothing to tell then besides the error message
const areFoldersKnown = computed(() => {
  return !!unref(rootKey) && navTreeStore.areFoldersKnown(unref(rootKey))
})

// the tree got expanded (again), or the personal space got loaded meanwhile: its folders get
// loaded, the remembered expanded ones below as well
const { expandFolder } = useNavTreeExpand()
watch(
  rootKey,
  (key) => {
    if (key) {
      expandFolder(unref(personalSpace), '/')
    }
  },
  { immediate: true }
)

useNavTreeReveal({ spaces: treeSpaces })
</script>
