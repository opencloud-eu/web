<template>
  <router-link
    v-if="
      app &&
      place === 'topbar' &&
      (variant.startsWith('topbar') || (variant === PHONE_ICON && isTablet))
    "
    :to="app.path"
    class="flex items-center gap-2.5 no-underline hover:no-underline min-w-0"
    :style="{ color: 'var(--oc-role-on-chrome)' }"
  >
    <span
      v-if="variant.includes('divider') && variant !== PHONE_ICON"
      class="block h-6 w-px shrink-0"
      :style="{ backgroundColor: 'var(--oc-role-on-chrome)', opacity: 0.35 }"
    />
    <oc-icon
      v-if="variant.includes('icon') || variant === PHONE_ICON"
      :icon="app.icon || 'apps'"
      fill-type="line"
      :size-class="variant.includes('large') ? 'size-6' : 'size-5'"
      color="var(--oc-role-on-chrome)"
      class="shrink-0"
    />
    <span
      v-if="variant.includes('name') && variant !== PHONE_ICON"
      class="truncate leading-none"
      :class="variant.includes('large') ? 'text-xl font-semibold' : 'text-base font-medium'"
      v-text="$gettext(app.label())"
    />
  </router-link>

  <router-link
    v-if="app && place === 'sidebar' && variant.startsWith('sidebar')"
    :to="app.path"
    class="flex items-center no-underline hover:no-underline text-role-on-surface"
    :class="{
      'gap-2.5 px-4 pt-4 pb-1': variant === 'sidebar-icon-name' || variant === 'sidebar-name',
      'gap-3 mx-3 mt-3 pb-3 border-b border-role-outline-variant':
        variant === 'sidebar-icon-name-divider' ||
        variant === 'sidebar-heading' ||
        variant === PHONE_ICON,
      'px-4 pt-4 pb-0': variant === 'sidebar-caption',
      'px-4 pt-5 pb-2': variant === 'sidebar-title'
    }"
  >
    <oc-application-icon
      v-if="variant.includes('icon')"
      :icon="app.icon || 'apps'"
      :color-primary="app.color"
      class="shrink-0"
    />
    <span
      class="truncate leading-none"
      :class="{
        'text-lg font-semibold': variant === 'sidebar-icon-name' || variant === 'sidebar-name',
        'text-xl font-bold':
          variant === 'sidebar-icon-name-divider' ||
          variant === 'sidebar-heading' ||
          variant === PHONE_ICON,
        'text-xs font-semibold uppercase tracking-widest text-role-on-surface-variant':
          variant === 'sidebar-caption',
        'text-2xl font-semibold': variant === 'sidebar-title'
      }"
      v-text="$gettext(app.label())"
    />
  </router-link>

  <teleport v-if="place === 'topbar'" to="body">
    <div
      class="fixed bottom-2 right-2 z-[1000] flex flex-wrap gap-1 rounded-md p-1 text-xs shadow-md bg-role-surface-container-high"
    >
      <button
        v-for="option in VARIANTS"
        :key="option"
        type="button"
        class="rounded-sm px-2 py-1 border-0 cursor-pointer"
        :class="
          option === variant
            ? 'bg-role-secondary text-role-on-secondary'
            : 'bg-transparent text-role-on-surface'
        "
        @click="select(option)"
        v-text="option"
      />
    </div>
  </teleport>
</template>

<script lang="ts">
import { ref } from 'vue'

const VARIANTS = [
  'topbar-divider-name',
  'topbar-divider-name-large',
  'topbar-icon-name',
  'topbar-divider-icon-name',
  'topbar-icon',
  'topbar-icon-name-large',
  'sidebar-icon-name',
  'sidebar-name',
  'sidebar-icon-name-divider',
  'sidebar-heading',
  'sidebar-caption',
  'sidebar-title',
  'sidebar-icon-name-divider-phone-icon',
  'none'
] as const
type Variant = (typeof VARIANTS)[number]
const STORAGE_KEY = 'oc_proto_active_app'
const PHONE_ICON = 'sidebar-icon-name-divider-phone-icon'
const stored = localStorage.getItem(STORAGE_KEY) as Variant | null
const variant = ref<Variant>(stored && VARIANTS.includes(stored) ? stored : 'topbar-icon-name')
</script>

<script setup lang="ts">
import { computed, unref } from 'vue'
import { useExtensionRegistry, useRouter } from '@opencloud-eu/web-pkg'
import { useIsMobile } from '@opencloud-eu/design-system/composables'
import { appMenuExtensionPoint } from '../../extensionPoints'
import { routeNames } from '../../router/names'

const { place } = defineProps<{ place: 'topbar' | 'sidebar' }>()

const router = useRouter()
const extensionRegistry = useExtensionRegistry()
const { isTablet } = useIsMobile()

function select(option: Variant) {
  variant.value = option
  localStorage.setItem(STORAGE_KEY, option)
}

const app = computed(() => {
  const route = unref(router.currentRoute)
  const isRuntimePage = route.matched.some((record) =>
    Object.values(routeNames).includes(record.name?.toString())
  )
  if (isRuntimePage) {
    return undefined
  }
  const path = route.path
  return extensionRegistry
    .requestExtensions(appMenuExtensionPoint)
    .filter((item) => item.path && path.startsWith(item.path) && item.id !== 'app.files.menuItem')
    .sort((a, b) => b.path.length - a.path.length)[0]
})
</script>
