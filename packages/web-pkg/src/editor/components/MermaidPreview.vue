<template>
  <div class="text-editor-mermaid-preview my-2 select-none" contenteditable="false">
    <!-- the code block is the accessible version of the diagram -->
    <div
      v-show="hasDiagram"
      ref="diagramRef"
      aria-hidden="true"
      class="text-editor-mermaid-diagram flex justify-center overflow-x-auto"
      :class="{ 'opacity-50': !!error }"
    />
    <p
      v-if="error"
      class="text-editor-mermaid-error mt-1 text-xs whitespace-pre-wrap text-role-error"
    >
      {{ errorMessage }}
    </p>
    <oc-hidden-announcer ref="errorAnnouncer" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, unref, useTemplateRef, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useGettext } from 'vue3-gettext'
import { debounce } from 'lodash-es'
import { OcHiddenAnnouncer } from '@opencloud-eu/design-system/components'
import { useThemeStore } from '../../composables'
import { renderMermaid } from '../helpers/mermaid'

const { code } = defineProps<{
  code: string
}>()
// true if no diagram could be rendered, a last good diagram counts as rendered
const failed = defineModel<boolean>('failed', { default: false })

const renderDelay = 300
const announceDelay = 1000

const { $gettext } = useGettext()

const { currentTheme } = storeToRefs(useThemeStore())
const isDark = computed(() => !!unref(currentTheme)?.isDark)

const diagramRef = useTemplateRef('diagramRef')
const hasDiagram = ref(false)
const error = ref('')
const errorMessage = computed(
  () => `${$gettext('The diagram could not be rendered:')} ${unref(error)}`
)
const errorAnnouncer = useTemplateRef('errorAnnouncer')
let codeChanged = false

let renderToken = 0
let timeout: ReturnType<typeof setTimeout> | undefined

async function render() {
  const token = ++renderToken
  const source = code.trim()

  if (!source) {
    hasDiagram.value = false
    failed.value = false
    error.value = ''
    return
  }

  try {
    const svg = await renderMermaid(source, { dark: unref(isDark) })
    if (token !== renderToken || !unref(diagramRef)) {
      return
    }
    // mermaid sanitizes the diagram with securityLevel "strict"
    unref(diagramRef).innerHTML = svg
    hasDiagram.value = true
    failed.value = false
    error.value = ''
  } catch (e) {
    if (token !== renderToken) {
      return
    }
    // keep the last good diagram while the code is being edited
    failed.value = !unref(hasDiagram)
    error.value = e instanceof Error ? e.message : String(e)
  }
}

function scheduleRender(immediate = false) {
  clearTimeout(timeout)
  if (immediate) {
    render()
    return
  }
  timeout = setTimeout(render, renderDelay)
}

function announceError() {
  unref(errorAnnouncer)?.announce(unref(errorMessage))
}

// announce the settled error while typing, not every intermediate one
const announceErrorDebounced = debounce(announceError, announceDelay)

watch(
  () => code,
  () => {
    codeChanged = true
    scheduleRender()
  }
)
watch(error, (value) => {
  // errors of the initial render are shown, but only errors caused by editing get announced
  if (!value || !codeChanged) {
    announceErrorDebounced.cancel()
    return
  }
  announceErrorDebounced()
})
watch(isDark, () => scheduleRender(true))
scheduleRender(true)

onBeforeUnmount(() => {
  clearTimeout(timeout)
  announceErrorDebounced.cancel()
  renderToken++
})
</script>
