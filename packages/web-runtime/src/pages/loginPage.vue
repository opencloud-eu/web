<template>
  <plain-card
    v-if="hasFailed"
    class="w-full max-w-md"
    :title="$gettext('Login failed')"
    :description="
      $gettext(
        'The login service could not be reached. Please try again. If the problem persists, contact your administrator.'
      )
    "
    icon="error-warning"
  >
    <oc-button
      class="w-full p-2"
      size="large"
      appearance="filled"
      data-testid="retry-button"
      @click="login"
    >
      {{ $gettext('Try again') }}
    </oc-button>
  </plain-card>
  <app-loading-spinner v-else />
</template>

<script setup lang="ts">
import { ref, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { queryItemAsString, useRouteQuery, AppLoadingSpinner } from '@opencloud-eu/web-pkg'
import { authService } from '../services/auth'
import PlainCard from '../components/PlainCard.vue'

const { $gettext } = useGettext()
const redirectUrl = useRouteQuery('redirectUrl')
const hasFailed = ref(false)

async function login() {
  hasFailed.value = false
  try {
    await authService.loginUser(queryItemAsString(unref(redirectUrl)))
  } catch (e) {
    console.error(e)
    hasFailed.value = true
  }
}

login()
</script>
