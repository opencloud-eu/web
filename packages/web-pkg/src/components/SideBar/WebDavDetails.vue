<template>
  <dt>{{ $gettext('WebDAV path') }}</dt>
  <dd class="flex">
    <div class="truncate" :title="webDavPath" v-text="webDavPath" />
    <oc-button
      v-oc-tooltip="$gettext('Copy WebDAV path')"
      class="ms-2"
      appearance="raw"
      size="small"
      :aria-label="$gettext('Copy WebDAV path to clipboard')"
      no-hover
      @click="copyWebDAVPathToClipboard"
    >
      <oc-icon :name="copyWebDAVPathIcon" />
    </oc-button>
  </dd>
  <dt>{{ $gettext('WebDAV URL') }}</dt>
  <dd class="flex">
    <div class="truncate" :title="webDavUrl" v-text="webDavUrl" />
    <oc-button
      v-oc-tooltip="$gettext('Copy WebDAV URL')"
      class="ms-2"
      appearance="raw"
      size="small"
      :aria-label="$gettext('Copy WebDAV URL to clipboard')"
      no-hover
      @click="copyWebDAVUrlToClipboard"
    >
      <oc-icon :name="copyWebDAVUrlIcon" />
    </oc-button>
    <oc-hidden-announcer ref="copiedAnnouncer" />
  </dd>
</template>

<script setup lang="ts">
import { inject, Ref, computed, unref, useTemplateRef } from 'vue'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { encodePath } from '../../utils'
import { useGettext } from 'vue3-gettext'
import { useClipboard } from '@vueuse/core'

const { space } = defineProps<{
  space: SpaceResource
}>()

const resource = inject<Ref<Resource>>('resource')
const { $gettext } = useGettext()
const { copy: copyWebDAVPath, copied: webDAVPathCopied } = useClipboard({ legacy: true })
const { copy: copyWebDAVUrl, copied: webDAVUrlCopied } = useClipboard({ legacy: true })
const copyWebDAVPathIcon = computed(() => (unref(webDAVPathCopied) ? 'check' : 'file-copy'))
const copyWebDAVUrlIcon = computed(() => (unref(webDAVUrlCopied) ? 'check' : 'file-copy'))
const copiedAnnouncer = useTemplateRef('copiedAnnouncer')

const webDavPath = computed(() => {
  return encodePath(unref(resource).webDavPath)
})
const webDavUrl = computed(() => {
  return space?.getWebDavUrl({ path: encodePath(unref(resource).path) })
})

function announceCopied() {
  unref(copiedAnnouncer)?.announce($gettext('Copied to clipboard!'))
}

async function copyWebDAVPathToClipboard() {
  await copyWebDAVPath(unref(webDavPath))
  if (!unref(webDAVPathCopied)) {
    return
  }
  announceCopied()
}

async function copyWebDAVUrlToClipboard() {
  await copyWebDAVUrl(unref(webDavUrl))
  if (!unref(webDAVUrlCopied)) {
    return
  }
  announceCopied()
}
</script>
