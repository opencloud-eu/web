<template>
  <oc-tree
    v-bind="$attrs"
    :data="nodes"
    :get-id="getKey"
    :get-children="getChildren"
    :load-children="loadChildren"
    :expanded="expandedKeys"
    :item-props="getItemProps"
    @expand="setExpanded($event, true)"
    @collapse="setExpanded($event, false)"
  >
    <template #item="{ node }">
      <resource-icon :resource="node.resource" size-class="size-5" class="shrink-0" />
      <span class="truncate" :title="node.resource.name" v-text="node.resource.name" />
    </template>
  </oc-tree>
  <Teleport v-if="dragItem" to="body">
    <resource-ghost-element ref="ghostElement" :preview-items="[dragItem]" />
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onUnmounted, unref } from 'vue'
import type { TreeItemPropsGetter, TreeLoadReason } from '@opencloud-eu/design-system/helpers'
import { isSpaceResource, Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  createFileRouteOptions,
  createLocationSpaces,
  ResourceGhostElement,
  ResourceIcon,
  useResourceDragSource
} from '@opencloud-eu/web-pkg'
import { useSidebarNavTreeStore } from '../../composables/piniaStores'
import { useNavTreeDrop, useNavTreeLoader } from '../../composables/sidebarNavTree'
import { getNavTreeNodeKey, NavTreeNode } from '../../helpers/sidebarNavTree'
import { navTreeDragDataType } from '../../helpers/sidebarNavTreeDrop'

defineOptions({ inheritAttrs: false })

const { roots } = defineProps<{
  /** the folders of the first level, or the roots of spaces */
  roots: NavTreeNode[]
}>()

const navTreeStore = useSidebarNavTreeStore()
const { loadFolders } = useNavTreeLoader()
const { getDropTarget } = useNavTreeDrop()
const { dragItem, startDrag } = useResourceDragSource()

// a folder keeps its node as long as it stays in its space, so the tree knows it is the same one
const knownNodes = new WeakMap<Resource, NavTreeNode>()

function toNode(space: SpaceResource, resource: Resource) {
  let node = knownNodes.get(resource)
  if (node?.space !== space) {
    node = { space, resource }
    knownNodes.set(resource, node)
  }
  return node
}

function getKey({ space, resource }: NavTreeNode) {
  return getNavTreeNodeKey(space.id, resource.path)
}

// the folders stay in the store, the ones below a node are in the space of the node
function getChildren(node: NavTreeNode) {
  return navTreeStore.getFolders(getKey(node))?.map((folder) => toNode(node.space, folder))
}

const nodes = computed(() => roots.map(({ space, resource }) => toNode(space, resource)))
const expandedKeys = computed(() => [...navTreeStore.expandedKeys])

// the store keeps the expanded folders of all trees, also while a tree isn't shown
function setExpanded(node: NavTreeNode, expanded: boolean) {
  navTreeStore.setExpanded(getKey(node), expanded)
}

// a tree that gets shown again loads what it shows
onUnmounted(() => navTreeStore.setLoadedAhead([]))

// the tree asks whenever a folder gets expanded, so nothing stale shows up. the folders go into
// the store. a running load is fresh already, e.g. the one after a transfer into the folder, and
// so is a folder that got loaded ahead of being shown.
function loadChildren(node: NavTreeNode, { reason }: { reason: TreeLoadReason }) {
  const key = getKey(node)
  const isLoadedAhead = navTreeStore.takeLoadedAhead(key)
  if (isLoadedAhead || navTreeStore.isLoading(key)) {
    return
  }
  // only a load the user asked for tells about failing
  return loadFolders(node.space, node.resource.path, { notifyOnFailure: reason === 'expand' })
}

function isDragged(resource: Resource) {
  const dragged = unref(dragItem)
  return !!dragged && dragged.id === resource.id
}

function getRoute(space: SpaceResource, resource: Resource) {
  const { path, fileId } = resource
  return createLocationSpaces(
    'files-spaces-generic',
    createFileRouteOptions(space, { path, fileId })
  )
}

function onDragStart(event: DragEvent, resource: Resource) {
  // only the row itself is a drag source, like the rows of a resource view
  if (event.target !== event.currentTarget) {
    event.preventDefault()
    return
  }
  startDrag(event, { item: resource, resources: [resource], dataType: navTreeDragDataType })
}

// called once per node. what changes is computed, so a change only concerns the nodes it changes.
function getItemProps(node: NavTreeNode): ReturnType<TreeItemPropsGetter<NavTreeNode>> {
  const { space, resource } = node
  const key = getKey(node)
  const areFoldersKnown = computed(() => navTreeStore.areFoldersKnown(key))
  const drop = getDropTarget(node)
  return {
    to: getRoute(space, resource),
    isExpandable: computed(() => !unref(areFoldersKnown) || navTreeStore.hasFolders(key)),
    // the chevron stays for folders without subfolders, they just aren't parents in the tree
    hasToggle: true,
    // the first load shows a loading state, later ones refresh the known folders silently
    isLoading: computed(() => navTreeStore.isLoading(key) && !unref(areFoldersKnown)),
    isCurrent: computed(() => navTreeStore.isCurrentLocation(space, resource.path)),
    // not for its own drag, which starts on it
    drop: computed(() => (isDragged(resource) ? undefined : drop)),
    // folders can be dragged onto the folders and roots of the trees, the roots of spaces stay
    draggable: !isSpaceResource(resource),
    onDragstart: (event: DragEvent) => onDragStart(event, resource)
  }
}
</script>
