<template>
  <div id="incoming" class="sciencemesh-app">
    <div>
      <div class="flex items-center px-4 pt-2">
        <oc-icon name="user-received" />
        <h2 class="px-2" v-text="$gettext('Accept invitations')" />
        <oc-contextual-helper class="ps-1" v-bind="helperContent" />
      </div>
      <form
        class="flex flex-col items-center justify-center p-4"
        autocomplete="off"
        @submit.prevent="acceptInvite"
      >
        <div class="w-[50%]">
          <oc-text-input
            v-model="token"
            :label="$gettext('Enter invite token')"
            :clear-button-enabled="true"
            class="mb-2"
            @update:model-value="decodeInviteToken"
          />
          <div
            :class="{
              'oc-text-input-danger': providerError && token,
              'oc-text-input-success': provider
            }"
          >
            <span v-text="$gettext('Institution:')" />
            <span v-if="!token" v-text="'-'" />
            <span v-else-if="provider" v-text="provider" />
            <span v-else v-text="$gettext('invalid invite token')" />
          </div>
          <p
            v-if="isOwnToken"
            class="text-role-error mt-1"
            v-text="$gettext('You cannot accept your own invitation.')"
          />
        </div>
        <oc-button
          size="small"
          :disabled="acceptInvitationButtonDisabled"
          class="mt-2"
          submit="submit"
        >
          <oc-icon name="add" />
          <span v-text="$gettext('Accept invitation')" />
        </oc-button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, unref } from 'vue'
import { useRoute, useRouter } from '@opencloud-eu/web-pkg'
import { useGettext } from 'vue3-gettext'
import { useInvitationAcceptance } from '../composables/useInvitationAcceptance'
import { useInviteTokensStore } from '../composables/piniaStores/inviteTokens'

const emit = defineEmits<{
  (e: 'highlightNewConnections'): void
}>()

const router = useRouter()
const route = useRoute()
const { $gettext } = useGettext()

const { acceptInvitation } = useInvitationAcceptance()
const inviteTokensStore = useInviteTokensStore()

const token = ref<string>(undefined)
const decodedToken = ref<string>(undefined)
const provider = ref<string>(undefined)
const providerError = ref(false)

const helperContent = computed(() => {
  return {
    text: $gettext(
      'Once you accept the invitation, the inviter will be added to your connections.'
    ),
    title: $gettext('Accepting invitations')
  }
})

const isAccepting = ref(false)

const isOwnToken = computed(() => inviteTokensStore.isOwnToken(unref(decodedToken)))

const acceptInvitationButtonDisabled = computed(() => {
  return !unref(decodedToken) || !unref(provider) || unref(isOwnToken) || unref(isAccepting)
})

const acceptInvite = async () => {
  if (unref(acceptInvitationButtonDisabled)) {
    return
  }
  isAccepting.value = true
  try {
    // Use shared invitation acceptance logic
    await acceptInvitation(unref(decodedToken), unref(provider))

    token.value = undefined
    provider.value = undefined

    const { token: currentToken, providerDomain, ...query } = unref(route).query
    router.replace({
      name: 'open-cloud-mesh-invitations',
      query
    })

    emit('highlightNewConnections')
  } catch (error) {
    // Error handling is already done in the shared logic, do not use showErrorMessage here
  } finally {
    isAccepting.value = false
  }
}

const decodeInviteToken = (value: string) => {
  try {
    let decoded = value.trim()

    // If value doesn't contain '@', assume it's base64 encoded
    if (!decoded.includes('@')) {
      decoded = atob(decoded)
    }

    if (!decoded.includes('@')) {
      throw new Error('Invalid token format')
    }

    const [token, serverUrl] = decoded.split('@')
    if (!token || !serverUrl) {
      throw new Error('Invalid token format')
    }

    provider.value = serverUrl
    decodedToken.value = token
    providerError.value = false
  } catch (error) {
    console.error('Failed to decode invite token:', error)
    provider.value = ''
    decodedToken.value = ''
    providerError.value = true
  }
}
</script>
