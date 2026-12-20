<template>
  <oc-list
    ref="tree"
    v-bind="$attrs"
    role="tree"
    class="oc-tree"
    :aria-multiselectable="multiple ? 'true' : undefined"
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

<script setup lang="ts" generic="T extends object, M extends boolean = false">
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
import type {
  SelectValue,
  TreeItemPropsGetter,
  TreeLoadReason,
  TreeNodeId,
  TreeNodeKey,
  TreeSelectMode
} from '../../helpers'
import { provideTreeAnnouncer } from './useTreeAnnouncer'
import { useTreeKeyboard } from './useTreeKeyboard'
import { provideTreeNodes, type TreeLoadState } from './useTreeNodes'

/**
 * @template T Type of a node, taken from `data`.
 * @template M Whether several nodes can be selected, taken from `multiple`.
 */
export interface Props<T, M extends boolean> {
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
  /**
   * @docs Determines if several nodes can be selected: one more or less with Ctrl or Meta, all up to a node with Shift. `selected` is a list then, in the order of the tree.
   * @default false
   */
  multiple?: M & boolean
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
   * @docs Emitted when the user selected a node, and for every other node that got selected with it, e.g. with Shift. In the order of the tree.
   */
  (e: 'select', node: T): void
  /**
   * @docs Emitted for every node that the user deselected, also by selecting another one. In the order of the tree.
   */
  (e: 'deselect', node: T): void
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
  itemProps = undefined,
  multiple = false as M & boolean
} = defineProps<Props<T, M>>()
const emit = defineEmits<Emits<T>>()
const slots = defineSlots<Slots<T>>()

const expanded = defineModel<TreeNodeId[]>('expanded', { default: (): TreeNodeId[] => [] })
const selected = defineModel<SelectValue<TreeNodeId, M>>('selected')

// a slot that depends on its parent is another one after the parent rendered again
const itemSlot = shallowRef(slots.item)
onBeforeUpdate(() => {
  itemSlot.value = slots.item
})

const expandedIds = computed(() => new Set(unref(expanded)))
const selectedIds = computed(() => {
  const value: TreeNodeId | TreeNodeId[] | undefined = unref(selected)
  return new Set([value].flat().filter((id) => id !== undefined))
})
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
    return unref(selectedIds).has(id)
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

// the nodes as the tree shows them, from top to bottom
function getShownIds(nodes: T[] | undefined = data): TreeNodeId[] {
  return (nodes ?? []).flatMap((node) => {
    const id = getNodeId(node)
    return unref(expandedIds).has(id) ? [id, ...getShownIds(getKnownChildren(node) ?? [])] : [id]
  })
}

// where a range starts: the node that got selected last without Shift
let rangeStart: TreeNodeId | undefined

// the start of a range while it is still selected, else the first selected node, e.g. after the
// selection got replaced from outside
function getRangeStart(shown: TreeNodeId[]) {
  const ids = unref(selectedIds)
  const candidates = [rangeStart, ...shown.filter((id) => ids.has(id))]
  return candidates.find((id) => id !== undefined && ids.has(id) && shown.includes(id))
}

function getIdsToSelect(id: TreeNodeId, mode: TreeSelectMode, shown: TreeNodeId[]) {
  const start = mode === 'range' ? getRangeStart(shown) : undefined
  if (start !== undefined) {
    const from = shown.indexOf(start)
    const to = shown.indexOf(id)
    return shown.slice(Math.min(from, to), Math.max(from, to) + 1)
  }
  rangeStart = id
  if (mode !== 'toggle') {
    return [id]
  }
  const ids = unref(selectedIds)
  return ids.has(id) ? [...ids].filter((other) => other !== id) : [...ids, id]
}

// the known nodes, also the ones below collapsed nodes, in the order of the tree
function getKnownNodes(nodes: T[] | undefined = data): T[] {
  return (nodes ?? []).flatMap((node) => [node, ...getKnownNodes(getKnownChildren(node) ?? [])])
}

// the model takes the new value only after the parent rendered again, so it gets passed here
function emitChanges(before: Set<TreeNodeId>, after: Set<TreeNodeId>, node?: T) {
  const known = getKnownNodes()
  known
    .filter((other) => before.has(getNodeId(other)) && !after.has(getNodeId(other)))
    .forEach((other) => emit('deselect', other))
  known
    .filter((other) => other === node || !before.has(getNodeId(other)))
    .filter((other) => after.has(getNodeId(other)))
    .forEach((other) => emit('select', other))
}

function onSelect(node: T, mode: TreeSelectMode = 'only') {
  const id = getNodeId(node)
  const before = unref(selectedIds)
  if (!multiple) {
    selected.value = id as SelectValue<TreeNodeId, M>
    emitChanges(before, new Set([id]), node)
    return
  }
  const shown = getShownIds()
  const shownIds = new Set(shown)
  const ids = new Set(getIdsToSelect(id, mode, shown))
  // in the order of the tree, the nodes that aren't shown come last
  selected.value = [
    ...shown.filter((shownId) => ids.has(shownId)),
    ...[...ids].filter((other) => !shownIds.has(other))
  ] as SelectValue<TreeNodeId, M>
  emitChanges(before, ids, node)
}

function selectAll() {
  if (!data) {
    return
  }
  const ids = getShownIds()
  selected.value = ids as SelectValue<TreeNodeId, M>
  emitChanges(unref(selectedIds), new Set(ids))
}

const tree = useTemplateRef<ComponentPublicInstance>('tree')
const { onKeydown, onFocusin, onFocusout } = useTreeKeyboard({
  tree: () => unref(tree)?.$el,
  multiple: () => multiple,
  selectAll
})
// announcing instead of binding the text, so the same hint gets read again for the next item
const announcer = useTemplateRef<InstanceType<typeof OcHiddenAnnouncer>>('announcer')
provideTreeAnnouncer((message) => unref(announcer)?.announce(message))
</script>
