import { inject, InjectionKey, provide, VNodeChild } from 'vue'
import type { TreeItemPropsGetter, TreeNodeId } from '../../helpers'

interface TreeNodesContext<T> {
  getId: (node: T) => TreeNodeId
  getChildren: (node: T) => T[]
  getItemProps: TreeItemPropsGetter<T>
  isExpanded: (id: TreeNodeId) => boolean
  isSelected: (id: TreeNodeId) => boolean
  /**
   * The content of the item of a node. Passing the slot on from node to node would render the
   * nodes below a node again with it.
   */
  renderItem: (props: { node: T; level: number }) => VNodeChild
}

// a key has one type for all trees. a tree and its nodes agree on the type of the nodes.
const treeNodesKey: InjectionKey<TreeNodesContext<unknown>> = Symbol('ocTreeNodes')

/**
 * What the tree of a `data` gives its nodes. Every node asks for its own, so a change only renders
 * the nodes it concerns again.
 */
export function provideTreeNodes<T>(nodes: TreeNodesContext<T>) {
  provide(treeNodesKey, nodes as TreeNodesContext<unknown>)
}

export function useTreeNodes<T>() {
  const nodes = inject(treeNodesKey, undefined)
  if (!nodes) {
    throw new Error('OcTreeNode needs an OcTree around it')
  }
  return nodes as TreeNodesContext<T>
}
