<template>
  <oc-list
    ref="tree"
    v-bind="$attrs"
    role="tree"
    class="oc-tree"
    data-custom-key-bindings-disabled="true"
    @keydown="onKeydown"
    @focusin="onFocusin"
    @focusout="onFocusout"
  >
    <template v-if="data">
      <oc-tree-node
        v-for="(node, index) in data"
        :key="getNodeId(node)"
        :node="node"
        :level="0"
        :posinset="index + 1"
        :setsize="data.length"
        @expand="onExpand"
        @collapse="onCollapse"
        @select="onSelect"
      />
    </template>
    <slot v-else />
  </oc-list>
  <oc-hidden-announcer ref="announcer" class="oc-tree-announcer" />
</template>

<script setup lang="ts">
import {
  type ComponentPublicInstance,
  type Slots as SlotsType,
  computed,
  h,
  onBeforeUpdate,
  shallowRef,
  toDisplayString,
  renderSlot,
  unref,
  useTemplateRef
} from 'vue'
import OcHiddenAnnouncer from '../OcHiddenAnnouncer/OcHiddenAnnouncer.vue'
import OcList from '../OcList/OcList.vue'
import OcTreeNode from './OcTreeNode.vue'
import type { TreeItemPropsGetter, TreeNode, TreeNodeId } from '../../helpers'
import { provideTreeAnnouncer } from './useTreeAnnouncer'
import { useTreeKeyboard } from './useTreeKeyboard'
import { provideTreeNodes } from './useTreeNodes'

export interface Props {
  /**
   * @docs The nodes of the first level of the tree. With it the tree renders its items itself and keeps track of the expanded and the selected ones, the default slot isn't used then.
   */
  data?: TreeNode[]
  /**
   * @docs The name of the property that identifies a node.
   * @default 'id'
   */
  idKey?: string
  /**
   * @docs Returns what identifies a node, e.g. when that is put together from several of its properties. Takes precedence over the `idKey` prop.
   */
  getId?: (node: TreeNode) => TreeNodeId
  /**
   * @docs The name of the property with the text of a node. The `item` slot replaces it.
   * @default 'label'
   */
  labelKey?: string
  /**
   * @docs The name of the property with the nodes below a node.
   * @default 'children'
   */
  childrenKey?: string
  /**
   * @docs Returns the nodes below a node, instead of reading them from `children-key`. With it the nodes can stay where they are, e.g. in a store, and only the first level is passed as `data`.
   */
  getChildren?: (node: TreeNode) => TreeNode[] | undefined
  /**
   * @docs Returns properties and attributes for the `oc-tree-item` of a node, e.g. `to`, `isExpandable`, `isLoading`, `isCurrent`, `drop` or `draggable`. An item is expandable if its node has children, unless this says otherwise.
   */
  itemProps?: TreeItemPropsGetter
}

export interface Emits {
  /**
   * @docs Emitted when a node got expanded, e.g. to load the nodes below it.
   */
  (e: 'expand', node: TreeNode): void
  /**
   * @docs Emitted when a node got collapsed.
   */
  (e: 'collapse', node: TreeNode): void
  /**
   * @docs Emitted when a node got selected.
   */
  (e: 'select', node: TreeNode): void
}

export interface Slots {
  /**
   * @docs The items of the first level of the tree, `oc-tree-item` components. Not used with `data`.
   */
  default?: () => unknown
  /**
   * @docs The content of the item of a node, with `data`.
   */
  item?: (props: { node: TreeNode; level: number }) => unknown
}

defineOptions({ inheritAttrs: false })
const {
  data = undefined,
  idKey = 'id',
  getId = undefined,
  labelKey = 'label',
  childrenKey = 'children',
  getChildren = undefined,
  itemProps = undefined
} = defineProps<Props>()
const emit = defineEmits<Emits>()
const slots = defineSlots<Slots>()

const expanded = defineModel<TreeNodeId[]>('expanded', { default: () => [] })
const selected = defineModel<TreeNodeId>('selected')

// a slot that depends on its parent is another one after the parent rendered again
const itemSlot = shallowRef(slots.item)
onBeforeUpdate(() => {
  itemSlot.value = slots.item
})

const expandedIds = computed(() => new Set(unref(expanded)))
provideTreeNodes({
  getId: getNodeId,
  getChildren: getNodeChildren,
  getItemProps(node) {
    return itemProps?.(node)
  },
  isExpanded(id) {
    return unref(expandedIds).has(id)
  },
  isSelected(id) {
    return unref(selected) === id
  },
  renderItem(props) {
    return renderSlot({ item: unref(itemSlot) } as SlotsType, 'item', props, () => [
      h('span', { class: 'truncate' }, toDisplayString(props.node[labelKey]))
    ])
  }
})

function getNodeId(node: TreeNode): TreeNodeId {
  return getId ? getId(node) : node[idKey]
}

function getNodeChildren(node: TreeNode): TreeNode[] {
  return (getChildren ? getChildren(node) : node[childrenKey]) ?? []
}

function onExpand(node: TreeNode) {
  if (!unref(expanded).includes(getNodeId(node))) {
    expanded.value = [...unref(expanded), getNodeId(node)]
  }
  emit('expand', node)
}

function onCollapse(node: TreeNode) {
  expanded.value = unref(expanded).filter((id) => id !== getNodeId(node))
  emit('collapse', node)
}

function onSelect(node: TreeNode) {
  selected.value = getNodeId(node)
  emit('select', node)
}

const tree = useTemplateRef<ComponentPublicInstance>('tree')
const { onKeydown, onFocusin, onFocusout } = useTreeKeyboard({ tree: () => unref(tree)?.$el })
// announcing instead of binding the text, so the same hint gets read again for the next item
const announcer = useTemplateRef<InstanceType<typeof OcHiddenAnnouncer>>('announcer')
provideTreeAnnouncer((message) => unref(announcer)?.announce(message))
</script>
