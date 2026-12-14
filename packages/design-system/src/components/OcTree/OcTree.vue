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
        :key="getId(node)"
        :node="node"
        :level="0"
        :posinset="index + 1"
        :setsize="data.length"
        :id-key="idKey"
        :children-key="childrenKey"
        :get-children="getChildren"
        :expanded="expanded"
        :selected="selected"
        :item-props="itemProps"
        @expand="onExpand"
        @collapse="onCollapse"
        @select="onSelect"
      >
        <template #item="slotProps">
          <slot name="item" v-bind="slotProps">
            <span class="truncate" v-text="getLabel(slotProps.node)" />
          </slot>
        </template>
      </oc-tree-node>
    </template>
    <slot v-else />
  </oc-list>
  <oc-hidden-announcer ref="announcer" class="oc-tree-announcer" />
</template>

<script setup lang="ts" generic="T extends object">
import { type ComponentPublicInstance, unref, useTemplateRef } from 'vue'
import OcHiddenAnnouncer from '../OcHiddenAnnouncer/OcHiddenAnnouncer.vue'
import OcList from '../OcList/OcList.vue'
import OcTreeNode from './OcTreeNode.vue'
import type { TreeItemPropsGetter, TreeNodeId, TreeNodeKey } from '../../helpers'
import { getTreeNodeId } from './treeNode'
import { provideTreeAnnouncer } from './useTreeAnnouncer'
import { useTreeKeyboard } from './useTreeKeyboard'

/**
 * @template T Type of a node, taken from `data`.
 */
export interface Props<T> {
  /**
   * @docs The nodes of the first level of the tree. With it the tree renders its items itself and keeps track of the expanded and the selected ones, the default slot isn't used then.
   */
  data?: T[]
  /**
   * @docs The name of the property that identifies a node.
   * @default 'id'
   */
  idKey?: TreeNodeKey<T, TreeNodeId>
  /**
   * @docs The name of the property with the text of a node. The `item` slot replaces it.
   * @default 'label'
   */
  labelKey?: TreeNodeKey<T, string | number>
  /**
   * @docs The name of the property with the nodes below a node.
   * @default 'children'
   */
  childrenKey?: TreeNodeKey<T, T[]>
  /**
   * @docs Returns the nodes below a node, instead of reading them from `children-key`. With it the nodes can stay where they are, e.g. in a store, and only the first level is passed as `data`.
   */
  getChildren?: (node: T) => T[] | undefined
  /**
   * @docs Returns properties and attributes for the `oc-tree-item` of a node, e.g. `to`, `isExpandable`, `isLoading`, `isCurrent`, `drop` or `draggable`. An item is expandable if its node has children, unless this says otherwise.
   */
  itemProps?: TreeItemPropsGetter<T>
}

export interface Emits<T> {
  /**
   * @docs Emitted when a node got expanded, e.g. to load the nodes below it.
   */
  (e: 'expand', node: T): void
  /**
   * @docs Emitted when a node got collapsed.
   */
  (e: 'collapse', node: T): void
  /**
   * @docs Emitted when a node got selected.
   */
  (e: 'select', node: T): void
}

export interface Slots<T> {
  /**
   * @docs The items of the first level of the tree, `oc-tree-item` components. Not used with `data`.
   */
  default?: () => unknown
  /**
   * @docs The content of the item of a node, with `data`.
   */
  item?: (props: { node: T; level: number }) => unknown
}

defineOptions({ inheritAttrs: false })
const {
  data = undefined,
  idKey = 'id' as TreeNodeKey<T, TreeNodeId>,
  labelKey = 'label' as TreeNodeKey<T, string | number>,
  childrenKey = 'children' as TreeNodeKey<T, T[]>,
  getChildren = undefined,
  itemProps = undefined
} = defineProps<Props<T>>()
const emit = defineEmits<Emits<T>>()
defineSlots<Slots<T>>()

const expanded = defineModel<TreeNodeId[]>('expanded', { default: (): TreeNodeId[] => [] })
const selected = defineModel<TreeNodeId>('selected')

function getId(node: T) {
  return getTreeNodeId(node, idKey)
}

function getLabel(node: T) {
  return node[labelKey as keyof T] as string | number
}

function onExpand(node: T) {
  if (!unref(expanded).includes(getId(node))) {
    expanded.value = [...unref(expanded), getId(node)]
  }
  emit('expand', node)
}

function onCollapse(node: T) {
  expanded.value = unref(expanded).filter((id) => id !== getId(node))
  emit('collapse', node)
}

function onSelect(node: T) {
  selected.value = getId(node)
  emit('select', node)
}

const tree = useTemplateRef<ComponentPublicInstance>('tree')
const { onKeydown, onFocusin, onFocusout } = useTreeKeyboard({ tree: () => unref(tree)?.$el })
// announcing instead of binding the text, so the same hint gets read again for the next item
const announcer = useTemplateRef<InstanceType<typeof OcHiddenAnnouncer>>('announcer')
provideTreeAnnouncer((message) => unref(announcer)?.announce(message))
</script>
