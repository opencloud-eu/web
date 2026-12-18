import type { Component, Slot } from 'vue'
import type { ComponentProps, ComponentSlots } from 'vue-component-type-helpers'
import type { AnyComponent, CustomComponentExtension, Extension, ExtensionPoint } from './types'

type MisfitProps<Given, Taken> = [Given] extends [Taken]
  ? never
  : {
      [K in keyof Taken]-?: Pick<Given, K & keyof Given> extends Pick<Taken, K> ? never : K
    }[keyof Taken]

type SlotProps<S> = S extends (props: infer P) => any ? P : never

type MisfitSlots<HandedOver, Expected> = {
  [K in keyof HandedOver & keyof Expected]-?: [SlotProps<HandedOver[K]>] extends [
    SlotProps<Expected[K]>
  ]
    ? never
    : K
}[keyof HandedOver & keyof Expected]

type GivenProps<T, Own> = Omit<Own, keyof ComponentProps<T>> & ComponentProps<T>

type Message<
  Kind extends string,
  Name
> = `${Kind} '${Name & string}' does not fit the extension point`

type Misfit<C, T, Own> = AnyComponent extends T
  ? never
  : | Message<'prop', MisfitProps<GivenProps<T, Own>, ComponentProps<C>>>
    | Message<'slot', MisfitSlots<ComponentSlots<C>, ComponentSlots<T>>>

type CustomComponentDefinition<T extends AnyComponent, C, Own> = Omit<
  CustomComponentExtension<T>,
  'type' | 'extensionPointIds' | 'content' | 'componentProps' | '__component'
> & {
  content: [Misfit<C, T, Own>] extends [never] ? C : Misfit<C, T, Own>
  componentProps?: () => Own
}

type Definition<E extends Extension, C, Own> =
  E extends CustomComponentExtension<infer T>
    ? CustomComponentDefinition<T, C, Own>
    : Omit<E, 'type' | 'extensionPointIds'>

/**
 * Writes an extension for an extension point. Takes `type` and `extensionPointIds` from the
 * extension point. For a custom component it also checks that the component fits what the
 * extension point hands over.
 */
export function defineExtension<
  E extends Extension,
  C extends Slot | Component | AnyComponent = never,
  Own extends Record<string, unknown> = Record<never, never>
>(extensionPoint: ExtensionPoint<E>, extension: Definition<E, C, Own>): E {
  return {
    ...extension,
    type: extensionPoint.extensionType,
    extensionPointIds: [extensionPoint.id]
  } as unknown as E
}
