<template>
  <div class="h-32">
    <oc-range v-model="value" label="Volume" :min="0" :max="100" vertical hide-label />
  </div>

  <p>Selected value: {{ value }}</p>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const value = ref(50)
</script>
