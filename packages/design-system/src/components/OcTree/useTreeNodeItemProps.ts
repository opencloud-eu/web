import {
  computed,
  effectScope,
  type EffectScope,
  getCurrentInstance,
  onScopeDispose,
  unref,
  withCtx
} from 'vue'
import type { TreeItemProps, TreeNode } from '../../helpers'
import { useTreeNodes } from './useTreeNodes'

function areSameItemProps(a: TreeItemProps | undefined, b: TreeItemProps | undefined) {
  if (!a || !b) {
    return a === b
  }
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => key in b && a[key] === b[key])
}

/** what `item-props` gives the item of a node, with the refs among it unwrapped */
export function useTreeNodeItemProps(getNode: () => TreeNode) {
  const tree = useTreeNodes()

  // `item-props` is called as if the node rendered it, like a binding of a template, so it can
  // inject. the refs it creates, e.g. computed ones, live as long as its result is used.
  const getItemProps = withCtx(() => tree.getItemProps(getNode()), getCurrentInstance())
  let scope: EffectScope | undefined
  const itemPropsWithRefs = computed(() => {
    scope?.stop()
    scope = effectScope(true)
    return scope.run(() => getItemProps() as ReturnType<typeof tree.getItemProps>)
  })
  onScopeDispose(() => scope?.stop())

  const itemProps = computed<TreeItemProps | undefined>((previous) => {
    const props = unref(itemPropsWithRefs)
    const next =
      props &&
      Object.fromEntries(
        Object.entries(props).map(([key, value]) => [key, key === 'ref' ? value : unref(value)])
      )
    return areSameItemProps(previous, next) ? previous : next
  })

  const statesIsExpandable = computed(() => {
    const props = unref(itemPropsWithRefs)
    return !!props && ('isExpandable' in props || 'is-expandable' in props)
  })

  return { itemProps, statesIsExpandable }
}
