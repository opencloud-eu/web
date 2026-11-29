<template>
  <li class="oc-nav-tree-node" role="none">
    <div v-on="dragOverExpandListeners">
      <div
        ref="row"
        v-oc-tooltip="dropHint"
        class="oc-nav-tree-node-row flex min-h-[32px] items-center gap-0.5 rounded-sm mb-0.5 pe-2"
        :class="rowClass"
        :style="{ paddingInlineStart: indent }"
        :draggable="isDraggable"
        @dragstart="onDragStart"
        v-on="dropListeners"
      >
        <oc-button
          appearance="raw"
          no-hover
          tabindex="-1"
          aria-hidden="true"
          class="oc-nav-tree-node-toggle size-6 shrink-0 rounded-md text-role-on-surface-variant"
          @mousedown.prevent
          @click="toggle"
        >
          <oc-spinner v-if="isLoadingFirstTime" size="xsmall" />
          <oc-icon
            v-else
            name="arrow-right-s"
            fill-type="line"
            size-class="size-4"
            class="motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-in-out"
            :class="isExpanded ? 'rotate-90' : 'rtl:-scale-x-100'"
          />
        </oc-button>
        <router-link
          ref="item"
          :to="target"
          role="treeitem"
          draggable="false"
          class="oc-nav-tree-node-link flex min-w-0 grow items-center gap-2.5 py-1 text-base text-inherit"
          :aria-level="level + 1"
          :aria-setsize="setsize"
          :aria-posinset="posinset"
          :aria-expanded="hasNoSubfolders ? undefined : isExpanded"
          :aria-current="isActive ? 'location' : undefined"
          :aria-owns="hasVisibleChildren ? groupId : undefined"
        >
          <resource-icon :resource="resource" size-class="size-5" class="shrink-0" />
          <span class="truncate" :title="resource.name" v-text="resource.name" />
        </router-link>
      </div>
    </div>
    <oc-list v-if="hasVisibleChildren" :id="groupId" role="group" class="oc-nav-tree-node-children">
      <nav-tree-node
        v-for="(folder, index) in folders"
        :key="folder.path"
        :space="space"
        :resource="folder"
        :level="level + 1"
        :posinset="index + 1"
        :setsize="folders.length"
      />
    </oc-list>
    <Teleport v-if="dragItem" to="body">
      <resource-ghost-element ref="ghostElement" :preview-items="[dragItem]" />
    </Teleport>
  </li>
</template>

<script setup lang="ts">
import {
  type ComponentPublicInstance,
  computed,
  onBeforeUnmount,
  onMounted,
  unref,
  useId,
  useTemplateRef,
  watch
} from 'vue'
import { isSpaceResource, Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  createFileRouteOptions,
  createLocationSpaces,
  ResourceGhostElement,
  ResourceIcon,
  useDragOverExpand,
  useDragDropTarget,
  useResourceDragSource
} from '@opencloud-eu/web-pkg'
import { useSidebarNavTreeStore } from '../../composables/piniaStores'
import {
  useNavTreeContext,
  useNavTreeDropContext,
  useNavTreeExpand,
  useNavTreeLocation
} from '../../composables/sidebarNavTree'
import { getNavTreeIndent, getNavTreeNodeKey } from '../../helpers/sidebarNavTree'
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
// the chevron stays for these as well, they just aren't parents in the tree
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

function toggle() {
  if (unref(isExpanded)) {
    collapse()
    return
  }
  expand()
}

const groupId = useId()
const hasVisibleChildren = computed(() => unref(isExpanded) && unref(folders).length > 0)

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

const row = useTemplateRef<HTMLElement>('row')
// the drops of the whole tree, the node is the target. not for its own drag, which starts on it.
const navTreeDrop = useNavTreeDropContext()
const dropTarget = computed(() => ({ space, resource }))
const drop = computed(() => {
  return unref(dragItem) ? undefined : navTreeDrop.getDropTarget(unref(dropTarget))
})
// a drop can expand the collapsed node, to show a folder that got moved into it
const { isDropTargetActive, dropHint, dropListeners } = useDragDropTarget({
  drop,
  element: row,
  context: () => ({ expand: unref(isExpanded) ? undefined : expand })
})
watch(dropHint, (hint) => navTreeDrop.announce(hint))
const { dragOverExpandListeners } = useDragOverExpand({
  isAllowed: (event) => navTreeDrop.canExpandOnDragOver(event, unref(dropTarget)),
  isExpanded,
  expand
})

const indent = computed(() => getNavTreeIndent(level))

// only the selection stands out, with the active nav item style.
// secondary-container is left for drop targets, like on the nav items.
const rowClass = computed(() => {
  if (unref(isDropTargetActive)) {
    return 'drop-target !bg-role-secondary-container text-role-on-secondary-container'
  }
  if (unref(isActive)) {
    return 'active bg-role-surface text-role-on-surface outline outline-role-surface-container-highest'
  }
  return 'text-role-on-surface-variant hover:bg-role-surface-container-highest'
})

// the tree handles the keyboard, the chevron is for the mouse only
const navTree = useNavTreeContext()
const item = useTemplateRef<ComponentPublicInstance>('item')
let itemElement: HTMLElement | null = null

onMounted(() => {
  itemElement = unref(item)?.$el
  navTree.register(itemElement, {
    isParent: () => !unref(hasNoSubfolders),
    isExpanded: () => unref(isExpanded),
    expand,
    collapse
  })
})
onBeforeUnmount(() => {
  navTree.unregister(itemElement)
})
watch(isActive, () => navTree.updateTabStop())
</script>
