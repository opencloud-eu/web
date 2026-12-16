<template>
  <nav-tree v-if="folders.length" :aria-label="$gettext('Personal folders')" :roots="roots" />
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
import NavTree from './NavTree.vue'
import NavTreeStatus from './NavTreeStatus.vue'
import { useSidebarNavTreeStore } from '../../composables/piniaStores'
import { useNavTreeLoader, useNavTreeReveal } from '../../composables/sidebarNavTree'
import { getNavTreeNodeKey, NavTreeNode } from '../../helpers/sidebarNavTree'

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
const roots = computed<NavTreeNode[]>(() => {
  return unref(folders).map((resource) => ({ space: unref(personalSpace), resource }))
})
const isLoading = computed(() => !!unref(rootKey) && navTreeStore.isLoading(unref(rootKey)))
// a failed load leaves them unknown, there is nothing to tell then besides the error message
const areFoldersKnown = computed(() => {
  return !!unref(rootKey) && navTreeStore.areFoldersKnown(unref(rootKey))
})

// the tree got expanded (again), or the personal space got loaded meanwhile: its folders get
// loaded. the tree loads the remembered expanded ones below itself. a running load is fresh already.
const { loadFolders } = useNavTreeLoader()
watch(
  rootKey,
  (key) => {
    if (key && !navTreeStore.isLoading(key)) {
      loadFolders(unref(personalSpace), '/', { notifyOnFailure: true })
    }
  },
  { immediate: true }
)

useNavTreeReveal({ spaces: treeSpaces })
</script>
