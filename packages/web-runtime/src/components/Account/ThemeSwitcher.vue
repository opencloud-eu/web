<template>
  <div>
    <oc-select
      :model-value="currentThemeOrAuto"
      :label="$gettext('Theme')"
      :label-hidden="true"
      :clearable="false"
      :options="availableThemesAndAuto"
      option-label="label"
      @update:model-value="updateTheme"
    />
  </div>
</template>
<script setup lang="ts">
import { computed, ref, unref } from 'vue'
import { useMessages, useThemeStore, WebThemeType } from '@opencloud-eu/web-pkg'
import { storeToRefs } from 'pinia'
import { useGettext } from 'vue3-gettext'

const themeStore = useThemeStore()
const { showMessage } = useMessages()
const { $gettext } = useGettext()
const autoTheme = computed(() => ({ label: $gettext('Auto (same as system)') }))
const { availableThemes, currentTheme } = storeToRefs(themeStore)
type AutoTheme = { label: string }
type ThemeOption = WebThemeType | AutoTheme
const currentThemeSelection = ref<ThemeOption>()

const { setAndApplyTheme, setAutoSystemTheme, isCurrentThemeAutoSystem } = themeStore

function isAutoTheme(theme: ThemeOption): theme is AutoTheme {
  return theme === unref(autoTheme)
}

const updateTheme = (newTheme: ThemeOption) => {
  currentThemeSelection.value = newTheme
  showMessage({ title: $gettext('Preference saved.') })
  if (isAutoTheme(newTheme)) {
    return setAutoSystemTheme()
  }
  setAndApplyTheme(newTheme)
}

const currentThemeOrAuto = computed(() => {
  if (unref(currentThemeSelection)) {
    return unref(currentThemeSelection)
  }
  if (unref(isCurrentThemeAutoSystem)) {
    return unref(autoTheme)
  }
  return unref(currentTheme)
})
const availableThemesAndAuto = computed(() => [unref(autoTheme), ...unref(availableThemes)])
</script>
