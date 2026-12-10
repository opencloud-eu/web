<template>
  <oc-tree aria-label="Baskets" class="max-w-xs">
    <oc-tree-item
      v-for="(basket, index) in baskets"
      :key="basket.name"
      :level="0"
      :posinset="index + 1"
      :setsize="baskets.length"
      :is-expandable="basket.fruits.length > 0"
      :has-toggle="basket.fruits.length > 0"
      :is-expanded="expanded.includes(basket.name)"
      :drop="getDrop(basket)"
      @expand="expanded.push(basket.name)"
      @collapse="expanded = expanded.filter((name) => name !== basket.name)"
    >
      <oc-icon name="shopping-basket" size="small" />
      <span class="truncate" v-text="basket.name" />
      <template v-if="basket.fruits.length" #children>
        <oc-tree-item
          v-for="(fruit, fruitIndex) in basket.fruits"
          :key="fruit"
          :level="1"
          :posinset="fruitIndex + 1"
          :setsize="basket.fruits.length"
          :is-expandable="false"
          :has-toggle="false"
          draggable="true"
          @dragstart="dragged = { fruit, from: basket }"
          @dragend="dragged = null"
        >
          <span class="truncate" v-text="fruit" />
        </oc-tree-item>
      </template>
    </oc-tree-item>
  </oc-tree>
</template>

<script setup lang="ts">
import { ref } from 'vue'

interface Basket {
  name: string
  fruits: string[]
  isFull?: boolean
}

const baskets = ref<Basket[]>([
  { name: 'Apples', fruits: ['Boskoop', 'Elstar'] },
  { name: 'Pears', fruits: ['Conference'] },
  { name: 'Full basket', fruits: [], isFull: true }
])

const expanded = ref(['Apples'])
const dragged = ref<{ fruit: string; from: Basket } | null>(null)

function getDrop(basket: Basket) {
  return {
    isAllowed: () => !!dragged.value && dragged.value.from !== basket && !basket.isFull,
    notAllowedMessage: () => (basket.isFull ? 'This basket is full' : ''),
    handler: (event: DragEvent, context?: { expand?: () => void }) => {
      const { fruit, from } = dragged.value
      from.fruits = from.fruits.filter((name) => name !== fruit)
      basket.fruits.push(fruit)
      context?.expand?.()
    }
  }
}
</script>
