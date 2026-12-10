<template>
  <oc-tree-item
    :is-expandable="children.length > 0"
    v-bind="itemProps?.(node)"
    :level="level"
    :posinset="posinset"
    :setsize="setsize"
    :is-expanded="isExpanded"
    :is-selected="selected === id"
    @expand="emit('expand', node)"
    @collapse="emit('collapse', node)"
    @select="emit('select', node)"
  >
    <slot name="item" :node="node" :level="level" />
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
        :expanded="expanded"
        :selected="selected"
        :item-props="itemProps"
        @expand="emit('expand', $event)"
        @collapse="emit('collapse', $event)"
        @select="emit('select', $event)"
      >
        <template #item="slotProps">
          <slot name="item" v-bind="slotProps" />
        </template>
      </oc-tree-node>
    </template>
  </oc-tree-item>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import OcTreeItem from './OcTreeItem.vue'
import type { TreeItemPropsGetter, TreeNode, TreeNodeId } from '../../helpers'

const {
  node,
  level,
  posinset,
  setsize,
  idKey,
  childrenKey,
  getChildren = undefined,
  expanded,
  selected = undefined,
  itemProps = undefined
} = defineProps<{
  node: TreeNode
  level: number
  posinset: number
  setsize: number
  idKey: string
  childrenKey: string
  getChildren?: (node: TreeNode) => TreeNode[] | undefined
  expanded: TreeNodeId[]
  selected?: TreeNodeId
  itemProps?: TreeItemPropsGetter
}>()

const emit = defineEmits<{
  (e: 'expand', node: TreeNode): void
  (e: 'collapse', node: TreeNode): void
  (e: 'select', node: TreeNode): void
}>()

defineSlots<{ item?: (props: { node: TreeNode; level: number }) => unknown }>()

function getId(treeNode: TreeNode) {
  return treeNode[idKey]
}

const id = computed(() => getId(node))
const isExpanded = computed(() => expanded.includes(id.value))
// every node asks for its own children, so a change below one node only renders that one again
const children = computed<TreeNode[]>(() => {
  const nodes = getChildren ? getChildren(node) : node[childrenKey]
  return nodes ?? []
})
</script>
