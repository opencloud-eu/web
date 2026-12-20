<template>
  <oc-tree-item
    :is-expandable="children.length > 0 || canLoadChildren"
    :is-loading="loadState === 'loading' && !knownChildren"
    v-bind="itemProps"
    :level="level"
    :posinset="posinset"
    :setsize="setsize"
    :is-expanded="isExpanded"
    :is-selected="isSelected"
    @expand="emit('expand', node)"
    @collapse="emit('collapse', node)"
    @select="emit('select', node, $event)"
  >
    <item-content />
    <template v-if="isExpanded && children.length" #children>
      <oc-tree-node
        v-for="(child, index) in children"
        :key="tree.getId(child)"
        :node="child"
        :level="level + 1"
        :posinset="index + 1"
        :setsize="children.length"
        @expand="emit('expand', $event)"
        @collapse="emit('collapse', $event)"
        @select="(child, mode) => emit('select', child, mode)"
      />
    </template>
  </oc-tree-item>
</template>

<script setup lang="ts" generic="T">
import { computed, onBeforeUnmount, unref, watch } from 'vue'
import type { TreeSelectMode } from '../../helpers'
import OcTreeItem from './OcTreeItem.vue'
import { useTreeNodes } from './useTreeNodes'
import { useTreeNodeItemProps } from './useTreeNodeItemProps'

const { node, level, posinset, setsize } = defineProps<{
  node: T
  level: number
  posinset: number
  setsize: number
}>()

const emit = defineEmits<{
  (e: 'expand', node: T): void
  (e: 'collapse', node: T): void
  (e: 'select', node: T, mode: TreeSelectMode): void
}>()

const tree = useTreeNodes<T>()
const id = computed(() => tree.getId(node))
function ItemContent() {
  return tree.renderItem({ node, level })
}
const isExpanded = computed(() => tree.isExpanded(unref(id)))
const isSelected = computed(() => tree.isSelected(unref(id)))

const { itemProps, statesIsExpandable } = useTreeNodeItemProps<T>(() => node)

function areSameNodes(a: T[] | undefined, b: T[]) {
  return a?.length === b.length && b.every((treeNode, index) => treeNode === a[index])
}

// a new list of the same nodes, e.g. from a function that reads a store, is no change. a collapsed
// node that states whether it can be expanded isn't asked for the nodes below it.
const knownChildren = computed<T[] | undefined>((previous) => {
  if (unref(statesIsExpandable) && !unref(isExpanded)) {
    return previous
  }
  const next = tree.getKnownChildren(node)
  return next && areSameNodes(previous, next) ? previous : next
})
const noChildren: T[] = []
const children = computed(() => unref(knownChildren) ?? noChildren)

const loadState = computed(() => tree.getLoadState(unref(id)))
const canLoadChildren = computed(() => {
  return tree.loadsChildren() && !unref(knownChildren) && unref(loadState) !== 'loaded'
})

// loads the nodes below a node whenever it gets expanded, so they are up to date, and when the
// tree got asked to load them again
watch(
  () => [unref(isExpanded), unref(loadState)] as const,
  ([isExpandedNow, state], previous) => {
    if (!tree.loadsChildren()) {
      return
    }
    if (!isExpandedNow) {
      abortLoad()
      return
    }
    if (!previous?.[0] || !state) {
      tree.loadChildren(node, previous?.[0] ? 'reload' : 'show')
    }
  },
  { immediate: true }
)

onBeforeUnmount(abortLoad)

function abortLoad() {
  if (unref(loadState) === 'loading') {
    tree.abortLoad(unref(id))
  }
}
</script>
