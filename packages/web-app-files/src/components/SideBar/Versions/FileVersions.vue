<template>
  <div id="oc-file-versions-sidebar">
    <div v-if="versions.length" class="ms-2">
      <oc-list class="oc-timeline">
        <li v-for="(item, index) in versions" :key="index">
          <div class="flex items-center justify-between gap-2">
            <div>
              <span
                class="block text-role-on-surface-variant text-sm leading-[1lh]"
                data-testid="file-versions-file-full-date"
                v-text="formatVersionDate(item)"
              />
              <div class="flex h-lh items-center gap-2 mt-1">
                <span
                  class="version-date font-semibold"
                  data-testid="file-versions-file-last-modified-date"
                  >{{ formatVersionDateRelative(item) }}</span
                >
                <span aria-hidden="true">·</span>
                <span data-testid="file-versions-file-size" v-text="formatVersionFileSize(item)" />
              </div>
            </div>
            <div class="flex shrink-0 items-center gap-2">
              <oc-button
                v-if="isRevertible"
                v-oc-tooltip="$gettext('Restore')"
                data-testid="file-versions-revert-button"
                appearance="raw"
                class="aria-disabled:opacity-60 aria-disabled:cursor-default"
                :aria-disabled="versionsLoading || undefined"
                :aria-label="
                  $gettext('Restore version from %{date}', { date: formatVersionDate(item) })
                "
                @click="revertToVersion(item)"
              >
                <oc-icon name="history" fill-type="line" />
              </oc-button>
              <oc-button
                v-oc-tooltip="$gettext('Download')"
                data-testid="file-versions-download-button"
                appearance="raw"
                class="aria-disabled:opacity-60 aria-disabled:cursor-default"
                :aria-disabled="versionsLoading || undefined"
                :aria-label="
                  $gettext('Download version from %{date}', { date: formatVersionDate(item) })
                "
                @click="downloadVersion(item)"
              >
                <oc-icon name="file-download" fill-type="line" />
              </oc-button>
            </div>
          </div>
        </li>
      </oc-list>
    </div>
    <side-bar-no-selection
      v-else
      data-testid="file-versions-no-versions"
      img-src="images/illustrations/versions.svg"
      :message="$gettext('No versions available for this file')"
    />
  </div>
</template>
<script setup lang="ts">
import {
  formatRelativeDateFromHTTP,
  formatDateFromJSDate,
  formatFileSize,
  SideBarNoSelection,
  useClientService,
  useDownloadFile,
  useMessages,
  useResourcesStore
} from '@opencloud-eu/web-pkg'
import { computed, inject, ref, Ref, unref } from 'vue'
import {
  GraphSharePermission,
  isProjectSpaceResource,
  isShareSpaceResource,
  Resource,
  SpaceResource
} from '@opencloud-eu/web-client'
import { useGettext } from 'vue3-gettext'

const { isReadOnly = false } = defineProps<{
  isReadOnly?: boolean
}>()

const clientService = useClientService()
const language = useGettext()
const { $gettext } = language
const { showErrorMessage } = useMessages()
const { downloadFile } = useDownloadFile({ clientService })
const { updateResourceField } = useResourcesStore()

const space = inject<Ref<SpaceResource>>('space')
const resource = inject<Ref<Resource>>('resource')
const versions = inject<Ref<Resource[]>>('versions')
// a reload keeps the old rows in place, their versions might be gone already
const versionsLoading = inject<Ref<boolean>>('versionsLoading', ref(false))

const isRevertible = computed(() => {
  if (isReadOnly) {
    return false
  }

  if (isShareSpaceResource(unref(space)) || isProjectSpaceResource(unref(space))) {
    return unref(space).graphPermissions.includes(GraphSharePermission.updateVersions)
  }

  return true
})

const revertToVersion = async (version: Resource) => {
  if (unref(versionsLoading)) {
    return
  }
  try {
    await clientService.webdav.restoreFileVersion(unref(space), unref(resource), version.name)
  } catch (e) {
    console.error(e)
    showErrorMessage({ title: $gettext('Failed to restore version'), errors: [e] })
    return
  }
  let restoredResource: Resource
  try {
    restoredResource = await clientService.webdav.getFileInfo(unref(space), unref(resource))
  } catch (e) {
    console.error(e)
    showErrorMessage({ title: $gettext('Failed to refresh file'), errors: [e] })
    return
  }

  const fieldsToUpdate = ['size', 'mdate'] as const
  for (const field of fieldsToUpdate) {
    if (Object.hasOwn(unref(resource), field)) {
      updateResourceField({
        id: unref(resource).id,
        field: field,
        value: restoredResource[field]
      })
    }
  }
}
const downloadVersion = (version: Resource) => {
  if (unref(versionsLoading)) {
    return
  }
  return downloadFile(unref(space), unref(resource), version.name)
}
const formatVersionDateRelative = (version: Resource) => {
  return formatRelativeDateFromHTTP(version.mdate, language.current)
}
const formatVersionDate = (version: Resource) => {
  return formatDateFromJSDate(new Date(version.mdate), language.current)
}
const formatVersionFileSize = (version: Resource) => {
  return formatFileSize(version.size, language.current)
}
</script>
