<template>
  <node-view-wrapper class="code-block">
    <div v-if="!showDiagramOnly" class="text-editor-code-block-language" contenteditable="false">
      <oc-icon name="code-box" size="xsmall" fill-type="line" />
      <select
        v-model="selectedLanguageValue"
        class="text-editor-code-block-select"
        :aria-label="$gettext('Code language')"
        :disabled="isReadonly"
      >
        <option v-for="option in languageOptions" :key="option.label" :value="option.value">
          {{ option.label }}
        </option>
      </select>
    </div>
    <span v-if="!showDiagramOnly" :id="hintId" class="sr-only" contenteditable="false">
      {{
        $gettext('Press Shift+Enter or press Enter three times in a row to exit the code block.')
      }}
    </span>
    <!-- hidden visually only, the code is the text alternative of the diagram -->
    <pre
      :class="{ 'sr-only': showDiagramOnly }"
      role="textbox"
      :aria-label="showDiagramOnly ? $gettext('Mermaid diagram source') : $gettext('Code block')"
      :aria-describedby="showDiagramOnly ? undefined : hintId"
      aria-multiline="true"
    ><code><node-view-content /></code></pre>
    <mermaid-preview
      v-if="isMermaid"
      v-model:failed="isDiagramFailed"
      :code="props.node.textContent"
    />
  </node-view-wrapper>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { NodeViewContent, nodeViewProps, NodeViewWrapper } from '@tiptap/vue-3'
import { useGettext } from 'vue3-gettext'
import MermaidPreview from './MermaidPreview.vue'
import { mermaidLanguage } from '../helpers/mermaid'

const props = defineProps(nodeViewProps)
const { $gettext } = useGettext()

const hintId = `code-block-hint-${crypto.randomUUID()}`

type LanguageOption = {
  label: string
  value: string
}

const languages = computed<string[]>(() => {
  return props.extension.options.lowlight.listLanguages() as string[]
})

const selectedLanguage = computed<string | null>({
  get() {
    return (props.node.attrs.language as string | null) ?? null
  },
  set(language) {
    props.updateAttributes({ language })
  }
})

const languageOptions = computed<LanguageOption[]>(() => {
  const options = [
    { label: 'auto', value: '' },
    ...languages.value.map((language) => ({ label: language, value: language }))
  ]

  // languages from the markdown source can be aliases like "js" that are not part of the list
  const language = selectedLanguage.value
  if (language && !languages.value.includes(language)) {
    options.push({ label: language, value: language })
  }

  return options
})

const selectedLanguageValue = computed<string>({
  get() {
    return selectedLanguage.value ?? ''
  },
  set(value) {
    selectedLanguage.value = value === '' ? null : value
  }
})

const isReadonly = computed(() => props.editor.isEditable === false)

const isMermaid = computed(() => selectedLanguage.value === mermaidLanguage)
const isDiagramFailed = ref(false)
// readers only get the code if the diagram can't be rendered at all
const showDiagramOnly = computed(
  () => isMermaid.value && isReadonly.value && !isDiagramFailed.value
)
</script>

<style scoped>
.text-editor-code-block-language {
  position: absolute;
  inset-inline-end: 12px;
  top: 4px;
  display: inline-flex;
  align-items: center;
  color: var(--oc-role-on-surface-variant);
}

.text-editor-code-block-select:focus:not(:focus-visible) {
  box-shadow: none;
  outline: none;
}

.text-editor-code-block-select {
  text-align: end;
  text-align-last: end;
  field-sizing: content;
  width: auto;
  min-width: 0;
  font-size: 12px;
  font-family: inherit;
  border: 0;
  background: transparent;
  color: inherit;
}

.text-editor-code-block-select:disabled {
  color: var(--oc-role-on-surface-variant);
  opacity: 0.75;
  cursor: not-allowed;
}
</style>
