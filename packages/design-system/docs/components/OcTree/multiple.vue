<template>
  <oc-tree
    v-model:expanded="expanded"
    v-model:selected="selected"
    aria-label="Baskets"
    class="max-w-xs"
    :data="baskets"
    id-key="name"
    :get-children="(node) => (isBasket(node) ? node.fruits : undefined)"
    :item-props="getItemProps"
    multiple
    @select="(node) => tell(`selected ${node.name}`)"
    @deselect="(node) => tell(`deselected ${node.name}`)"
  >
    <template #item="{ node }">
      <oc-icon :name="isBasket(node) ? 'shopping-basket' : 'leaf'" size="small" />
      <span class="truncate" v-text="node.name" />
    </template>
  </oc-tree>
  <p class="mt-4">Selected: {{ selected.join(', ') || 'nothing' }}.</p>
  <p>Events, the newest first: {{ events.join(', ') || 'none yet' }}.</p>
</template>

<script setup lang="ts">
import { ref, unref } from 'vue'
import type { TreeItemPropsGetter, TreeNodeId } from '@opencloud-eu/design-system/helpers'

interface Fruit {
  name: string
}

interface Basket {
  name: string
  fruits: Fruit[]
}

type Node = Basket | Fruit

const baskets = ref<Node[]>([
  { name: 'Apples', fruits: [{ name: 'Boskoop' }, { name: 'Elstar' }, { name: 'Gala' }] },
  { name: 'Pears', fruits: [{ name: 'Conference' }, { name: 'Williams' }] },
  { name: 'Mixed fruits', fruits: [] }
])

const expanded = ref<TreeNodeId[]>(['Apples', 'Pears'])
const selected = ref<TreeNodeId[]>([])
const events = ref<string[]>([])
const dragged = ref<Fruit[]>([])

const isBasket = (node: Node): node is Basket => 'fruits' in node

function tell(event: string) {
  events.value = [event, ...unref(events)].slice(0, 6)
}

function getSelectedFruits() {
  return unref(baskets)
    .filter(isBasket)
    .flatMap(({ fruits }) => fruits)
    .filter(({ name }) => unref(selected).includes(name))
}

// the browser takes a picture of the row that gets dragged, this one shows all dragged fruits
function showDragged(event: DragEvent) {
  if (unref(dragged).length < 2) {
    return
  }
  const image = document.createElement('div')
  image.className =
    'rounded-sm bg-role-secondary-container px-2 py-1 text-role-on-secondary-container'
  image.style.position = 'fixed'
  image.style.top = '-100px'
  image.textContent = unref(dragged)
    .map(({ name }) => name)
    .join(', ')
  document.body.append(image)
  event.dataTransfer?.setDragImage(image, 0, 0)
  setTimeout(() => image.remove())
}

const getItemProps: TreeItemPropsGetter<Node> = (node) => {
  if (isBasket(node)) {
    return {
      isExpandable: node.fruits.length > 0,
      drop: {
        isAllowed: () => unref(dragged).some((fruit) => !node.fruits.includes(fruit)),
        handler: (event: DragEvent, context?: { expand?: () => void }) => {
          const moving = unref(dragged)
          unref(baskets)
            .filter(isBasket)
            .forEach((basket) => {
              basket.fruits = basket.fruits.filter((fruit) => !moving.includes(fruit))
            })
          node.fruits.push(...moving)
          context?.expand?.()
        }
      }
    }
  }
  return {
    draggable: 'true',
    onDragstart: (event: DragEvent) => {
      dragged.value = unref(selected).includes(node.name) ? getSelectedFruits() : [node]
      showDragged(event)
    },
    onDragend: () => {
      dragged.value = []
    }
  }
}
</script>
