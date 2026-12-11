<template>
  <div class="flex">
    <oc-button
      v-oc-tooltip="descriptionOrFallback"
      type="a"
      :href="hrefOrFallback"
      target="_blank"
      appearance="raw-inverse"
      color-role="chrome"
      class="p-0.5 -m-0.5"
      :aria-label="ariaLabelOrFallback"
      aria-describedby="oc-feedback-link-description"
      no-hover
    >
      <oc-icon name="feedback" fill-type="line" />
    </oc-button>
    <!-- only read via aria-describedby, not a second time while browsing -->
    <p
      id="oc-feedback-link-description"
      class="sr-only"
      aria-hidden="true"
      v-text="descriptionOrFallback"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useGettext } from 'vue3-gettext'

const {
  href = undefined,
  ariaLabel = undefined,
  description = undefined
} = defineProps<{
  href?: string
  ariaLabel?: string
  description?: string
}>()

const { $gettext } = useGettext()

const hrefOrFallback = computed(() => href || 'https://opencloud.eu/feedback-web')
const ariaLabelOrFallback = computed(() => ariaLabel || $gettext('Share improvement ideas'))
const descriptionOrFallback = computed(() => description || $gettext('Share improvement ideas'))
</script>
