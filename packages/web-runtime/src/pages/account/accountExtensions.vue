<template>
  <div id="account-extensions">
    <account-heading
      :title="$gettext('Apps')"
      :subtitle="$gettext('Settings for your installed apps.')"
    />
    <no-content-message
      v-if="!extensionPointsWithUserPreferences.length"
      id="account-extensions-empty"
      img-src="images/illustrations/apps.svg"
    >
      <template #message>
        <span v-text="$gettext('No apps available')" />
      </template>
    </no-content-message>
    <account-table
      v-else
      :fields="[$gettext('App name'), $gettext('App value')]"
      class="account-page-extensions"
    >
      <oc-table-tr
        v-for="extensionPoint in extensionPointsWithUserPreferences"
        :key="`extension-point-preference-${extensionPoint.id}`"
        class="mb-4"
      >
        <oc-table-td>
          <account-label
            :label="$gettext(extensionPoint.userPreference.label)"
            :description="
              extensionPoint.userPreference.description &&
              $gettext(extensionPoint.userPreference.description)
            "
          />
        </oc-table-td>
        <oc-table-td>
          <extension-preference :extension-point="extensionPoint" />
        </oc-table-td>
      </oc-table-tr>
    </account-table>
  </div>
</template>
<script setup lang="ts">
import { useGettext } from 'vue3-gettext'
import ExtensionPreference from '../../components/Account/ExtensionPreference.vue'
import AccountTable from '../../components/Account/AccountTable.vue'
import AccountHeading from '../../components/Account/AccountHeading.vue'
import AccountLabel from '../../components/Account/AccountLabel.vue'
import { NoContentMessage, useExtensionRegistry } from '@opencloud-eu/web-pkg'
import { computed } from 'vue'
import { isEmpty } from 'lodash-es'

const { $gettext } = useGettext()
const extensionRegistry = useExtensionRegistry()

const extensionPointsWithUserPreferences = computed(() => {
  return extensionRegistry.getExtensionPoints().filter((extensionPoint) => {
    if (
      !Object.hasOwn(extensionPoint, 'userPreference') ||
      isEmpty(extensionPoint.userPreference)
    ) {
      return false
    }
    // a single extension leaves nothing to choose from
    return extensionRegistry.requestExtensions(extensionPoint).length > 1
  })
})
</script>
