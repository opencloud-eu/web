import { inject, InjectionKey, provide, VNodeChild } from 'vue'
import type { TreeItemPropsGetter, TreeNode, TreeNodeId } from '../../helpers'

interface TreeNodesContext {
  getId: (node: TreeNode) => TreeNodeId
  getChildren: (node: TreeNode) => TreeNode[]
  getItemProps: TreeItemPropsGetter
  isExpanded: (id: TreeNodeId) => boolean
  isSelected: (id: TreeNodeId) => boolean
  /**
   * The content of the item of a node. Passing the slot on from node to node would render the
   * nodes below a node again with it.
   */
  renderItem: (props: { node: TreeNode; level: number }) => VNodeChild
}

const treeNodesKey: InjectionKey<TreeNodesContext> = Symbol('ocTreeNodes')

/**
 * What the tree of a `data` gives its nodes. Every node asks for its own, so a change only renders
 * the nodes it concerns again.
 */
export function provideTreeNodes(nodes: TreeNodesContext) {
  provide(treeNodesKey, nodes)
}

export function useTreeNodes() {
  const nodes = inject(treeNodesKey, undefined)
  if (!nodes) {
    throw new Error('OcTreeNode needs an OcTree around it')
  }
  return nodes
}
