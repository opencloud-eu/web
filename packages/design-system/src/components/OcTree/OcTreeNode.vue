<template>
  <oc-tree-item
    v-bind="ownItemProps"
    :is-expandable="isExpandable"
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
import {
  computed,
  effectScope,
  type EffectScope,
  onScopeDispose,
  shallowRef,
  unref,
  watchEffect
} from 'vue'
import OcTreeItem, { type Props as TreeItemProps } from './OcTreeItem.vue'
import type { TreeItemPropsGetter, TreeNode } from '../../helpers'
import { useTreeNodes } from './useTreeNodes'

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

type ItemProps = ReturnType<TreeItemPropsGetter>

type OwnItemProps = (Partial<TreeItemProps> & Record<string, unknown>) | undefined

function areSameItemProps(a: OwnItemProps, b: OwnItemProps) {
  if (!a || !b) {
    return a === b
  }
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => key in b && a[key] === b[key])
}

function areSameNodes(a: TreeNode[] | undefined, b: TreeNode[]) {
  return a?.length === b.length && b.every((treeNode, index) => treeNode === a[index])
}

// the function for the properties is called once per node. the refs it returns, e.g. computed
// ones, belong to the node, so a change only concerns the nodes whose value it changes. it is
// called again when something changes that it reads itself, or when the node gets replaced.
const itemPropsOfNode = shallowRef<ItemProps>()
let itemPropsScope: EffectScope | undefined
watchEffect(() => {
  itemPropsScope?.stop()
  itemPropsScope = effectScope(true)
  itemPropsOfNode.value = itemPropsScope.run(() => tree.getItemProps(node))
})
onScopeDispose(() => itemPropsScope?.stop())

const ownItemProps = computed<OwnItemProps>((previous) => {
  const props = unref(itemPropsOfNode)
  const next =
    props && Object.fromEntries(Object.entries(props).map(([key, value]) => [key, unref(value)]))
  return areSameItemProps(previous, next) ? previous : next
})

// a new list of the same nodes, e.g. from a function that reads a store, is no change
const children = computed<TreeNode[]>((previous) => {
  const next = tree.getChildren(node)
  return areSameNodes(previous, next) ? previous : next
})
// a node that says whether it can be expanded isn't asked for the nodes below it until it is
const isExpandable = computed(() => unref(ownItemProps)?.isExpandable ?? unref(children).length > 0)
</script>
