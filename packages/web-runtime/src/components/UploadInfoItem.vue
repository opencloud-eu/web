<template>
  <li>
    <span class="flex items-center">
      <oc-icon
        v-if="item.status === 'error'"
        name="close"
        size-class="size-4"
        color="var(--oc-role-error)"
      />
      <oc-icon v-else-if="item.status === 'success'" name="check" size-class="size-4" />
      <oc-icon v-else-if="item.status === 'cancelled'" name="close" size-class="size-4" />
      <oc-icon v-else-if="uploadsPaused" name="pause" size-class="size-4" />
      <div v-else class="flex"><oc-spinner size="small" /></div>
      <span class="upload-info-item-status sr-only" v-text="status" />
      <resource-list-item
        v-if="item.targetRoute"
        :key="item.path"
        class="ms-2 min-w-0"
        :resource="item as Resource"
        :is-path-displayed="true"
        :is-resource-clickable="item.meta.isFolder === true"
        :parent-folder-name="parentFolderName"
        :link="resourceLink"
        :parent-folder-link="parentFolderLink"
      />
      <span v-else class="flex items-center truncate">
        <resource-icon :resource="item as Resource" size="large" class="file_info__icon mx-2" />
        <resource-name
          :name="item.name"
          :extension="item.extension"
          :type="item.type"
          full-path=""
          :is-path-displayed="false"
        />
      </span>
    </span>
    <span
      v-if="message"
      class="upload-info-message ms-1 text-sm upload-info-danger text-role-error"
      v-text="message"
    ></span>
  </li>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { isUndefined } from 'lodash-es'
import { Resource, urlJoin, extractParentFolderName } from '@opencloud-eu/web-client'
import {
  OcUppyFile,
  queryItemAsString,
  ResourceListItem,
  ResourceIcon,
  ResourceName
} from '@opencloud-eu/web-pkg'
import { RouteLocationNamedRaw } from 'vue-router'
import { useGettext } from 'vue3-gettext'
import { getUploadErrorDetails, UploadError } from '../helpers/uploadError'

export type UploadResult = OcUppyFile & {
  path?: string
  targetRoute?: RouteLocationNamedRaw
  status?: string
  filesCount?: number
  successCount?: number
  errorCount?: number
}

const {
  item,
  error = undefined,
  uploadsPaused
} = defineProps<{
  item: UploadResult
  error?: UploadError
  uploadsPaused: boolean
}>()

const { $gettext } = useGettext()

const status = computed(() => {
  switch (item.status) {
    case 'error':
      return $gettext('Failed')
    case 'success':
      return $gettext('Uploaded')
    case 'cancelled':
      return $gettext('Cancelled')
  }
  return uploadsPaused ? $gettext('Paused') : $gettext('Uploading')
})

const resourceLink = computed(() => {
  if (!item.meta.isFolder) {
    return {}
  }
  return {
    ...item.targetRoute,
    params: {
      ...item.targetRoute.params,
      driveAliasAndItem: urlJoin(
        queryItemAsString(item.targetRoute.params.driveAliasAndItem),
        item.name,
        { leadingSlash: false }
      )
    },
    query: {
      ...item.targetRoute.query,
      ...(!isUndefined(item.meta.fileId) && { fileId: item.meta.fileId })
    }
  }
})

const parentFolderLink = computed(() => ({
  ...item.targetRoute,
  query: {
    ...item.targetRoute.query,
    ...(!isUndefined(item.meta.currentFolderId) && { fileId: item.meta.currentFolderId })
  }
}))

const parentFolderName = computed(() => {
  const parentFolder = extractParentFolderName(item as Resource)
  if (parentFolder) {
    return parentFolder
  }

  if (item.meta.driveType === 'personal') {
    return $gettext('Personal')
  }

  if (item.meta.driveType === 'public') {
    return $gettext('Public link')
  }

  return item.meta.spaceName
})

const message = computed(() => {
  if (!error) {
    return undefined
  }

  const { responseCode, errorMessage } = getUploadErrorDetails(error)
  if (responseCode === 423) {
    return item.meta.isFolder
      ? $gettext("The folder you're uploading to is locked")
      : $gettext('This item is locked')
  }

  if (responseCode === 507) {
    return $gettext('Quota exceeded')
  }
  if (errorMessage) {
    return $gettext(errorMessage)
  }
  if (responseCode >= 500) {
    return $gettext('Server error (%{status}). Please try again.', {
      status: responseCode.toString()
    })
  }
  return $gettext('Unknown error')
})
</script>
