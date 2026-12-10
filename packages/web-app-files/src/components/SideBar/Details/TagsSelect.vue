<template>
  <oc-select
    ref="tagSelect"
    v-model="selectedTags"
    class="tags-select [&_.vs\_\_actions]:!hidden"
    :label="$gettext('Tags')"
    :label-hidden="true"
    :multiple="true"
    :disabled="readonly"
    :options="availableTags"
    taggable
    :select-on-key-codes="[KeyCode.Enter, KeyCode[',']]"
    :create-option="createOption"
    :selectable="isOptionSelectable"
    :map-keydown="keydownMethods"
    @update:model-value="save"
  >
    <template #selected-option-container="{ option, deselect }">
      <oc-tag
        v-oc-tooltip="getTagToolTip(option.label)"
        class="tags-select-tag ms-1 transition-[filter] duration-200 has-[a]:hover:brightness-85"
        :rounded="true"
        :color-index="getTagColorIndex(option.label)"
        size="small"
      >
        <component
          :is="type"
          v-bind="getAdditionalAttributes(option.label)"
          class="flex items-center max-w-50"
          @click="closeSideBar()"
        >
          <oc-icon name="price-tag-3" class="me-1" size-class="size-4" />
          <span class="truncate">{{ option.label }}</span>
        </component>

        <span class="flex items-center me-1 empty:hidden">
          <oc-icon
            v-if="option.readonly"
            class="vs__deselect-lock"
            name="lock"
            size-class="size-4"
            :accessible-label="$gettext('Read-only tag')"
          />
          <oc-button
            v-else-if="!readonly"
            appearance="raw"
            :title="$gettext('Deselect %{label}', { label: option.label })"
            :aria-label="$gettext('Deselect %{label}', { label: option.label })"
            class="vs__deselect mx-0 raw-hover-surface"
            @mousedown.stop.prevent
            @click="deselect(option)"
          >
            <oc-icon name="close" size-class="size-4" />
          </oc-button>
        </span>
      </oc-tag>
    </template>
    <template #option="{ label, error }">
      <div class="flex test">
        <span class="flex justify-center">
          <oc-tag
            class="tags-select-tag ms-1 max-w-50"
            :rounded="true"
            :color-index="getTagColorIndex(label)"
            size="small"
          >
            <oc-icon name="price-tag-3" size-class="size-4" />
            <span class="truncate" :title="label">{{ label }}</span>
          </oc-tag>
        </span>
      </div>
      <div v-if="getOptionError({ label, error })" class="oc-text-input-danger">
        {{ getOptionError({ label, error }) }}
      </div>
    </template>
    <template #no-options
      ><span
        class="text-sm text-role-on-surface-variant"
        v-text="$gettext('Enter text to create a Tag')"
      />
    </template>
  </oc-select>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, toRef, unref, VNodeRef, watch } from 'vue'
import {
  createLocationCommon,
  useAuthStore,
  useCapabilityStore,
  useClientService,
  useMessages,
  useResourcesStore,
  useRouter,
  useSideBar,
  sortTags
} from '@opencloud-eu/web-pkg'
import { useGettext } from 'vue3-gettext'
import { useTask } from 'vue-concurrency'
import diff from 'lodash-es/difference'
import uniq from 'lodash-es/uniq'
import { call, Resource } from '@opencloud-eu/web-client'
import { storeToRefs } from 'pinia'
import { getTagColorIndex } from '@opencloud-eu/design-system/helpers'

const props = defineProps<{ resource: Resource }>()

type TagOption = {
  label: string
  error?: string
  selectable?: boolean
}

const tagsMaxCount = 100

// the keycode property is deprecated in the JS event API, vue-select still works with it though
enum KeyCode {
  Backspace = 8,
  Enter = 13,
  ',' = 188
}

const { showErrorMessage } = useMessages()
const clientService = useClientService()
const router = useRouter()
const { updateResourceField } = useResourcesStore()
const { closeSideBar } = useSideBar()

const authStore = useAuthStore()
const { publicLinkContextReady } = storeToRefs(authStore)

const capabilityStore = useCapabilityStore()
const { graphTagsMaxTagLength } = storeToRefs(capabilityStore)

const type = unref(publicLinkContextReady) ? 'span' : 'router-link'
const resource = toRef(props, 'resource')
const language = useGettext()
const { $gettext } = language
const readonly = computed(
  () =>
    unref(resource).locked === true ||
    unref(publicLinkContextReady) ||
    (typeof unref(resource).canEditTags === 'function' && unref(resource).canEditTags() === false)
)

const selectedTags = ref<TagOption[]>([])
// the panels may get a copy of the resource that the store doesn't update, so keep the saved tags here
const savedTags = ref<string[]>([])
const availableTags = ref<TagOption[]>([])
let allTags: string[] = []
const tagSelect: VNodeRef = ref(null)

const loadAvailableTagsTask = useTask(function* (signal) {
  const tags = sortTags(
    yield* call(clientService.graphAuthenticated.tags.listTags({ signal })),
    language.current
  )

  allTags = tags
  const selectedLabels = new Set(unref(selectedTags).map((o) => o.label))
  availableTags.value = tags
    .filter((t) => selectedLabels.has(t) === false)
    .map((t) => ({ label: t }))
})

function resetTags() {
  savedTags.value = sortTags(unref(resource).tags, language.current)
  selectedTags.value = unref(savedTags).map((label) => ({ label }))
}

function exceedsMaxTagLength(label: string) {
  const maxLength = unref(graphTagsMaxTagLength)
  if (!maxLength) {
    return false
  }
  // the input gets split into several tags at commas when saving, so each of them is checked.
  // the server counts code points, hence the spread instead of .length
  return label.split(',').some((tag) => [...tag.trim()].length > maxLength)
}

const createOption = (label: string): TagOption => {
  const trimmedLabel = label.toLowerCase().trim()
  if (!trimmedLabel.length) {
    return {
      label: trimmedLabel,
      error: $gettext('Tag must not consist of blanks only'),
      selectable: false
    }
  }
  if (exceedsMaxTagLength(trimmedLabel)) {
    return { label: trimmedLabel, error: getMaxTagLengthError(), selectable: false }
  }
  return { label: trimmedLabel }
}

function getMaxTagLengthError() {
  return $gettext('Tag must not be longer than %{max} characters', {
    max: unref(graphTagsMaxTagLength).toString()
  })
}

function getOptionError({ label, error }: TagOption) {
  // existing tags may be longer than the limit, e.g. if it was lowered after they were created
  return error || (exceedsMaxTagLength(label) ? getMaxTagLengthError() : undefined)
}

const isOptionSelectable = (option: TagOption) => {
  return (
    unref(selectedTags).length <= tagsMaxCount &&
    option.selectable !== false &&
    !exceedsMaxTagLength(option.label)
  )
}

function setSelectedTags(labels: string[]) {
  selectedTags.value = labels.map((label) => ({ label }))
  const allAvailableTags = new Set([...allTags, ...unref(availableTags).map((t) => t.label)])
  availableTags.value = sortTags(diff(Array.from(allAvailableTags), labels), language.current).map(
    (label) => ({ label })
  )
}

const save = async (e: TagOption[] | string[]) => {
  const { id, fileId } = unref(resource)
  const tags = unref(savedTags)
  let assignedTags: string[] = []
  let savedSelection: TagOption[]

  try {
    // the server stores tags comma-separated, so a pasted "a,b" has to become two tags
    const labels = e
      .flatMap((x) => (typeof x === 'object' ? x.label : x).split(','))
      .map((label) => label.trim())
      .filter(Boolean)
    const selectedTagLabels = uniq(labels)
    setSelectedTags(selectedTagLabels)
    savedSelection = unref(selectedTags)

    const tagsToAdd = diff(selectedTagLabels, tags)
    const tagsToRemove = diff(tags, selectedTagLabels)

    if (tagsToAdd.length) {
      await clientService.graphAuthenticated.tags.assignTags({
        resourceId: fileId,
        tags: tagsToAdd
      })
      assignedTags = tagsToAdd
      allTags.push(...tagsToAdd)
    }

    if (tagsToRemove.length) {
      await clientService.graphAuthenticated.tags.unassignTags({
        resourceId: fileId,
        tags: tagsToRemove
      })
    }

    updateResourceField({ id: id, field: 'tags', value: [...selectedTagLabels] })
    // skip if a resource switch or a newer save has replaced the selection meanwhile
    if (unref(selectedTags) === savedSelection) {
      savedTags.value = [...selectedTagLabels]
    }

    if (unref(tagSelect) !== null) {
      unref(tagSelect).$refs.search.focus()
    }
  } catch (e) {
    console.error(e)

    // show the tags the resource really has, including the ones assigned before the error
    const actualTags = [...tags, ...assignedTags]
    if (assignedTags.length) {
      updateResourceField({ id, field: 'tags', value: actualTags })
    }
    // skip if a resource switch or a newer save has replaced the selection meanwhile
    if (unref(selectedTags) === savedSelection) {
      savedTags.value = actualTags
      setSelectedTags(actualTags)
    }

    showErrorMessage({
      title: $gettext('Failed to edit tags'),
      errors: [e]
    })
  }
}

watch(resource, () => {
  if (unref(resource)?.tags) {
    resetTags()
    loadAvailableTagsTask.perform()
  }
})

onMounted(() => {
  if (unref(resource)?.tags) {
    resetTags()
  }

  /**
   * If the user can't edit the tags, for example on a public link, there is no need to load the available tags
   */
  if (!unref(readonly)) {
    loadAvailableTagsTask.perform()
  }
})

const keydownMethods = (map: Record<number, (e: KeyboardEvent) => void>) => {
  const objectMapping = {
    ...map
  }
  for (const keyCode of [KeyCode.Enter, KeyCode[',']]) {
    objectMapping[keyCode] = (e: KeyboardEvent) => {
      const value = (e.target as HTMLInputElement).value
      if (value.length && !value.trim().length) {
        e.preventDefault()
        return
      }
      map[keyCode](e)
    }
  }
  objectMapping[KeyCode.Backspace] = async (e: KeyboardEvent) => {
    if ((e.target as HTMLInputElement).value || selectedTags.value.length === 0) {
      return
    }

    e.preventDefault()

    availableTags.value.push(selectedTags.value.pop())
    await save(unref(selectedTags))
  }

  return objectMapping
}

const generateTagLink = (tag: string) => {
  const currentTerm = unref(router.currentRoute).query?.term
  return createLocationCommon('files-common-search', {
    query: { provider: 'files.sdk', q_tags: tag, ...(currentTerm && { term: currentTerm }) }
  })
}

const getAdditionalAttributes = (tag: string) => {
  if (unref(publicLinkContextReady)) {
    return {}
  }
  return {
    to: generateTagLink(tag),
    class: 'tags-control-tag-link'
  }
}

const getTagToolTip = (tag: string) => $gettext(`Search for tag %{tag}`, { tag })
</script>
