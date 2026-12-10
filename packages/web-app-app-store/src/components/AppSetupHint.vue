<template>
  <section
    class="app-setup-hint flex flex-col gap-3 px-3 pt-3 pb-4 rounded-xl bg-role-tertiary-container text-role-on-tertiary-container"
    :aria-labelledby="titleId"
  >
    <div class="flex items-center gap-3">
      <span
        class="inline-flex items-center justify-center shrink-0 size-10 rounded-xl bg-role-surface"
        aria-hidden="true"
      >
        <oc-icon name="error-warning" fill-type="fill" color="var(--oc-role-tertiary)" />
      </span>
      <div class="flex flex-col gap-0.5 min-w-0">
        <h2
          :id="titleId"
          class="my-0 text-base font-bold"
          v-text="$gettext('Additional setup required')"
        />
        <span
          class="text-xs text-role-on-surface-variant"
          v-text="$gettext('Needed before first use')"
        />
      </div>
    </div>
    <p
      class="my-0 text-sm"
      v-text="
        $gettext(
          'The author has marked this app as needing more than the download to work, such as additional configuration or other components installed on the server.'
        )
      "
    />
    <p
      class="my-0 text-sm"
      v-text="$gettext('Check the author\'s resources before you install it.')"
    />
  </section>
</template>

<script setup lang="ts">
import { useId } from 'vue'

const titleId = `app-setup-hint-title-${useId()}`
</script>
