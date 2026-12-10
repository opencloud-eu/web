<template>
  <div class="min-h-dvh overflow-y-auto flex flex-col bg-role-surface-container h-full">
    <announcement />
    <main id="web-content-main" class="flex grow items-center justify-center">
      <h1 class="sr-only" v-text="pageTitle" />
      <oc-spinner v-if="pathIsRoot" size="large" :aria-label="$gettext('Loading')" />
      <router-view v-else />
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { useRoute } from 'vue-router'
import { useRouteMeta } from '@opencloud-eu/web-pkg'
import Announcement from '../components/Announcement.vue'

const { $gettext } = useGettext()
const route = useRoute()

const title = useRouteMeta('title')

const pageTitle = computed(() => $gettext(unref(title) || ''))
const pathIsRoot = computed(() => unref(route)?.fullPath === '/')
</script>
