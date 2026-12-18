<template>
  <oc-table-cell
    type="td"
    :align-h="alignH"
    :align-v="alignV"
    :width="width"
    :wrap="wrap"
    class="oc-td"
  >
    <slot />
  </oc-table-cell>
</template>

<script setup lang="ts">
import OcTableCell from '../OcTableCell/OcTableCell.vue'

export interface Props {
  alignH?: 'left' | 'center' | 'right'
  alignV?: 'top' | 'middle' | 'bottom'
  width?: 'auto' | 'shrink' | 'expand'
  wrap?: 'break' | 'nowrap' | 'truncate'
}

const {
  alignH = 'left',
  alignV = 'middle',
  width = 'auto',
  wrap = undefined
} = defineProps<Props>()
</script>
