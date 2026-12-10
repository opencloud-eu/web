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
    <slot />
  </oc-list>
  <oc-hidden-announcer ref="announcer" class="oc-tree-announcer" />
</template>

<script setup lang="ts">
import { type ComponentPublicInstance, unref, useTemplateRef } from 'vue'
import OcHiddenAnnouncer from '../OcHiddenAnnouncer/OcHiddenAnnouncer.vue'
import OcList from '../OcList/OcList.vue'
import { provideTreeAnnouncer } from './useTreeAnnouncer'
import { useTreeKeyboard } from './useTreeKeyboard'

export interface Slots {
  /**
   * @docs The items of the first level of the tree, `oc-tree-item` components.
   */
  default?: () => unknown
}

defineOptions({ inheritAttrs: false })
defineSlots<Slots>()

const tree = useTemplateRef<ComponentPublicInstance>('tree')
const { onKeydown, onFocusin, onFocusout } = useTreeKeyboard({ tree: () => unref(tree)?.$el })
// announcing instead of binding the text, so the same hint gets read again for the next item
const announcer = useTemplateRef<InstanceType<typeof OcHiddenAnnouncer>>('announcer')
provideTreeAnnouncer((message) => unref(announcer)?.announce(message))
</script>
