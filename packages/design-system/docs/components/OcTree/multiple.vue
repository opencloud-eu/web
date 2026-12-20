<template>
  <oc-tree
    v-model:expanded="expanded"
    v-model:selected="selected"
    aria-label="Fruits"
    class="max-w-xs"
    :data="fruits"
    id-key="name"
    label-key="name"
    multiple
    @select="(fruit) => tell(`selected ${fruit.name}`)"
    @deselect="(fruit) => tell(`deselected ${fruit.name}`)"
  />
  <p class="mt-4">Selected: {{ selected.join(', ') || 'nothing' }}.</p>
  <p>Events, the newest first: {{ events.join(', ') || 'none yet' }}.</p>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { TreeNodeId } from '@opencloud-eu/design-system/helpers'

interface Fruit {
  name: string
  children?: Fruit[]
}

const fruits: Fruit[] = [
  {
    name: 'Apples',
    children: [{ name: 'Boskoop' }, { name: 'Elstar' }, { name: 'Gala' }]
  },
  { name: 'Pears', children: [{ name: 'Conference' }, { name: 'Williams' }] },
  { name: 'Quinces' }
]

const expanded = ref<TreeNodeId[]>(['Apples', 'Pears'])
const selected = ref<TreeNodeId[]>(['Elstar'])
const events = ref<string[]>([])

function tell(event: string) {
  events.value = [event, ...events.value].slice(0, 6)
}
</script>
