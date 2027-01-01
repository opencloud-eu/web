<template>
  <div v-if="isLoading" class="size-full flex justify-center items-center">
    <oc-spinner size="large" />
  </div>
  <iframe
    v-else-if="appUrl && method === 'GET'"
    ref="appIframe"
    :src="appUrl"
    class="size-full"
    :title="iFrameTitle"
    allowfullscreen
    :allow="iframeAllow"
  />
  <div v-if="appUrl && method === 'POST' && formParameters" class="size-full">
    <form :action="appUrl" target="app-iframe" method="post">
      <input ref="subm" type="submit" :value="formParameters" class="hidden" />
      <div v-for="(item, key, index) in formParameters" :key="index">
        <input :name="key" :value="item" type="hidden" />
      </div>
      <input
        v-if="isCollabora"
        name="ui_defaults"
        :value="getCollaboraUiDefaults()"
        type="hidden"
      />
      <input v-if="isCollabora" name="css_variables" :value="getCollaboraCss()" type="hidden" />
    </form>
    <iframe
      ref="appIframe"
      name="app-iframe"
      class="size-full"
      :title="iFrameTitle"
      allowfullscreen
      :allow="iframeAllow"
    />
  </div>
</template>

<script setup lang="ts">
import { stringify } from 'qs'
import {
  computed,
  unref,
  nextTick,
  ref,
  toRef,
  onMounted,
  useTemplateRef,
  onBeforeUnmount
} from 'vue'
import { useTask } from 'vue-concurrency'
import { useGettext } from 'vue3-gettext'
import {
  GraphSharePermission,
  isProjectSpaceResource,
  isPublicSpaceResource,
  isShareSpaceResource
} from '@opencloud-eu/web-client'
import { urlJoin } from '@opencloud-eu/web-client'
import {
  AppWrapperSlotProps,
  isMessageFromIframe,
  useCapabilityStore,
  useConfigStore,
  useMessages,
  useRequest,
  useAppProviderService,
  useRoute,
  queryItemAsString,
  useRouteQuery,
  getSharedDriveItem,
  setCurrentUserShareSpacePermissions,
  useSpacesStore,
  useClientService,
  useSharesStore,
  useThemeStore
} from '@opencloud-eu/web-pkg'
import { useIsMobile } from '@opencloud-eu/design-system/composables'
import { storeToRefs } from 'pinia'
import {
  useCollaboraPostMessages,
  type CollaboraAccessToken
} from './composables/useCollaboraPostMessages'

const iframeAllow = 'camera *; clipboard-read *; clipboard-write *'

const { space, resource, isReadOnly } =
  defineProps<Pick<AppWrapperSlotProps, 'space' | 'resource' | 'isReadOnly'>>()

const emit = defineEmits<{
  (e: 'save'): void
  (e: 'close'): void
}>()

const language = useGettext()
const { $gettext } = language
const { showErrorMessage } = useMessages()
const capabilityStore = useCapabilityStore()
const configStore = useConfigStore()
const route = useRoute()
const appProviderService = useAppProviderService()
const { makeRequest } = useRequest()
const spacesStore = useSpacesStore()
const sharesStore = useSharesStore()
const { graphAuthenticated: graphClient } = useClientService()
const themeStore = useThemeStore()
const { isMobile } = useIsMobile()
const { currentTheme } = storeToRefs(themeStore)

const viewModeQuery = useRouteQuery('view_mode')
const viewModeQueryValue = computed(() => {
  return queryItemAsString(unref(viewModeQuery))
})

const templateIdQuery = useRouteQuery('templateId')
const templateIdQueryValue = computed(() => {
  return queryItemAsString(unref(templateIdQuery))
})

const appName = computed(() => {
  const lowerCaseAppName = unref(route)
    .name.toString()
    .replace('external-', '')
    .replace('-apps', '')
  return appProviderService.appNames.find((appName) => appName.toLowerCase() === lowerCaseAppName)
})

const appUrl = ref<string>()
const formParameters = ref<Record<string, string>>({})
const method = ref<string>()
const loadedViewMode = ref<string>()
const subm = useTemplateRef('subm')
const isLoading = computed(() => loadAppUrl.isRunning || getSharedDriveItemTask.isRunning)

const iFrameTitle = computed(() => {
  return $gettext('"%{appName}" app content area', {
    appName: unref(appName)
  })
})

const errorPopup = (error: string) => {
  showErrorMessage({
    title: $gettext('An error occurred'),
    desc: error,
    errors: [new Error(error)]
  })
}

const getCollaboraUiDefaults = () => {
  const theme = unref(currentTheme).isDark ? 'dark' : 'light'
  return `UITheme=${theme}`
}

const getCollaboraCss = () => {
  const { roles } = unref(currentTheme).designTokens

  // map collabora colors to oc colors
  // https://github.com/CollaboraOnline/online/blob/main/browser/css/color-palette.css
  const colorMap = {
    '--color-main-text': roles.onSurface,
    '--co-body-bg': roles.chrome,
    '--co-color-main-text': roles.onChrome,
    '--co-color-background-light': roles.surfaceContainer,
    '--co-primary-element': roles.primary,
    '--color-background-dark': roles.surfaceContainerHigh,
    '--color-background-darker': roles.surfaceContainerHighest,
    '--color-primary-lighter': roles.primaryContainerLow,
    '--color-canvas': roles.surfaceContainerHighest,
    '--color-border': roles.outlineVariant,
    '--co-border-radius': '5px'
  }

  return Object.entries(colorMap)
    .map(([key, value]) => `${key}=${value}`)
    .join(';')
}

function getAppOpenUrl(viewMode: string): string {
  const fileId = resource.fileId
  const baseUrl = urlJoin(configStore.serverUrl, capabilityStore.filesAppProviders[0].open_url)

  const query = stringify({
    file_id: fileId,
    lang: language.current,
    ...(unref(appName) && { app_name: encodeURIComponent(unref(appName)) }),
    ...(viewMode && { view_mode: viewMode }),
    ...(unref(templateIdQueryValue) && { template_id: unref(templateIdQueryValue) }),
    ...(unref(isMobile) && { mobile: true })
  })

  return `${baseUrl}?${query}`
}

const loadAppUrl = useTask(function* (signal, viewMode: string) {
  try {
    if (isReadOnly && viewMode === 'write') {
      showErrorMessage({ title: $gettext('Cannot open file in edit mode as it is read-only') })
      return
    }

    const response = yield makeRequest('POST', getAppOpenUrl(viewMode), {
      validateStatus: () => true,
      signal
    })

    if (response.status !== 200) {
      switch (response.status) {
        case 425:
          errorPopup(
            $gettext(
              'This file is currently being processed and is not yet available for use. Please try again shortly.'
            )
          )
          break
        default:
          errorPopup(response.data?.message)
      }

      throw new Error('Error fetching app information')
    }

    if (!response.data.app_url || !response.data.method) {
      throw new Error('Error in app server response')
    }

    loadedViewMode.value = viewMode
    appUrl.value = response.data.app_url
    method.value = response.data.method

    if (response.data.form_parameters) {
      formParameters.value = response.data.form_parameters
    }

    if (method.value === 'POST' && formParameters.value) {
      yield nextTick()
      unref(subm).click()
    }
  } catch (e) {
    console.error('web-app-external error', e)
    throw e
  }
}).restartable()

async function refreshCollaboraAccessToken(): Promise<CollaboraAccessToken> {
  const viewMode = unref(loadedViewMode)
  if (!viewMode) {
    throw new Error('Cannot refresh the access token before the app has been loaded')
  }

  // app/open returns a new WOPI access token and its absolute expiry timestamp for the same session.
  const response = await makeRequest('POST', getAppOpenUrl(viewMode))
  const parameters = response.data?.form_parameters
  if (response.status !== 200 || !parameters?.access_token || !parameters?.access_token_ttl) {
    throw new Error('Error refreshing app access token')
  }

  return { token: parameters.access_token, ttl: parameters.access_token_ttl }
}

const getSharedDriveItemTask = useTask(function* (signal) {
  try {
    return getSharedDriveItem({ graphClient, spacesStore, space, signal })
  } catch (e) {
    console.error(e)
  }
})

const determineOpenAsPreview = (appName: string) => {
  const openAsPreview = configStore.options.editor.openAsPreview
  return openAsPreview === true || (Array.isArray(openAsPreview) && openAsPreview.includes(appName))
}

const isCollabora = unref(appName)?.toLowerCase()?.startsWith('collabora')

const appIframeRef = useTemplateRef<HTMLIFrameElement>('appIframe')

// switch to write mode when edit is clicked
const catchClickMicrosoftEdit = (event: MessageEvent) => {
  if (!isMessageFromIframe(event, unref(appIframeRef))) {
    return
  }

  try {
    if (JSON.parse(event.data)?.MessageId === 'UI_Edit') {
      loadAppUrl.perform('write')
    }
  } catch {}
}

const { handlePostMessagesCollabora } = useCollaboraPostMessages({
  space: toRef(() => space),
  resource: toRef(() => resource),
  appIframeRef,
  appName,
  onClose: () => emit('close'),
  refreshAccessToken: refreshCollaboraAccessToken
})

// scrolling past the end of the cross-origin iframe chains to the page root and makes it bounce
const rootStyle = document.documentElement.style
let previousRootOverscroll = ''

onMounted(() => {
  previousRootOverscroll = rootStyle.getPropertyValue('overscroll-behavior-y')
  rootStyle.setProperty('overscroll-behavior-y', 'none')

  if (determineOpenAsPreview(unref(appName))) {
    window.addEventListener('message', catchClickMicrosoftEdit)
  } else {
    window.removeEventListener('message', catchClickMicrosoftEdit)
  }

  if (isCollabora) {
    window.addEventListener('message', handlePostMessagesCollabora)
  }
})
onBeforeUnmount(() => {
  rootStyle.setProperty('overscroll-behavior-y', previousRootOverscroll)
  window.removeEventListener('message', catchClickMicrosoftEdit)
  if (isCollabora) {
    window.removeEventListener('message', handlePostMessagesCollabora)
  }
})

async function loadApp() {
  let viewMode = 'read'

  if (isShareSpaceResource(space)) {
    // load graph permissions if not already loaded
    if (space.graphPermissions === undefined) {
      const sharedDriveItem = await getSharedDriveItemTask.perform()
      setCurrentUserShareSpacePermissions({
        sharesStore,
        spacesStore,
        space,
        sharedDriveItem
      })
    }

    if (!space.graphPermissions?.includes(GraphSharePermission.readContent)) {
      // secure view
      viewMode = 'view'
    }
  }

  if (!isReadOnly) {
    viewMode = unref(viewModeQueryValue) || 'write'
  }

  if (
    determineOpenAsPreview(unref(appName)) &&
    (isShareSpaceResource(space) || isPublicSpaceResource(space) || isProjectSpaceResource(space))
  ) {
    viewMode = 'view'
  }
  loadAppUrl.perform(viewMode)
}

loadApp()
</script>
