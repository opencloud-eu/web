<template>
  <oc-list
    ref="tree"
    v-bind="$attrs"
    role="tree"
    class="oc-nav-tree"
    data-custom-key-bindings-disabled="true"
    @keydown="onKeydown"
    @focusin="onFocusin"
    @focusout="onFocusout"
  >
    <slot />
  </oc-list>
  <oc-hidden-announcer class="oc-nav-tree-announcer" :announcement="announcement" />
</template>

<script setup lang="ts">
import { type ComponentPublicInstance, unref, useTemplateRef } from 'vue'
import { provideNavTreeDrop, useNavTreeKeyboard } from '../../composables/sidebarNavTree'

defineOptions({ inheritAttrs: false })

const tree = useTemplateRef<ComponentPublicInstance>('tree')
// the keys of the files view (e.g. the arrows for the selection) don't apply in the tree
const { onKeydown, onFocusin, onFocusout } = useNavTreeKeyboard({ tree: () => unref(tree)?.$el })
const { announcement } = provideNavTreeDrop()
</script>
