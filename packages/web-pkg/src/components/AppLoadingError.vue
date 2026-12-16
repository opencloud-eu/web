<template>
  <div id="app-loading-error" class="flex items-center justify-center gap-2 p-4" role="alert">
    <oc-icon name="error-warning" fill-type="line" />
    <span v-text="$gettext('This part could not be loaded. Please reload the page.')" />
  </div>
</template>

<script setup lang="ts"></script>
