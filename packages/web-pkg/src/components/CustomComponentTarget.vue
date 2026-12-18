<template>
  <component
    :is="extension.content"
    v-for="extension in extensions"
    :key="`custom-component-${extension.id}`"
    v-bind="mergeProps($attrs, { ...extension.componentProps?.(), ...componentProps })"
  >
    <template v-for="(_, name) in $slots" #[name]="slotProps">
      <slot :name="name as keyof Slots" v-bind="slotProps" />
    </template>
  </component>
</template>

<script setup lang="ts" generic="T extends AnyComponent = AnyComponent">
import { computed, mergeProps, unref, type AllowedComponentProps } from 'vue'
import type { ComponentProps, ComponentSlots } from 'vue-component-type-helpers'
import {
  AnyComponent,
  CustomComponentExtension,
  DescribedComponent,
  ExtensionPoint,
  useExtensionPreferencesStore,
  useExtensionRegistry
} from '../composables'

defineOptions({ inheritAttrs: false })

type Props = ComponentProps<DescribedComponent<T>> & AllowedComponentProps
type Slots = ComponentSlots<DescribedComponent<T>>

const props = defineProps<
  {
    extensionPoint: ExtensionPoint<CustomComponentExtension<T>>
    componentProps?: Props
  } & /* @vue-ignore */ {
    [K in Record<never, never> extends Props ? never : 'componentProps']: Props
  }
>()
defineSlots<Slots>()

const extensionRegistry = useExtensionRegistry()
const extensionPreferences = useExtensionPreferencesStore()

const allExtensions = computed(() => {
  return extensionRegistry.requestExtensions<CustomComponentExtension<T>>(props.extensionPoint)
})

const defaultExtensionIds = extensionPreferences.extractDefaultExtensionIds(
  props.extensionPoint,
  unref(allExtensions)
)

const extensions = computed<CustomComponentExtension<T>[]>(() => {
  // TODO: for `multiple` we want to respect the selected extensions as well in the future.
  if (props.extensionPoint.multiple || unref(allExtensions).length <= 1) {
    return unref(allExtensions)
  }

  const preference = extensionPreferences.getExtensionPreference(
    props.extensionPoint.id,
    defaultExtensionIds
  )
  if (preference.selectedExtensionIds.length) {
    return [
      unref(allExtensions).find((extension) =>
        preference.selectedExtensionIds.includes(extension.id)
      ) || unref(allExtensions)[0]
    ]
  }

  // if no user preference and no default provided, return the first one.
  return [unref(allExtensions)[0]]
})
</script>
