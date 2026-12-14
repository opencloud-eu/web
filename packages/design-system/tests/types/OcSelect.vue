<template>
  <oc-select v-model="option" label="Label" :options="options" />
  <oc-select v-model="selection" label="Label" :options="options" multiple />
  <oc-select v-model="word" label="Label" :options="['a', 'b']" />
  <oc-select v-model="id" label="Label" :options="options" :reduce="(o) => o.id" />
  <oc-select v-model="id" label="Label" :options="options" :reduce="getId" />
  <oc-select v-model="ids" label="Label" :options="options" :reduce="(o) => o.id" multiple />
  <oc-select label="Label" :options="options" @update:model-value="(value) => value?.name" />
  <oc-select
    label="Label"
    :options="options"
    multiple
    @update:model-value="(value) => value?.map((o) => o.name)"
  />
  <oc-select
    label="Label"
    :options="options"
    :reduce="(o) => o.id"
    @update:model-value="(value) => value?.toFixed()"
  />
  <oc-select label="Label" :options="options" :get-option-label="(o) => o.name">
    <template #option="{ name }">{{ name.toUpperCase() }}</template>
    <template #selected-option="{ name }">{{ name.toUpperCase() }}</template>
  </oc-select>

  <!-- @vue-expect-error an id is no option, it needs a reduce -->
  <oc-select v-model="id" label="Label" :options="options" />
  <!-- @vue-expect-error with a reduce to the id, an option is no value -->
  <oc-select v-model="option" label="Label" :options="options" :reduce="(o) => o.id" />
  <!-- @vue-expect-error reduce makes a number, the value is a string -->
  <oc-select v-model="word" label="Label" :options="options" :reduce="(o) => o.id" />
  <!-- @vue-expect-error a list needs multiple -->
  <oc-select v-model="selection" label="Label" :options="options" />
  <!-- @vue-expect-error a list of ids needs multiple -->
  <oc-select v-model="ids" label="Label" :options="options" :reduce="(o) => o.id" />
  <!-- @vue-expect-error with multiple, a single option is no value -->
  <oc-select v-model="option" label="Label" :options="options" multiple />
  <!-- @vue-expect-error the handler takes a string, the value is an option -->
  <oc-select label="Label" :options="options" @update:model-value="onWord" />
  <!-- @vue-expect-error the handler takes a string, the value is a number -->
  <oc-select label="Label" :options="options" :reduce="(o) => o.id" @update:model-value="onWord" />
  <!-- @vue-expect-error an option has no title -->
  <oc-select label="Label" :options="options" :get-option-label="(o) => o.title" />
</template>

<script setup lang="ts">
import { ref } from 'vue'
import OcSelect from '../../src/components/OcSelect/OcSelect.vue'

interface Option {
  id: number
  name: string
}

const options: Option[] = []
const option = ref<Option>()
const selection = ref<Option[]>([])
const id = ref<number>()
const ids = ref<number[]>([])
const word = ref<string>()

function getId(o: Option) {
  return o.id
}
function onWord(value: string | null) {
  word.value = value ?? undefined
}
</script>
