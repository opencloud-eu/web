<template>
  <div id="web" class="bg-role-chrome h-dvh max-h-dvh overflow-y-hidden">
    <oc-hidden-announcer :announcement="announcement" level="polite" />
    <crash-screen v-if="crashCode" class="h-full" :code="crashCode" />
    <template v-else>
      <skip-to target="web-content-main">
        <span v-text="$gettext('Skip to main')" />
      </skip-to>
      <component :is="layout"></component>
      <modal-wrapper />
      <div id="app-runtime-drop" />
    </template>
  </div>
</template>
<script setup lang="ts">
import SkipTo from './components/SkipTo.vue'
import ModalWrapper from './components/ModalWrapper.vue'
import CrashScreen from './components/CrashScreen.vue'
import { useLayout } from './composables/layout'
import { useAppCrash } from './composables/crash'
import { useGuestSessionExpiryWarning } from './composables/guestLink'
import { onMounted, ref, unref, watch } from 'vue'
import { useEventListener } from '@vueuse/core'
import { additionalTranslations } from './helpers/additionalTranslations' // eslint-disable-line
import {
  eventBus,
  isLocationSpacesActive,
  refuseUnhandledOsFileDrop,
  useRouter,
  useThemeStore
} from '@opencloud-eu/web-pkg'
import { RouteLocation, useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useGettext } from 'vue3-gettext'

const themeStore = useThemeStore()
const language = useGettext()
const { $gettext } = language
const { currentTheme } = storeToRefs(themeStore)

const router = useRouter()
const route = useRoute()
const { layout, layoutType } = useLayout({ router })
const { crashCode } = useAppCrash()

useGuestSessionExpiryWarning()

// drop targets accept files of the operating system before the event reaches the document, the
// browser would open the rest instead of the app
useEventListener(document, ['dragenter', 'dragover', 'drop'], refuseUnhandledOsFileDrop)

const announcement = ref<string>()
let isRouteDocumentTitle = false

const extractPageTitleFromRoute = (route: RouteLocation) => {
  const routeTitle = route.meta.title ? $gettext(route.meta.title.toString()) : undefined
  if (!routeTitle) {
    return
  }
  const glue = ' - '
  const titleSegments = [routeTitle]
  return {
    shortDocumentTitle: titleSegments.join(glue),
    fullDocumentTitle: [...titleSegments, unref(currentTheme).name].join(glue)
  }
}

function announceRouteChange({
  shortDocumentTitle,
  fullDocumentTitle
}: {
  shortDocumentTitle: string
  fullDocumentTitle: string
}) {
  document.title = fullDocumentTitle
  announcement.value = $gettext('Navigated to %{ pageTitle }', { pageTitle: shortDocumentTitle })
}

function onPathChange() {
  isRouteDocumentTitle = false
  if (
    isLocationSpacesActive(router, 'files-spaces-generic') &&
    !isLocationSpacesActive(router, 'files-spaces-projects')
  ) {
    // generic space has its own logic to set the document title
    return
  }

  const extracted = extractPageTitleFromRoute(unref(route))
  if (extracted) {
    isRouteDocumentTitle = true
    announceRouteChange(extracted)
  }
}

function onDocumentTitleChanged(payload: {
  shortDocumentTitle: string
  fullDocumentTitle: string
}) {
  isRouteDocumentTitle = false
  announceRouteChange(payload)
}

watch(
  () => language.current,
  () => {
    if (!isRouteDocumentTitle) {
      return
    }
    // re-translate the route based title, without announcing a navigation
    const extracted = extractPageTitleFromRoute(unref(route))
    if (extracted) {
      document.title = extracted.fullDocumentTitle
    }
  }
)

function hideSplashLoader() {
  document.getElementById('splash-loading')?.classList.add('splash-hide')
}

watch(crashCode, (code) => {
  if (code) {
    hideSplashLoader()
  }
})

onMounted(() => {
  eventBus.subscribe('runtime.router.path-chaged.after', onPathChange)
  eventBus.subscribe('runtime.documentTitle.changed', onDocumentTitleChanged)

  if (unref(layoutType) !== 'application') {
    hideSplashLoader()
  }
})
</script>
