<template>
  <oc-loader v-if="isLoading" :aria-label="$gettext('Loading activities')" />
  <template v-else>
    <side-bar-no-selection
      v-if="!activities.length"
      img-src="images/illustrations/activities.svg"
      :message="$gettext('No activities')"
    />
    <div v-else class="ms-2">
      <oc-list class="oc-timeline wrap-anywhere">
        <li v-for="activity in activities" :key="activity.id">
          <span
            class="text-role-on-surface-variant text-sm leading-[1lh]"
            v-text="getTimeFromActivity(activity)"
          />
          <div class="flex items-start mt-1">
            <oc-avatars
              :items="getAvatarsFromActivity(activity)"
              class="me-1 inline-flex h-lh shrink-0 items-center"
              stacked
              gap-size="small"
              :width="16.8"
              icon-size="xsmall"
            >
              <template #userAvatars="{ avatars, width }">
                <user-avatar
                  v-for="avatar in avatars"
                  :key="avatar.userId"
                  :user-id="avatar.userId"
                  :user-name="avatar.userName"
                  :width="width"
                />
              </template>
            </oc-avatars>
            <!-- activity texts come from the server in their own language -->
            <span
              class="text-role-on-surface-variant"
              dir="auto"
              v-html="getHtmlFromActivity(activity)"
            />
          </div>
        </li>
      </oc-list>
      <p class="text-role-on-surface-variant text-sm" v-text="activitiesFooterText" />
    </div>
  </template>
</template>

<script setup lang="ts">
import { computed, inject, Ref, ref, unref, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import {
  VaultEngine,
  formatDateFromDateTime,
  getVaultClaim,
  resolveVaultEngine,
  useClientService,
  useExtensionRegistry,
  useGetMatchingSpace,
  SideBarNoSelection,
  UserAvatar
} from '@opencloud-eu/web-pkg'
import { useTask } from 'vue-concurrency'
import { call, Resource } from '@opencloud-eu/web-client'
import { DateTime } from 'luxon'
import { Activity } from '@opencloud-eu/web-client/graph/generated'
import escapeHtml from 'lodash-es/escape'

const { $ngettext, current: currentLanguage } = useGettext()
const clientService = useClientService()
const extensionRegistry = useExtensionRegistry()
const { getMatchingSpace } = useGetMatchingSpace()
const resource = inject<Ref<Resource>>('resource')
const activities = ref<Activity[]>([])
const activitiesLimit = 200

// Inside an unlocked vault the activity feed carries the encrypted blob names
// the server stores. Decrypt every resource-name variable in place so the
// feed reads like the user's cleartext file names. user/sharee are people and
// never encrypted; cleartext segments (the vault root, a parent folder) make
// decryptPath throw on the base32 decode, so we keep them as-is.
const decryptActivityNames = async (items: Activity[], engine: VaultEngine) => {
  for (const activity of items) {
    const variables = activity.template?.variables as Record<string, any> | undefined
    if (!variables) {
      continue
    }
    for (const [key, value] of Object.entries(variables)) {
      if (key === 'user' || key === 'sharee' || !value) {
        continue
      }
      for (const field of ['name', 'displayName'] as const) {
        if (typeof value[field] !== 'string') {
          continue
        }
        try {
          // a resource name is a one-segment relative path
          value[field] = await engine.decryptPath(value[field])
        } catch {
          // not a vault-encrypted segment - leave it untouched
        }
      }
    }
  }
}

const activitiesFooterText = computed(() => {
  return $ngettext(
    'Showing %{activitiesCount} activity',
    'Showing %{activitiesCount} activities',
    unref(activities).length,
    {
      activitiesCount: unref(activities).length.toString()
    }
  )
})

const loadActivitiesTask = useTask(function* (signal) {
  const loaded = yield* call(
    clientService.graphAuthenticated.activities.listActivities(
      `itemid:${unref(resource).fileId} AND limit:${activitiesLimit} AND sort:desc`,
      { signal }
    )
  )

  // Only resolve the (possibly index-loading) engine and decrypt names when
  // the vault scheme actually encrypts names. A content-only scheme leaves
  // activity names in clear text, so there is nothing to decrypt and no need
  // to touch the engine at all. claimsPath is a cheap, sync, engine-free check.
  const res = unref(resource)
  const space = res ? getMatchingSpace(res) : null
  const claim = space ? getVaultClaim(extensionRegistry, space, res.path) : null
  if (claim?.encryptsNames) {
    const vaultEngine = yield* call(resolveVaultEngine(extensionRegistry, space, res.path))
    if (vaultEngine) {
      yield* call(decryptActivityNames(loaded, vaultEngine))
    }
  }

  activities.value = loaded
}).restartable()

const isLoading = computed(() => {
  return loadActivitiesTask.isRunning || !loadActivitiesTask.last
})

// interpolate in a single pass, so placeholders inside the inserted values
// (e.g. a file named "{user}") are not interpolated again
const getHtmlFromActivity = (activity: Activity) => {
  // FIXME: graph sdk type is wrong
  const variables = activity.template.variables as Record<string, any>
  return escapeHtml(activity.template.message).replace(/\{(\w+)\}/g, (placeholder, key: string) => {
    const value = variables[key]
    if (!value) {
      return placeholder
    }
    const escapedValue = escapeHtml(value.displayName || value.name)
    return `<span class="font-medium text-role-on-surface">${escapedValue}</span>`
  })
}

const getAvatarsFromActivity = (activity: Activity) => {
  const avatars = []

  for (const key of ['user', 'sharee']) {
    // FIXME: graph sdk type is wrong
    const entry = (activity.template.variables as Record<string, any>)[key]
    if (entry) {
      avatars.push({
        userName: entry.displayName,
        displayName: entry.displayName,
        userId: entry.id,
        avatarType: entry.shareType || 'user'
      })
    }
  }

  return avatars
}

const getTimeFromActivity = (activity: Activity) => {
  const dateTime = DateTime.fromISO(activity.times.recordedTime)
  return formatDateFromDateTime(dateTime, currentLanguage)
}

watch(
  resource,
  () => {
    loadActivitiesTask.perform()
  },
  {
    immediate: true,
    deep: true
  }
)
</script>
