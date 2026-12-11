<template>
  <oc-tree-item
    :is-expandable="children.length > 0"
    v-bind="itemProps"
    :level="level"
    :posinset="posinset"
    :setsize="setsize"
    :is-expanded="isExpanded"
    :is-selected="isSelected"
    @expand="emit('expand', node)"
    @collapse="emit('collapse', node)"
    @select="emit('select', node)"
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
        @select="emit('select', $event)"
      />
    </template>
  </oc-tree-item>
</template>

<script setup lang="ts">
import { computed, unref } from 'vue'
import OcTreeItem from './OcTreeItem.vue'
import type { TreeNode } from '../../helpers'
import { useTreeNodes } from './useTreeNodes'
import { useTreeNodeItemProps } from './useTreeNodeItemProps'

const { node, level, posinset, setsize } = defineProps<{
  node: TreeNode
  level: number
  posinset: number
  setsize: number
}>()

const emit = defineEmits<{
  (e: 'expand', node: TreeNode): void
  (e: 'collapse', node: TreeNode): void
  (e: 'select', node: TreeNode): void
}>()

const tree = useTreeNodes()
const id = computed(() => tree.getId(node))
function ItemContent() {
  return tree.renderItem({ node, level })
}
const isExpanded = computed(() => tree.isExpanded(unref(id)))
const isSelected = computed(() => tree.isSelected(unref(id)))

const { itemProps, statesIsExpandable } = useTreeNodeItemProps(() => node)

function areSameNodes(a: TreeNode[] | undefined, b: TreeNode[]) {
  return a?.length === b.length && b.every((treeNode, index) => treeNode === a[index])
}

// a new list of the same nodes, e.g. from a function that reads a store, is no change. a collapsed
// node that states whether it can be expanded isn't asked for the nodes below it.
const children = computed<TreeNode[]>((previous) => {
  if (unref(statesIsExpandable) && !unref(isExpanded)) {
    return previous ?? []
  }
  const next = tree.getChildren(node)
  return areSameNodes(previous, next) ? previous : next
})
</script>
