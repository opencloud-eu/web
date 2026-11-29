<template>
  <main
    id="account"
    class="flex justify-center p-4 overflow-auto app-content border w-full bg-role-surface rounded-s-xl transition-all duration-350 ease-[cubic-bezier(0.34,0.11,0,1.12)]"
  >
    <div class="w-full lg:w-3/4 xl:w-1/2">
      <router-view />
    </div>
  </main>
</template>
<script setup lang="ts">
import {
  useActiveLocation,
  useCapabilityStore,
  useExtensionRegistry,
  AccountExtension
} from '@opencloud-eu/web-pkg'
import { storeToRefs } from 'pinia'
import { isLocationAccountActive } from '../../router'
import { computed, onMounted, onUnmounted, ref, unref } from 'vue'
import { preferencesPanelExtensionPoint } from '../../extensionPoints'
import { useGettext } from 'vue3-gettext'
import { useRoute } from 'vue-router'

const extensionRegistry = useExtensionRegistry()
const capabilityStore = useCapabilityStore()

const { supportRadicale } = storeToRefs(capabilityStore)
const { $gettext } = useGettext()
const preferencesPanelExtensions = ref<AccountExtension[]>([])
const route = useRoute()

const isAccountInformationActive = useActiveLocation(isLocationAccountActive, 'account-information')
const isAccountPreferencesActive = useActiveLocation(isLocationAccountActive, 'account-preferences')
const isAccountExtensionsActive = useActiveLocation(isLocationAccountActive, 'account-extensions')
const isAccountCalendarActive = useActiveLocation(isLocationAccountActive, 'account-calendar')
const isAccountGdprActive = useActiveLocation(isLocationAccountActive, 'account-gdpr')

const navItems = computed(() => {
  const baseItems = [
    {
      key: 'information',
      name: $gettext('Profile'),
      route: { name: 'account-information' },
      icon: 'id-card',
      active: unref(isAccountInformationActive),
      priority: 10
    },
    {
      key: 'preferences',
      name: $gettext('Preferences'),
      route: { name: 'account-preferences' },
      icon: 'settings-4',
      active: unref(isAccountPreferencesActive),
      priority: 20
    },
    {
      key: 'extensions',
      name: $gettext('Apps'),
      route: { name: 'account-extensions' },
      icon: 'store',
      active: unref(isAccountExtensionsActive),
      priority: 30
    },
    ...(unref(supportRadicale)
      ? [
          {
            key: 'calendar',
            name: $gettext('Calendar'),
            route: { name: 'account-calendar' },
            icon: 'calendar',
            active: unref(isAccountCalendarActive),
            priority: 40
          }
        ]
      : []),
    {
      key: 'gdpr',
      name: $gettext('GDPR'),
      route: { name: 'account-gdpr' },
      icon: 'shield-user',
      active: unref(isAccountGdprActive),
      priority: 50
    }
  ]

  const extensionItems = unref(preferencesPanelExtensions).map((ext) => ({
    key: `extension.${ext.id}`,
    name: ext.label(),
    route: {
      name: 'account-extension',
      query: { 'extension-id': ext.id }
    },
    icon: ext.icon,
    active: route.path === '/account/extension' && route.query?.['extension-id'] === ext.id
  }))

  return [...baseItems, ...extensionItems].map(({ key, ...navItem }) => {
    return {
      id: `com.github.opencloud-eu.web.account.navItems.${key}`,
      type: 'sidebarNav',
      extensionPointIds: ['app.account.navItems'],
      navItem
    }
  })
})

extensionRegistry.registerExtensions(navItems)

onMounted(() => {
  preferencesPanelExtensions.value = extensionRegistry.requestExtensions(
    preferencesPanelExtensionPoint
  )
})

onUnmounted(() => {
  extensionRegistry.unregisterExtensions(unref(navItems).map(({ id }) => id))
})
</script>
