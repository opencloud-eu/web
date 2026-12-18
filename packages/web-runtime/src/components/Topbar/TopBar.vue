<template>
  <header
    id="oc-topbar"
    class="sticky my-1 grid z-50 items-center px-4 h-auto sm:h-13 sm:gap-10 grid-rows-[52px_auto] grid-cols-[auto_9fr_1fr]"
    :aria-label="$gettext('Top bar')"
  >
    <div class="flex items-center flex-start gap-2.5 sm:gap-5 col-1 oc-logo-wrapper">
      <custom-component-target :extension-point="topBarLeftExtensionPoint" />
      <sidebar-nav-mobile class="flex" />
      <component
        :is="logoLink ? 'a' : 'router-link'"
        v-if="!hideLogo"
        v-bind="logoLinkAttrs"
        class="shrink-0"
      >
        <picture>
          <source :srcset="logoMobileWithVersion" media="(max-width: 959px)" />
          <oc-image
            :src="logoWithVersion"
            :alt="sidebarLogoAlt"
            class="oc-logo-image align-middle ms-1 h-[28px] md:h-[36px] w-auto select-none"
          />
        </picture>
      </component>
      <div
        v-if="!hideLogo && appName && !isTablet"
        class="oc-topbar-app-name flex items-center gap-5 w-44 min-w-0"
      >
        <span class="block h-6 w-px shrink-0 bg-role-on-chrome opacity-35" aria-hidden="true" />
        <span
          class="truncate text-base font-medium text-role-on-chrome"
          :title="appName"
          v-text="appName"
        />
      </div>
    </div>
    <div class="topbar-center flex justify-end sm:justify-center col-2">
      <custom-component-target :extension-point="topBarCenterExtensionPoint" />
    </div>
    <div class="flex items-center justify-end gap-5 col-3">
      <template v-if="!isEmbedModeEnabled">
        <custom-component-target :extension-point="topBarRightExtensionPoint" />
        <feedback-link v-if="isFeedbackLinkEnabled" v-bind="feedbackLinkOptions" />
        <universal-access-dropdown v-if="isUniversalAccessEnabled" />
        <notifications v-if="isNotificationBellEnabled" />
        <side-bar-toggle
          v-if="isSideBarToggleVisible"
          :disabled="isSideBarToggleDisabled"
          class="hidden sm:flex"
        />
        <applications-menu
          v-if="appMenuExtensions.length && !isEmbedModeEnabled && !authStore.isGuestContext"
          :menu-items="appMenuExtensions"
        />
        <user-menu />
      </template>
    </div>
  </header>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, unref } from 'vue'
import { addVersionToAssetUrl } from '@opencloud-eu/design-system/helpers'
import UserMenu from './UserMenu.vue'
import Notifications from './NotificationsMenu.vue'
import FeedbackLink from './FeedbackLink.vue'
import SideBarToggle from './SideBarToggle.vue'
import UniversalAccessDropdown from './UniversalAccessDropdown.vue'
import {
  CustomComponentTarget,
  createLocationGuest,
  useAuthStore,
  useCapabilityStore,
  useConfigStore,
  useEmbedMode,
  useExtensionRegistry,
  useIsAppActive,
  useRouter,
  useThemeStore
} from '@opencloud-eu/web-pkg'
import SidebarNavMobile from '../SidebarNav/SidebarNavMobile.vue'
import { routeNames } from '../../router/names'
import {
  appMenuExtensionPoint,
  topBarCenterExtensionPoint,
  topBarLeftExtensionPoint,
  topBarRightExtensionPoint
} from '../../extensionPoints'
import { RouteRecordNormalized } from 'vue-router'
import { useGettext } from 'vue3-gettext'
import ApplicationsMenu from './ApplicationsMenu.vue'
import { useCurrentAppName } from '../../composables/appName'
import { useIsMobile } from '@opencloud-eu/design-system/composables'

const { $gettext } = useGettext()
const capabilityStore = useCapabilityStore()
const themeStore = useThemeStore()
const { currentTheme } = storeToRefs(themeStore)
const configStore = useConfigStore()
const { options: configOptions } = storeToRefs(configStore)
const extensionRegistry = useExtensionRegistry()
const isAppActive = useIsAppActive()

const authStore = useAuthStore()
const router = useRouter()
const { isEnabled: isEmbedModeEnabled } = useEmbedMode()
const appName = useCurrentAppName()
const { isTablet } = useIsMobile()

const appMenuExtensions = computed(() => {
  return extensionRegistry.requestExtensions(appMenuExtensionPoint)
})

const isRuntimeRoute = (route: Pick<RouteRecordNormalized, 'name'>) => {
  return Object.values(routeNames).includes(route.name?.toString())
}

// runtime pages (e.g. account) keep the app context in the query but are no app themselves
const isRuntimePageActive = computed(() => {
  return unref(router.currentRoute).matched.some(isRuntimeRoute)
})

// apps declare pages without a right sidebar with `meta: { hasSideBar: false }` on their route
const isSideBarToggleDisabled = computed(() => {
  return unref(isRuntimePageActive) || unref(router.currentRoute).meta?.hasSideBar === false
})

const hideLogo = computed(() => {
  return unref(configOptions).hideLogo || (unref(isAppActive) && !unref(isRuntimePageActive))
})

const isNotificationBellEnabled = computed(() => {
  return authStore.userContextReady && capabilityStore.notificationsOcsEndpoints.includes('list')
})

const homeLink = computed(() => {
  if (authStore.publicLinkContextReady && !authStore.userContextReady) {
    return {
      name: 'resolvePublicLink',
      params: { token: authStore.publicLinkToken }
    }
  }

  if (authStore.isGuestContext) {
    // other routes would only redirect the guest here
    return createLocationGuest('files-guest-shares')
  }

  return '/'
})

// an external link would navigate the embedding iframe away
const logoLink = computed(() => {
  if (unref(isEmbedModeEnabled)) {
    return undefined
  }
  return unref(currentTheme).logoLink
})

const logoLinkAttrs = computed(() => {
  if (unref(logoLink)) {
    return { href: unref(logoLink) }
  }
  return { to: unref(homeLink) }
})

const isSideBarToggleVisible = computed(() => {
  return authStore.userContextReady || authStore.publicLinkContextReady || authStore.isGuestContext
})

const sidebarLogoAlt = computed(() => {
  if (unref(logoLink)) {
    return $gettext('Navigate to %{ target }', { target: unref(logoLink) })
  }
  if (authStore.publicLinkContextReady && !authStore.userContextReady) {
    return $gettext('Navigate to public link root')
  }
  return $gettext('Navigate to personal files page')
})

const isFeedbackLinkEnabled = computed(() => {
  return !unref(configOptions).disableFeedbackLink
})

const feedbackLinkOptions = computed(() => {
  const feedback = unref(configOptions).feedbackLink
  if (!unref(isFeedbackLinkEnabled) || !feedback) {
    return {}
  }

  return {
    ...(feedback.href && { href: feedback.href }),
    ...(feedback.ariaLabel && { ariaLabel: feedback.ariaLabel }),
    ...(feedback.description && { description: feedback.description })
  }
})

const logoWithVersion = computed(() => {
  return addVersionToAssetUrl(unref(currentTheme).logo)
})

const logoMobileWithVersion = computed(() => {
  const logo = unref(currentTheme).logoMobile || unref(currentTheme).logo
  return addVersionToAssetUrl(logo)
})
const isUniversalAccessEnabled = computed(() => {
  return !!(unref(currentTheme).urls?.easyLanguage || unref(currentTheme).urls?.signLanguage)
})
</script>
<style scoped>
@reference '@opencloud-eu/design-system/tailwind';

@layer utilities {
  #oc-topbar .oc-logo-image {
    image-rendering: auto;
    image-rendering: crisp-edges;
    image-rendering: pixelated;
    image-rendering: -webkit-optimize-contrast;
  }
}
</style>
