<template>
  <oc-tree-item
    class="oc-nav-tree-node"
    :level="level"
    :posinset="posinset"
    :setsize="setsize"
    :to="target"
    :is-expanded="isExpanded"
    :is-expandable="!hasNoSubfolders"
    has-toggle
    :is-loading="isLoadingFirstTime"
    :is-current="isActive"
    :drop="drop"
    :draggable="isDraggable"
    @dragstart="onDragStart"
    @expand="expand"
    @collapse="collapse"
  >
    <resource-icon :resource="resource" size-class="size-5" class="shrink-0" />
    <span class="truncate" :title="resource.name" v-text="resource.name" />
    <template v-if="folders.length" #children>
      <nav-tree-node
        v-for="(folder, index) in folders"
        :key="folder.path"
        :space="space"
        :resource="folder"
        :level="level + 1"
        :posinset="index + 1"
        :setsize="folders.length"
      />
    </template>
  </oc-tree-item>
  <Teleport v-if="dragItem" to="body">
    <resource-ghost-element ref="ghostElement" :preview-items="[dragItem]" />
  </Teleport>
</template>

<script setup lang="ts">
import { computed, unref } from 'vue'
import { isSpaceResource, Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  createFileRouteOptions,
  createLocationSpaces,
  ResourceGhostElement,
  ResourceIcon,
  useResourceDragSource
} from '@opencloud-eu/web-pkg'
import { useSidebarNavTreeStore } from '../../composables/piniaStores'
import {
  useNavTreeDropContext,
  useNavTreeExpand,
  useNavTreeLocation
} from '../../composables/sidebarNavTree'
import { getNavTreeNodeKey } from '../../helpers/sidebarNavTree'
import { navTreeDragDataType } from '../../helpers/sidebarNavTreeDrop'

const {
  space,
  resource,
  level,
  posinset = 1,
  setsize = 1
} = defineProps<{
  space: SpaceResource
  /** the folder of the node, or the space itself for the root of a space */
  resource: Resource
  level: number
  posinset?: number
  setsize?: number
}>()

const navTreeStore = useSidebarNavTreeStore()
const { isCurrentLocation } = useNavTreeLocation()
const { expandFolder } = useNavTreeExpand()

const key = computed(() => getNavTreeNodeKey(space.id, resource.path))
const folders = computed(() => navTreeStore.getFolders(unref(key)) || [])
const isExpanded = computed(() => navTreeStore.isExpanded(unref(key)))
const isActive = computed(() => isCurrentLocation(space, resource.path))
// the chevron stays for these as well (has-toggle), they just aren't parents in the tree
const hasNoSubfolders = computed(() => {
  return navTreeStore.areFoldersKnown(unref(key)) && unref(folders).length === 0
})
// the first load shows a loading state, later ones refresh the known folders silently
const isLoadingFirstTime = computed(() => {
  return navTreeStore.isLoading(unref(key)) && !navTreeStore.areFoldersKnown(unref(key))
})

const target = computed(() => {
  const { path, fileId } = resource
  return createLocationSpaces(
    'files-spaces-generic',
    createFileRouteOptions(space, { path, fileId })
  )
})

function expand() {
  expandFolder(space, resource.path)
}

function collapse() {
  navTreeStore.setExpanded(unref(key), false)
}

// folders can be dragged onto the folders and roots of the trees, the roots of spaces stay
const isDraggable = computed(() => !isSpaceResource(resource))
const { dragItem, startDrag } = useResourceDragSource()

function onDragStart(event: DragEvent) {
  // only the row itself is a drag source, like the rows of a resource view
  if (event.target !== event.currentTarget) {
    event.preventDefault()
    return
  }
  startDrag(event, { item: resource, resources: [resource], dataType: navTreeDragDataType })
}

// the drops of the whole tree, the node is the target. not for its own drag, which starts on it.
const navTreeDrop = useNavTreeDropContext()
const drop = computed(() => {
  if (unref(dragItem)) {
    return undefined
  }
  const dropTarget = { space, resource }
  return {
    ...navTreeDrop.getDropTarget(dropTarget),
    expandsOnDragOver: (event: DragEvent) => navTreeDrop.canExpandOnDragOver(event, dropTarget)
  }
})
</script>
