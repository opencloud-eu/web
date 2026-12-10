import type { VueWrapper } from '@vue/test-utils'
import type { ComponentPublicInstance } from 'vue'
import type { ComponentProps, GenericComponent } from './helpers'

// the props of a generic component take any further attribute, which would let any name pass as a prop
type KnownKeys<T> = {
  [K in keyof T as string extends K ? never : number extends K ? never : K]: T[K]
}

export type GenericComponentInstance<C extends GenericComponent> = ComponentPublicInstance<
  KnownKeys<ComponentProps<C>>
>

/**
 * Finds a generic component, by itself or by a selector (e.g. of a stub), and knows its props.
 * Vue Test Utils find it as well, but leave it untyped. The type of its items can be given:
 * `findGenericComponent(wrapper, OcTree<Folder>)` or
 * `findGenericComponent<typeof OcTree<Folder>>(wrapper, 'oc-tree-stub')`.
 */
export function findGenericComponent<C extends GenericComponent>(
  wrapper: { findComponent: (selector: any) => unknown },
  selector: C | string
) {
  return wrapper.findComponent(selector) as VueWrapper<GenericComponentInstance<C>>
}

/** like findGenericComponent, for all of them */
export function findAllGenericComponents<C extends GenericComponent>(
  wrapper: { findAllComponents: (selector: any) => unknown },
  selector: C | string
) {
  return wrapper.findAllComponents(selector) as VueWrapper<GenericComponentInstance<C>>[]
}
