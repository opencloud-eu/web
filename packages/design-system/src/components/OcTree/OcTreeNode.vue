<template>
  <oc-tree-item
    :is-expandable="children.length > 0"
    v-bind="ownItemProps"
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
        :key="getId(child)"
        :node="child"
        :level="level + 1"
        :posinset="index + 1"
        :setsize="children.length"
        :id-key="idKey"
        :children-key="childrenKey"
        :get-children="getChildren"
        :item-props="itemProps"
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
import type { TreeItemPropsGetter, TreeNode } from '../../helpers'
import { useTreeNodes } from './useTreeNodes'

const {
  node,
  level,
  posinset,
  setsize,
  idKey,
  childrenKey,
  getChildren = undefined,
  itemProps = undefined
} = defineProps<{
  node: TreeNode
  level: number
  posinset: number
  setsize: number
  idKey: string
  childrenKey: string
  getChildren?: (node: TreeNode) => TreeNode[] | undefined
  itemProps?: TreeItemPropsGetter
}>()

const emit = defineEmits<{
  (e: 'expand', node: TreeNode): void
  (e: 'collapse', node: TreeNode): void
  (e: 'select', node: TreeNode): void
}>()

function getId(treeNode: TreeNode) {
  return treeNode[idKey]
}

const id = computed(() => getId(node))
const tree = useTreeNodes()
function ItemContent() {
  return tree.renderItem({ node, level })
}
const isExpanded = computed(() => tree.isExpanded(unref(id)))
const isSelected = computed(() => tree.isSelected(unref(id)))

type ItemProps = ReturnType<TreeItemPropsGetter>

function areSameItemProps(a: ItemProps, b: ItemProps) {
  if (!a || !b) {
    return a === b
  }
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => key in b && a[key] === b[key])
}

function areSameNodes(a: TreeNode[] | undefined, b: TreeNode[]) {
  return a?.length === b.length && b.every((treeNode, index) => treeNode === a[index])
}

// what the function reads may change for every node at once, e.g. the current location. only
// the nodes that get other properties from it are rendered again.
const ownItemProps = computed<ItemProps>((previous) => {
  const next = itemProps?.(node)
  return areSameItemProps(previous, next) ? previous : next
})
// every node asks for its own children, so a change below one node only renders that one again
// a new list of the same nodes, e.g. from a function that reads a store, is no change
const children = computed<TreeNode[]>((previous) => {
  const next: TreeNode[] = (getChildren ? getChildren(node) : node[childrenKey]) ?? []
  return areSameNodes(previous, next) ? previous : next
})
</script>
