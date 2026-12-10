<template>
  <oc-tree aria-label="Fruits" class="max-w-xs">
    <oc-tree-item
      v-for="(node, index) in nodes"
      :key="node.name"
      :level="0"
      :posinset="index + 1"
      :setsize="nodes.length"
      :is-expandable="node.children.length > 0"
      :has-toggle="node.children.length > 0"
      :is-expanded="expanded.includes(node.name)"
      :is-selected="selected === node.name"
      @expand="expanded.push(node.name)"
      @collapse="expanded = expanded.filter((name) => name !== node.name)"
      @select="selected = node.name"
    >
      <span class="truncate" v-text="node.name" />
      <template v-if="node.children.length" #children>
        <oc-tree-item
          v-for="(child, childIndex) in node.children"
          :key="child"
          :level="1"
          :posinset="childIndex + 1"
          :setsize="node.children.length"
          :is-expandable="false"
          :has-toggle="false"
          :is-selected="selected === child"
          @select="selected = child"
        >
          <span class="truncate" v-text="child" />
        </oc-tree-item>
      </template>
    </oc-tree-item>
  </oc-tree>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const nodes = [
  { name: 'Apples', children: ['Boskoop', 'Elstar'] },
  { name: 'Pears', children: ['Conference'] },
  { name: 'Quinces', children: [] }
]

const expanded = ref(['Apples'])
const selected = ref('Elstar')
</script>
