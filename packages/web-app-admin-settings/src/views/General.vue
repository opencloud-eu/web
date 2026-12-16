<template>
  <app-template
    ref="template"
    :breadcrumbs="[
      {
        text: $gettext('General'),
        to: { name: 'admin-settings-general' }
      }
    ]"
  >
    <template #mainContent>
      <div class="px-4 flex flex-col gap-8">
        <InfoSection />
        <AnnouncementSection v-if="canManageAnnouncement" />
      </div>
    </template>
  </app-template>
</template>

<script lang="ts">
import { defineLazyComponent } from '@opencloud-eu/web-pkg'

// lazy: the announcement editor pulls in the editor (tiptap & co)
const AnnouncementSection = defineLazyComponent(
  () => import('../components/General/AnnouncementSection.vue')
)
</script>

<script setup lang="ts">
import { computed } from 'vue'
import { useAbility } from '@opencloud-eu/web-pkg'
import AppTemplate from '../components/AppTemplate.vue'
import InfoSection from '../components/General/InfoSection.vue'

const { can } = useAbility()
const canManageAnnouncement = computed(() => can('read-all', 'Announcement'))
</script>
