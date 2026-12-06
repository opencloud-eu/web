<template>
  <div
    v-if="resource.highlights || matchingTags.length"
    class="search-highlights mt-1 [&_mark]:bg-yellow-200 [&_mark]:font-semibold"
  >
    <!-- eslint-disable vue/no-v-html -->
    <span v-if="resource.highlights" class="search-highlights-content flex text-sm">
      <!-- the text before the match is cut off at its start, so the match stays visible.
           a longer text keeps a bit of width, so there is still some context before the match -->
      <span
        v-if="snippet.before"
        dir="rtl"
        class="search-highlights-content-before truncate grow basis-0 max-w-fit"
        :class="{ 'min-w-[min(25%,84px)]': snippet.hasLongBefore }"
      >
        <span dir="ltr" v-html="snippet.before" />
      </span>
      <span class="search-highlights-content-match truncate" v-html="snippet.match" />
    </span>
    <!--eslint-enable-->
    <!-- tags fill their whole line height, unlike text, so they get the bottom spacing a text line has -->
    <div
      v-if="matchingTags.length"
      class="search-highlights-tags flex flex-wrap gap-1 mb-1"
      :class="{ 'mt-1': resource.highlights }"
    >
      <oc-tag
        v-for="tag in matchingTags"
        :key="tag"
        class="search-highlights-tag max-w-[min(160px,100%)]"
        :rounded="true"
        :color-index="getTagColorIndex(tag)"
        size="xsmall"
      >
        <oc-icon name="price-tag-3" size="xsmall" />
        <oc-filter-highlight class="truncate" :title="tag" :text="tag" :term="term" />
      </oc-tag>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import DOMPurify from 'dompurify'
import { SearchResource } from '@opencloud-eu/web-client'
import { getTagColorIndex } from '@opencloud-eu/design-system/helpers'

const {
  resource,
  term = '',
  filterTags = []
} = defineProps<{
  resource: SearchResource
  term?: string
  filterTags?: string[]
}>()

const snippet = computed(() => {
  // the snippet is rendered via v-html, only the <mark> of the match is allowed
  const text = DOMPurify.sanitize(resource.highlights || '', {
    ALLOWED_TAGS: ['mark'],
    ALLOWED_ATTR: []
  })
    .replace(/\s+/g, ' ')
    .trim()
  const matchIndex = text.indexOf('<mark>')
  if (matchIndex <= 0) {
    return { before: '', match: text, hasLongBefore: false }
  }
  // a trailing regular space would collapse at the end of the cut off text
  const before = text.slice(0, matchIndex).replace(/ $/, '\u00a0')
  return {
    before,
    match: text.slice(matchIndex),
    hasLongBefore: before.replace(/<[^>]*>/g, '').length > 16
  }
})

const matchingTags = computed(() => {
  const needle = term.trim().toLowerCase()
  return (resource.tags || []).filter(
    (tag) => filterTags.includes(tag) || (needle && tag.toLowerCase().includes(needle))
  )
})
</script>
