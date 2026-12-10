import { config, DOMWrapper, VueWrapper } from '@vue/test-utils'
import {
  findAllGenericComponents,
  findGenericComponent,
  type GenericComponentInstance
} from './genericComponents'
import type { GenericComponent } from './helpers'

type GenericComponentFinders = {
  findGenericComponent<C extends GenericComponent>(
    selector: C | string
  ): VueWrapper<GenericComponentInstance<C>>
  findAllGenericComponents<C extends GenericComponent>(
    selector: C | string
  ): VueWrapper<GenericComponentInstance<C>>[]
}

// only part of this entry point, so the wrappers of an app that doesn't install them don't claim them
declare module '@vue/test-utils' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface VueWrapper<VM, T> extends GenericComponentFinders {}
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface DOMWrapper<NodeType extends Node> extends GenericComponentFinders {}
}

/**
 * Adds findGenericComponent and findAllGenericComponents to the wrappers of Vue Test Utils. Call it
 * in the setup file of the tests.
 */
export function installGenericComponentFinders() {
  function finders(wrapper: VueWrapper | DOMWrapper<Node>): GenericComponentFinders {
    return {
      findGenericComponent: (selector) => findGenericComponent(wrapper, selector),
      findAllGenericComponents: (selector) => findAllGenericComponents(wrapper, selector)
    }
  }
  config.plugins.VueWrapper.install(finders)
  config.plugins.DOMWrapper.install(finders)
}
