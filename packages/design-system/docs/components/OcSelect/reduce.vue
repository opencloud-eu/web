<template>
  <oc-select
    v-model="userId"
    label="Please select a user"
    :options="users"
    option-label="name"
    :reduce="(user) => user.id"
  />
  <p>Selected user id: {{ userId }}</p>
</template>

<script setup lang="ts">
import { ref } from 'vue'

interface User {
  id: number
  name: string
}

const userId = ref<number>()
const users: User[] = [
  { id: 1, name: 'Ada' },
  { id: 2, name: 'Grace' },
  { id: 3, name: 'Margaret' }
]
</script>
