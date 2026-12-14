import type { TreeNodeId, TreeNodeKey } from '../../helpers'

export function getTreeNodeId<T>(node: T, idKey: TreeNodeKey<T, TreeNodeId>) {
  return node[idKey as keyof T] as TreeNodeId
}
