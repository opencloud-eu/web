<template>
  <div
    class="min-h-dvh overflow-y-auto flex flex-col bg-gradient-to-br from-role-surface-container to-role-surface-container-highest dark:to-role-surface-container-lowest"
    :style="backgroundImgStyle"
  >
    <slot name="banner" />
    <div class="relative z-1 grow flex flex-col items-center justify-center gap-8 p-4">
      <main id="web-content-main" class="w-full flex flex-col items-center gap-8">
        <h1 class="sr-only" v-text="title" />
        <img
          v-if="logoImg"
          :src="logoImg"
          alt=""
          :aria-hidden="true"
          class="h-8 sm:h-10 w-auto max-w-full"
        />
        <slot />
      </main>
      <footer v-if="footerSlogan">
        <p class="my-0 text-sm text-role-on-surface-variant text-center" v-text="footerSlogan" />
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, unref } from 'vue'
import { useThemeStore } from '@opencloud-eu/web-pkg'
import { addVersionToAssetUrl } from '@opencloud-eu/design-system/helpers'

defineProps<{
  title: string
}>()

defineSlots<{
  default?: () => unknown
  banner?: () => unknown
}>()

const themeStore = useThemeStore()
const { currentTheme } = storeToRefs(themeStore)

const backgroundImg = computed(() => unref(currentTheme)?.background)
const backgroundImgStyle = computed(() => {
  return unref(backgroundImg) ? { backgroundImage: `url(${unref(backgroundImg)})` } : {}
})
const logoImg = computed(() => {
  const logo = unref(currentTheme)?.logo
  return logo ? addVersionToAssetUrl(logo) : null
})
const footerSlogan = computed(() => unref(currentTheme)?.slogan)
</script>
