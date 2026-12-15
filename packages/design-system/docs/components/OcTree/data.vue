<template>
  <oc-tree
    v-model:expanded="expanded"
    v-model:selected="selected"
    aria-label="Fruits"
    class="max-w-xs"
    :data="fruits"
    id-key="name"
    :item-props="getItemProps"
    :load-children="loadChildren"
  >
    <template #item="{ node }">
      <oc-icon :name="node.children || node.isLazy ? 'folder' : 'leaf'" size="small" />
      <span class="truncate" v-text="node.name" />
    </template>
  </oc-tree>
  <p class="mt-4">Expanded: {{ expanded.join(', ') }}. Selected: {{ selected }}.</p>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { TreeItemPropsGetter, TreeNodeId } from '@opencloud-eu/design-system/helpers'

interface Fruit {
  name: string
  isLazy?: boolean
  children?: Fruit[]
}

const fruits = ref<Fruit[]>([
  {
    name: 'Apples',
    children: [{ name: 'Boskoop' }, { name: 'Elstar', children: [{ name: 'Red Elstar' }] }]
  },
  { name: 'Pears', isLazy: true },
  { name: 'Quinces' }
])

const expanded = ref<TreeNodeId[]>(['Apples'])
const selected = ref<TreeNodeId>('Boskoop')

const getItemProps: TreeItemPropsGetter<Fruit> = (fruit) => {
  return { isExpandable: fruit.isLazy || !!fruit.children?.length }
}

function loadChildren(fruit: Fruit) {
  if (!fruit.isLazy) {
    return
  }
  return new Promise<Fruit[]>((resolve) => {
    setTimeout(() => resolve([{ name: 'Conference' }, { name: 'Williams' }]), 1000)
  })
}
</script>
