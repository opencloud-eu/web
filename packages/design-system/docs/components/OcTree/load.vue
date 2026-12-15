<template>
  <oc-tree
    ref="tree"
    v-model:expanded="expanded"
    aria-label="Folders"
    class="max-w-xs"
    :data="folders"
    id-key="path"
    label-key="name"
    :load-children="load"
    @load-error="failed = $event.name"
  />
  <p class="mt-4">Expanded: {{ expanded.join(', ') }}.</p>
  <p>Loaded: {{ loaded.join(', ') }}.</p>
  <p v-if="failed">Couldn't load {{ failed }}, expanding it tries again.</p>
  <oc-button class="mt-2" @click="reload">Reload Documents</oc-button>
</template>

<script setup lang="ts">
import { ref, unref, useTemplateRef } from 'vue'
import type { TreeNodeId } from '@opencloud-eu/design-system/helpers'

interface Folder {
  path: string
  name: string
}

const folders: Folder[] = [
  { path: '/Documents', name: 'Documents' },
  { path: '/Pictures', name: 'Pictures' },
  { path: '/Broken', name: 'Broken' }
]

// as if it was restored: the tree loads its way down to the folders that aren't there yet
const expanded = ref<TreeNodeId[]>(['/Documents', '/Documents/2026', '/Pictures'])
const loaded = ref<string[]>([])
const failed = ref('')
const tree = useTemplateRef('tree')

// stands for a request to a server
async function load(folder: Folder, { signal }: { signal: AbortSignal }): Promise<Folder[]> {
  await new Promise((resolve) => setTimeout(resolve, 1000))
  signal.throwIfAborted()
  if (folder.name === 'Broken') {
    throw new Error('offline')
  }

  loaded.value = [...unref(loaded), folder.path]
  failed.value = ''
  const depth = folder.path.split('/').length - 1
  if (depth > 2) {
    return []
  }
  const names = depth === 1 ? ['2025', '2026'] : ['Q1', 'Q2']
  return names.map((name) => ({ path: `${folder.path}/${name}`, name }))
}

function reload() {
  unref(tree)?.reloadChildren(folders[0])
}
</script>
