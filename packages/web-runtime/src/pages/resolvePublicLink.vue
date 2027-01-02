<template>
  <plain-card
    class="oc-link-resolve"
    :title="cardTitle"
    :description="cardDescription"
    :icon="cardIcon"
  >
    <p v-if="errorMessage" data-testid="error-message" class="my-0">
      {{ errorMessage }}
    </p>
    <form
      v-else-if="isPasswordRequired"
      class="flex flex-col gap-4"
      @submit.prevent="submitPassword"
    >
      <oc-text-input
        ref="passwordInput"
        v-model="password"
        :error-message="passwordErrorMessage"
        :label="passwordFieldLabel"
        type="password"
      />
      <oc-button
        appearance="filled"
        size="large"
        class="oc-login-authorize-button w-full p-2"
        :disabled="!password || resolvePublicLinkTask.isRunning"
        :show-spinner="resolvePublicLinkTask.isRunning"
        submit="submit"
      >
        <span v-text="$gettext('Continue')" />
      </oc-button>
    </form>
    <oc-spinner v-else :aria-hidden="true" />
  </plain-card>
</template>

<script setup lang="ts">
import { DavHttpError, PublicLinkType, SharePermissionBit } from '@opencloud-eu/web-client'
import { authService } from '../services/auth'
import { parsePathQuery } from '../router/helpers'

import {
  queryItemAsString,
  useAuthStore,
  useClientService,
  useLinkTargetRoute,
  useRoute,
  useRouteParam,
  useRouteQuery,
  useRouter,
  useSpacesStore
} from '@opencloud-eu/web-pkg'
import { useTask } from 'vue-concurrency'
import { ref, unref, computed, onMounted, useTemplateRef } from 'vue'
import {
  buildPublicSpaceResource,
  call,
  isPublicSpaceResource,
  PublicSpaceResource,
  Resource
} from '@opencloud-eu/web-client'
import { useGettext } from 'vue3-gettext'
import PlainCard from '../components/PlainCard.vue'

const clientService = useClientService()
const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const { $gettext } = useGettext()
const token = useRouteParam('token')
const redirectUrl = useRouteQuery('redirectUrl')
const spacesStore = useSpacesStore()

const passwordInputRef = useTemplateRef<HTMLInputElement>('passwordInput')
const password = ref('')

const isOcmLink = computed(() => {
  const split = unref(route).path.split('/')?.[1]
  return split === 'o'
})

const publicLinkType = computed<PublicLinkType>(() => {
  return unref(isOcmLink) ? 'ocm' : 'public-link'
})

const publicLinkName = computed(() => {
  return unref(isOcmLink) ? $gettext('OCM share') : $gettext('Public files')
})

const publicLinkSpace = computed(() =>
  buildPublicSpaceResource({
    id: unref(token),
    driveType: 'public',
    publicLinkType: unref(publicLinkType),
    name: unref(publicLinkName),
    ...(unref(password) && { publicLinkPassword: unref(password) })
  })
)

const item = computed(() => {
  return queryItemAsString(unref(route).params.driveAliasAndItem)
})

const detailsQuery = useRouteQuery('details')
const details = computed(() => {
  return queryItemAsString(unref(detailsQuery))
})

const openWithDefaultAppQuery = useRouteQuery('openWithDefaultApp')
const openWithDefaultApp = computed(() => queryItemAsString(unref(openWithDefaultAppQuery)))

const { getLinkTargetRoute } = useLinkTargetRoute()

const loadedSpace = ref<PublicSpaceResource>()
const isPasswordRequired = ref(false)

/**
 * The server blocks a password protected link for a while after too many wrong passwords. Another
 * attempt, even with the correct password, doesn't help and a wrong one prolongs the block.
 */
function getBlockedLinkError() {
  return new Error(
    $gettext(
      'This link is temporarily blocked after too many incorrect password attempts. Please try again later.'
    )
  )
}

const loadPublicSpaceTask = useTask(function* (signal) {
  try {
    loadedSpace.value = yield clientService.webdav.getFileInfo(
      unref(publicLinkSpace),
      {},
      { signal }
    )
  } catch (error) {
    const err = error as DavHttpError

    if (err.statusCode === 401) {
      if (err.errorCode === 'ERR_MISSING_BASIC_AUTH') {
        isPasswordRequired.value = true
      }

      return
    }
    if (err.statusCode === 404) {
      throw new Error($gettext('The resource could not be located, it may not exist anymore.'))
    }
    if (err.statusCode === 429) {
      throw getBlockedLinkError()
    }
    throw err
  }
})

/**
 * Resolves to `false` if the password couldn't be checked because of a temporary error (e.g. a 5xx
 * or a network error), so the password form stays for another try.
 */
const verifyPasswordTask = useTask(function* (signal) {
  try {
    loadedSpace.value = yield clientService.webdav.getFileInfo(
      unref(publicLinkSpace),
      {},
      { signal }
    )
  } catch (e) {
    if (e.statusCode === 401) {
      throw e
    }
    if (e.statusCode === 404) {
      throw new Error($gettext('The resource could not be located, it may not exist anymore.'))
    }
    if (e.statusCode === 429) {
      throw getBlockedLinkError()
    }
    console.error(e)
    return false
  }

  if (!isPublicSpaceResource(unref(loadedSpace))) {
    const e: any = new Error(
      $gettext('The resource could not be located, it may not exist anymore.')
    )
    e.resource = unref(loadedSpace)
    throw e
  }
  return true
})

const resolvePublicLinkTask = useTask(function* (signal, passwordRequired: boolean) {
  if (unref(isOcmLink)) {
    throw new Error($gettext('Opening files from remote is disabled'))
  }

  authService.resolvePublicLink(
    unref(token),
    passwordRequired,
    passwordRequired ? unref(password) : '',
    unref(publicLinkType)
  )

  if (passwordRequired) {
    let isPasswordChecked: boolean
    try {
      isPasswordChecked = yield verifyPasswordTask.perform()
    } catch (e) {
      authStore.clearPublicLinkContext()
      console.error(e, e.resource)
      throw e
    }
    if (!isPasswordChecked) {
      authStore.clearPublicLinkContext()
      return
    }
  }

  const url = queryItemAsString(unref(redirectUrl))
  if (url) {
    router.replace(parsePathQuery(url))
    return
  }

  if (unref(loadedSpace).publicLinkPermission === SharePermissionBit.Create) {
    router.replace({
      name: 'files-public-upload',
      params: { token: unref(token) },
      query: { fileId: unref(publicLinkSpace).fileId }
    })
    return
  }

  spacesStore.upsertSpace(unref(loadedSpace))

  const { resource, path } = yield* call(getTargetResource(signal))

  router.replace(
    getLinkTargetRoute({
      space: unref(loadedSpace),
      resource,
      path,
      openWithDefaultApp: unref(openWithDefaultApp) !== 'false',
      details: unref(details)
    })
  )
})

async function submitPassword() {
  try {
    await resolvePublicLinkTask.perform(true)
  } catch {
    // the error is shown via the task state
  }
}

/**
 * A public link to a single file has no file id of its own, while a link to a folder does.
 * The `public-link-item-type` dav property can't be used here, the server reports "folder"
 * in both cases.
 */
const isSingleFileLink = computed(() => {
  const space = unref(loadedSpace)
  return !space.fileId || space.fileId === space.id
})

/**
 * Fetches the resource at the path after the link token. Returns `undefined` if the server can't
 * find it, e.g. a path inside an encrypted vault or one that doesn't exist (anymore).
 */
async function getItemResource(signal?: AbortSignal): Promise<Resource | undefined> {
  try {
    return await clientService.webdav.getFileInfo(
      unref(publicLinkSpace),
      { path: unref(item) },
      { signal }
    )
  } catch (error) {
    if ((error as DavHttpError).statusCode === 404) {
      return undefined
    }
    throw error
  }
}

/**
 * A path after the link token resolves to the resource at that path. If the server can't find it,
 * the path is kept, so the file list (and the vault unlock guard) can handle it.
 *
 * For a public link pointing to a single file, the link root is the file itself. Since the root
 * is built as a space, the actual file resource needs to be fetched to be able to resolve the
 * app it can be opened with.
 */
const getTargetResource = async (
  signal?: AbortSignal
): Promise<{ resource: Resource; path: string }> => {
  const space = unref(loadedSpace)
  if (unref(item)) {
    const resource = await getItemResource(signal)
    if (resource) {
      return { resource, path: resource.path }
    }
  }

  if (unref(item) || !unref(isSingleFileLink)) {
    return { resource: space, path: unref(item) || '/' }
  }

  const { children } = await clientService.webdav.listFiles(unref(publicLinkSpace), {}, { signal })

  const resource = children.find(({ isFolder }) => !isFolder)
  if (!resource) {
    // fallback, the server always reports the file as a child of the link root,
    // so this shouldn't ever happen
    return { resource: space, path: '/' }
  }

  return { resource, path: resource.path }
}

const errorMessage = computed<string>(() => {
  if (resolvePublicLinkTask.isError && resolvePublicLinkTask.last.error.statusCode !== 401) {
    return resolvePublicLinkTask.last.error.message
  }

  if (loadPublicSpaceTask.isError) {
    return loadPublicSpaceTask.last.error.message
  }
  return null
})

onMounted(async () => {
  try {
    if (unref(isOcmLink)) {
      await resolvePublicLinkTask.perform(false)
      return
    }

    await loadPublicSpaceTask.perform()

    if (!unref(isPasswordRequired)) {
      await resolvePublicLinkTask.perform(false)
    }

    unref(passwordInputRef)?.focus()
  } catch (e) {
    console.error(e)
  }
})

const cardTitle = computed(() => {
  if (unref(errorMessage)) {
    return $gettext('An error occurred while loading the public link')
  }
  if (unref(isPasswordRequired)) {
    return $gettext('This link is password-protected')
  }
  return $gettext('Loading public link…')
})
const cardDescription = computed(() => {
  if (!unref(errorMessage) && unref(isPasswordRequired)) {
    return $gettext('Enter the password you received to open this link.')
  }
  return undefined
})
const cardIcon = computed(() => {
  if (unref(errorMessage)) {
    return 'error-warning'
  }
  if (unref(isPasswordRequired)) {
    return 'lock'
  }
  return undefined
})
const passwordFieldLabel = computed(() => {
  return $gettext('Password')
})
const passwordErrorMessage = computed(() => {
  if (verifyPasswordTask.isError && verifyPasswordTask.last.error.statusCode === 401) {
    return $gettext('Incorrect password')
  }
  if (verifyPasswordTask.last?.value === false) {
    return $gettext('The password could not be verified. Please try again.')
  }
  return null
})
</script>
