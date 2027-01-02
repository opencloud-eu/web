<template>
  <div class="text-editor-mermaid-preview my-2 select-none" contenteditable="false">
    <!-- the code block is the accessible version of the diagram -->
    <div
      v-show="hasDiagram"
      aria-hidden="true"
      class="text-editor-mermaid-diagram flex justify-center"
      :class="{ 'opacity-50': !!error }"
    >
      <!-- an image, the diagram is untrusted and must not become part of the document -->
      <img
        :src="diagram?.src"
        :style="diagram?.style"
        alt=""
        draggable="false"
        class="max-w-full"
      />
    </div>
    <p
      v-if="error"
      class="text-editor-mermaid-error mt-1 text-xs whitespace-pre-wrap text-role-error"
    >
      {{ error }}
    </p>
    <oc-hidden-announcer ref="errorAnnouncer" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, unref, useTemplateRef, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useGettext } from 'vue3-gettext'
import { debounce } from 'lodash-es'
import { OcHiddenAnnouncer } from '@opencloud-eu/design-system/components'
import { useThemeStore } from '../../composables'
import {
  MermaidSandboxError,
  renderMermaid,
  retainMermaidSandbox,
  type MermaidImage
} from '../helpers/mermaid'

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

const diagram = shallowRef<MermaidImage | null>(null)
const hasDiagram = computed(() => !!unref(diagram))
const error = ref('')
const errorAnnouncer = useTemplateRef('errorAnnouncer')
let codeChanged = false

let renderToken = 0
const releaseSandbox = retainMermaidSandbox()
let timeout: ReturnType<typeof setTimeout> | undefined

async function render() {
  const token = ++renderToken
  const source = code.trim()

  if (!source) {
    diagram.value = null
    failed.value = false
    error.value = ''
    return
  }

  try {
    const image = await renderMermaid(source, { dark: unref(isDark) })
    if (token !== renderToken) {
      return
    }
    diagram.value = image
    failed.value = false
    error.value = ''
  } catch (e) {
    if (token !== renderToken) {
      return
    }
    // keep the last good diagram while the code is being edited
    failed.value = !unref(hasDiagram)
    error.value = getErrorMessage(e)
  }
}

function getErrorMessage(e: unknown) {
  // only mermaid's own errors tell the user what is wrong with the diagram
  if (e instanceof MermaidSandboxError) {
    return $gettext('The diagram could not be rendered.')
  }
  const detail = e instanceof Error ? e.message : String(e)
  return `${$gettext('The diagram could not be rendered:')} ${detail}`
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
  unref(errorAnnouncer)?.announce(unref(error))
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
  releaseSandbox()
})
</script>
