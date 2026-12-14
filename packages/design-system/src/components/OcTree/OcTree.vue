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

<script setup lang="ts" generic="T extends object">
import {
  type ComponentPublicInstance,
  type Slots as SlotsType,
  computed,
  h,
  nextTick,
  onBeforeUnmount,
  onBeforeUpdate,
  reactive,
  shallowReactive,
  shallowRef,
  toDisplayString,
  renderSlot,
  unref,
  useTemplateRef
} from 'vue'
import OcHiddenAnnouncer from '../OcHiddenAnnouncer/OcHiddenAnnouncer.vue'
import OcList from '../OcList/OcList.vue'
import OcTreeNode from './OcTreeNode.vue'
import type { TreeItemPropsGetter, TreeLoadReason, TreeNodeId, TreeNodeKey } from '../../helpers'
import { provideTreeAnnouncer } from './useTreeAnnouncer'
import { useTreeKeyboard } from './useTreeKeyboard'
import { provideTreeNodes, type TreeLoadState } from './useTreeNodes'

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
   * @docs Returns what identifies a node, e.g. when that is put together from several of its properties. Takes precedence over the `idKey` prop.
   */
  getId?: (node: T) => TreeNodeId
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
   * @docs Loads the nodes below a node. The tree calls it whenever a node gets expanded, also for one that is expanded from the start, so the nodes are up to date. A node whose nodes aren't known yet (`undefined`) is shown as loading meanwhile, one that has some keeps showing them. It either returns the nodes, which the tree keeps then, or puts them where `get-children` or `children-key` finds them. The signal aborts when the tree doesn't need the result any more: the node gets collapsed or isn't shown any more, the nodes get loaded again, or the tree goes away. The reason tells why the tree asks: the user expanded the node (`expand`), it got shown expanded without that, e.g. from the start or with a node above it (`show`), or `reloadChildren` (`reload`). A function that keeps what it loaded can answer from that unless the user asked.
   */
  loadChildren?: (
    node: T,
    options: { signal: AbortSignal; reason: TreeLoadReason }
  ) => T[] | undefined | Promise<T[] | undefined> | Promise<void>
  /**
   * @docs Returns properties and attributes for the `oc-tree-item` of a node, e.g. `to`, `isExpandable`, `isLoading`, `isCurrent`, `drop` or `draggable`. An item is expandable if its node has children, unless this says otherwise.
   */
  itemProps?: TreeItemPropsGetter<T>
}

export interface Emits<T> {
  /**
   * @docs Emitted when the user expanded a node, before `load-children` is called for it.
   */
  (e: 'expand', node: T): void
  /**
   * @docs Emitted when the user collapsed a node.
   */
  (e: 'collapse', node: T): void
  /**
   * @docs Emitted when a node got selected.
   */
  (e: 'select', node: T): void
  /**
   * @docs Emitted when `load-children` failed for a node. The tree collapses the node unless it shows nodes from before, expanding it tries again.
   */
  (e: 'loadError', node: T, error: unknown): void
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
  getId = undefined,
  labelKey = 'label' as TreeNodeKey<T, string | number>,
  childrenKey = 'children' as TreeNodeKey<T, T[]>,
  getChildren = undefined,
  loadChildren = undefined,
  itemProps = undefined
} = defineProps<Props<T>>()
const emit = defineEmits<Emits<T>>()
const slots = defineSlots<Slots<T>>()

const expanded = defineModel<TreeNodeId[]>('expanded', { default: (): TreeNodeId[] => [] })
const selected = defineModel<TreeNodeId>('selected')

// a slot that depends on its parent is another one after the parent rendered again
const itemSlot = shallowRef(slots.item)
onBeforeUpdate(() => {
  itemSlot.value = slots.item
})

const expandedIds = computed(() => new Set(unref(expanded)))
provideTreeNodes({
  getId: getNodeId,
  getKnownChildren,
  loadsChildren: () => !!loadChildren,
  getLoadState: (id) => loadStates.get(id),
  loadChildren: loadNodeChildren,
  abortLoad,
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

function getNodeId(node: T): TreeNodeId {
  return getId ? getId(node) : (node[idKey as keyof T] as TreeNodeId)
}

const loadStates = reactive(new Map<TreeNodeId, TreeLoadState>())
const loadedChildren = shallowReactive(new Map<TreeNodeId, T[]>())
// the running loads. one that got forgotten meanwhile is aborted and its result ignored.
const loads = new Map<TreeNodeId, AbortController>()
onBeforeUnmount(() => [...loads.keys()].forEach(abortLoad))

function getKnownChildren(node: T): T[] | undefined {
  const children = getChildren ? getChildren(node) : (node[childrenKey as keyof T] as T[])
  return loadedChildren.get(getNodeId(node)) ?? children
}

// the nodes the user just expanded, until they asked for the nodes below them
const expandedByUser = new Set<TreeNodeId>()

async function loadNodeChildren(node: T, shownReason: TreeLoadReason) {
  const id = getNodeId(node)
  const reason = expandedByUser.delete(id) ? 'expand' : shownReason
  if (!loadChildren || loadStates.get(id) === 'loading') {
    return
  }

  const load = new AbortController()
  loads.set(id, load)
  loadStates.set(id, 'loading')
  try {
    const children = await loadChildren(node, { signal: load.signal, reason })
    if (loads.get(id) !== load) {
      return
    }
    loads.delete(id)
    if (children) {
      loadedChildren.set(id, children)
    }
    loadStates.set(id, 'loaded')
  } catch (error) {
    if (loads.get(id) !== load) {
      return
    }
    loads.delete(id)
    loadStates.set(id, 'failed')
    // a node that failed to refresh keeps the nodes it shows
    if (!getKnownChildren(node)) {
      expanded.value = unref(expanded).filter((expandedId) => expandedId !== id)
    }
    emit('loadError', node, error)
  }
}

function abortLoad(id: TreeNodeId) {
  loads.get(id)?.abort()
  loads.delete(id)
  loadStates.delete(id)
}

function reloadChildren(node: T) {
  abortLoad(getNodeId(node))
  getKnownChildren(node)
    ?.filter((child) => unref(expandedIds).has(getNodeId(child)))
    .forEach(reloadChildren)
}

defineExpose({
  /**
   * loads the nodes below an expanded node again, and those of the expanded nodes below it. a
   * collapsed one loads when it gets expanded.
   */
  reloadChildren
})

function onExpand(node: T) {
  const id = getNodeId(node)
  expandedByUser.add(id)
  if (!unref(expanded).includes(id)) {
    expanded.value = [...unref(expanded), id]
  }
  emit('expand', node)
  // after the node rendered as expanded. it might not, when the parent keeps `expanded` as it is.
  nextTick(() => expandedByUser.delete(id))
}

function onCollapse(node: T) {
  expanded.value = unref(expanded).filter((id) => id !== getNodeId(node))
  emit('collapse', node)
}

function onSelect(node: T) {
  selected.value = getNodeId(node)
  emit('select', node)
}

const tree = useTemplateRef<ComponentPublicInstance>('tree')
const { onKeydown, onFocusin, onFocusout } = useTreeKeyboard({ tree: () => unref(tree)?.$el })
// announcing instead of binding the text, so the same hint gets read again for the next item
const announcer = useTemplateRef<InstanceType<typeof OcHiddenAnnouncer>>('announcer')
provideTreeAnnouncer((message) => unref(announcer)?.announce(message))
</script>
