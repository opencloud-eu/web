<template>
  <plain-shell id="crash-screen" :title="$gettext('Error')">
    <plain-card
      class="w-full max-w-md"
      icon="error-warning"
      :title="$gettext('Something went wrong')"
      :description="
        $gettext(
          'The application could not be loaded. Please reload the page. If the problem persists, contact your administrator.'
        )
      "
    >
      <p
        class="crash-screen-code my-0 text-sm text-role-on-surface-variant"
        v-text="$gettext('Error code: %{code}', { code })"
      />
      <oc-button
        class="crash-screen-reload w-full p-2"
        size="large"
        appearance="filled"
        @click="reload"
      >
        {{ $gettext('Reload') }}
      </oc-button>
    </plain-card>
  </plain-shell>
</template>

<script setup lang="ts">
import PlainCard from './PlainCard.vue'
import PlainShell from './PlainShell.vue'
import { CrashCode } from '../composables/crash'

const { code } = defineProps<{
  code: CrashCode
}>()

function reload() {
  window.location.reload()
}
</script>
