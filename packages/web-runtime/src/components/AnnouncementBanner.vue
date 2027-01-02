<template>
  <div
    v-if="isVisible"
    class="announcement flex items-stretch pe-4 bg-amber-400 text-amber-950"
    role="status"
  >
    <button
      v-if="hasInfo"
      type="button"
      class="announcement-text grow flex items-center gap-2 min-w-0 py-2 ps-4 pe-3 cursor-pointer text-amber-950"
      aria-haspopup="dialog"
      @click="openModal"
    >
      <oc-icon
        name="information"
        fill-type="line"
        size="small"
        color="var(--color-amber-950)"
        class="shrink-0"
      />
      <span class="text-sm font-bold truncate" :title="bannerText" v-text="bannerText" />
      <span
        class="announcement-details ms-auto shrink-0 flex items-center gap-1 text-sm font-medium"
      >
        <span v-text="$gettext('Details')" />
        <oc-icon
          name="arrow-right-s"
          fill-type="line"
          size="small"
          color="var(--color-amber-950)"
        />
      </span>
    </button>
    <div v-else class="announcement-text grow flex items-center gap-2 min-w-0 py-2 ps-4 pe-3">
      <oc-icon
        name="error-warning"
        fill-type="line"
        size="small"
        color="var(--color-amber-950)"
        class="shrink-0"
      />
      <span class="text-sm font-bold truncate" :title="bannerText" v-text="bannerText" />
    </div>
    <span
      v-if="hasInfo"
      class="shrink-0 self-center w-px h-4 me-3 bg-amber-950"
      aria-hidden="true"
    />
    <oc-button
      appearance="raw"
      no-hover
      class="announcement-dismiss shrink-0 self-center"
      :aria-label="$gettext('Dismiss announcement')"
      @click="dismissed = true"
    >
      <oc-icon name="close" fill-type="line" color="var(--color-amber-950)" />
    </oc-button>
  </div>
</template>

<script setup lang="ts">
import { computed, markRaw, ref, unref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useConfigStore, useEmbedMode, useModals } from '@opencloud-eu/web-pkg'
import { useGettext } from 'vue3-gettext'
import AnnouncementModal from './AnnouncementModal.vue'

const { $gettext } = useGettext()

const configStore = useConfigStore()
const { options } = storeToRefs(configStore)
const { dispatchModal, removeModal } = useModals()
const { isEnabled: isEmbedModeEnabled } = useEmbedMode()

// dismissal is intentionally not persisted, so the banner reappears on reload
const dismissed = ref(false)

const announcement = computed(() => unref(options).announcement)
const bannerText = computed(() => unref(announcement)?.bannerText)
const infoText = computed(() => unref(announcement)?.infoText)
const hasInfo = computed(() => !!unref(infoText))
const isVisible = computed(
  () => !unref(isEmbedModeEnabled) && !!unref(bannerText) && !unref(dismissed)
)

// a new or changed announcement (e.g. a fresh preview) should show again, even after a dismiss
watch(announcement, () => {
  dismissed.value = false
})

// the id of the open details dialog, if any
let modalId: string | undefined

// the announcement can be removed or disabled while its details are open, e.g. by an admin in
// another browser: close the dialog whenever the banner or its details aren't shown anymore
const canShowDetails = computed(() => unref(isVisible) && unref(hasInfo))
watch(canShowDetails, (canShowDetails) => {
  if (!canShowDetails && modalId) {
    removeModal(modalId)
    modalId = undefined
  }
})

function openModal() {
  const modal = dispatchModal({
    title: $gettext('Announcement'),
    customComponent: markRaw(AnnouncementModal),
    customComponentAttrs: () => ({ title: unref(bannerText), infoText: unref(infoText) }),
    hideActions: true
  })
  modalId = modal.id
}
</script>
