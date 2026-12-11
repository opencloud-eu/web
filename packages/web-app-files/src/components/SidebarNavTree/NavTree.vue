<template>
  <oc-tree
    v-bind="$attrs"
    :data="nodes"
    id-key="key"
    :get-children="getChildren"
    :expanded="expandedKeys"
    :item-props="getItemProps"
    @expand="expand"
    @collapse="collapse"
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
import { computed, unref } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import type { DragDropTarget } from '@opencloud-eu/design-system/composables'
import type { TreeItemPropsGetter } from '@opencloud-eu/design-system/helpers'
import { isSpaceResource, Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  createFileRouteOptions,
  createLocationSpaces,
  ResourceGhostElement,
  ResourceIcon,
  useResourceDragSource
} from '@opencloud-eu/web-pkg'
import { useSidebarNavTreeStore } from '../../composables/piniaStores'
import { useNavTreeDrop, useNavTreeExpand } from '../../composables/sidebarNavTree'
import { getNavTreeNodeKey } from '../../helpers/sidebarNavTree'
import { navTreeDragDataType } from '../../helpers/sidebarNavTreeDrop'

interface NavTreeNode {
  key: string
  space: SpaceResource
  /** the folder of the node, or the space itself for the root of a space */
  resource: Resource
  to: RouteLocationRaw
  drop: DragDropTarget
  onDragstart: (event: DragEvent) => void
}

defineOptions({ inheritAttrs: false })

const { roots } = defineProps<{
  /** the folders of the first level, or the roots of spaces with the space as resource */
  roots: { space: SpaceResource; resource: Resource }[]
}>()

const navTreeStore = useSidebarNavTreeStore()
const { expandFolder } = useNavTreeExpand()
const { getDropTarget } = useNavTreeDrop()
const { dragItem, startDrag } = useResourceDragSource()

// a folder keeps its node and what belongs to it, so the tree only renders what changed
const knownNodes = new WeakMap<Resource, NavTreeNode>()

function toNode(space: SpaceResource, resource: Resource): NavTreeNode {
  const key = getNavTreeNodeKey(space.id, resource.path)
  const knownNode = knownNodes.get(resource)
  if (knownNode?.space === space && knownNode.key === key) {
    return knownNode
  }
  const node: NavTreeNode = {
    key,
    space,
    resource,
    to: getRoute(space, resource),
    drop: getDropTarget({ space, resource }),
    onDragstart: (event) => onDragStart(event, resource)
  }
  knownNodes.set(resource, node)
  return node
}

// the folders stay in the store, the tree asks for the ones below a node
function getChildren({ key, space }: NavTreeNode) {
  return navTreeStore.getFolders(key)?.map((folder) => toNode(space, folder))
}

const nodes = computed(() => roots.map(({ space, resource }) => toNode(space, resource)))
const expandedKeys = computed(() => [...navTreeStore.expandedKeys])

function expand({ space, resource }: NavTreeNode) {
  expandFolder(space, resource.path)
}

function collapse({ key }: NavTreeNode) {
  navTreeStore.setExpanded(key, false)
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

function getItemProps(node: NavTreeNode): ReturnType<TreeItemPropsGetter<NavTreeNode>> {
  const { key, space, resource } = node
  const areFoldersKnown = navTreeStore.areFoldersKnown(key)
  return {
    to: node.to,
    // the chevron stays for folders without subfolders, they just aren't parents in the tree
    isExpandable: !areFoldersKnown || navTreeStore.hasFolders(key),
    hasToggle: true,
    // the first load shows a loading state, later ones refresh the known folders silently
    isLoading: navTreeStore.isLoading(key) && !areFoldersKnown,
    isCurrent: navTreeStore.isCurrentLocation(space, resource.path),
    // not for its own drag, which starts on it
    drop: unref(dragItem)?.id === resource.id ? undefined : node.drop,
    // folders can be dragged onto the folders and roots of the trees, the roots of spaces stay
    draggable: !isSpaceResource(resource),
    onDragstart: node.onDragstart
  }
}
</script>
