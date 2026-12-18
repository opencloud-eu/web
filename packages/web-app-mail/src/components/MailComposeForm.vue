<template>
  <div class="px-4 flex flex-col min-h-full">
    <div class="py-2 mb-2 border-b border-role-outline-variant">
      <oc-select
        :model-value="modelValue.from"
        :label="`${$gettext('From')}:`"
        :inline-label="true"
        :has-border="false"
        :options="fromOptions"
        option-label="label"
        option-value="value"
        class="w-full"
        @update:model-value="(value) => updateField('from', value as FromOption)"
      />
    </div>
    <MailRecipientInput
      :model-value="modelValue.to"
      class="mail-new-message-to-input mb-2 pb-2 border-b border-role-outline-variant"
      :label="`${$gettext('To')}:`"
      :account-id="modelValue.from?.accountId"
      @update:model-value="(value: string) => updateField('to', value)"
    />
    <MailRecipientInput
      :model-value="modelValue.cc"
      class="mail-new-message-cc-input mb-2 pb-2 border-b border-role-outline-variant"
      :label="`${$gettext('CC')}:`"
      :account-id="modelValue.from?.accountId"
      @update:model-value="(value: string) => updateField('cc', value)"
    />
    <MailRecipientInput
      :model-value="modelValue.bcc"
      class="mail-new-message-bcc-input mb-2 pb-2 border-b border-role-outline-variant"
      :label="`${$gettext('BCC')}:`"
      :account-id="modelValue.from?.accountId"
      @update:model-value="(value: string) => updateField('bcc', value)"
    />
    <oc-text-input
      :model-value="modelValue.subject"
      class="mail-new-message-to-input pb-2 border-b border-role-outline-variant"
      :label="`${$gettext('Subject')}:`"
      :inline-label="true"
      :has-border="false"
      @update:model-value="(value: string) => updateField('subject', value)"
    />
    <div class="flex-1 flex flex-col min-h-0">
      <div class="mail-body-editor flex flex-col gap-2 h-full min-h-0 flex-1">
        <div class="mail-body-editor-wrapper flex-1 min-h-0" @click="onWrapperClick">
          <TextEditorProvider :editor="textEditor" :teleport="toolbarDropTeleport">
            <TextEditorToolbar :actions-to-display="actionsToDisplay" />
            <TextEditorContent />
          </TextEditorProvider>
        </div>
      </div>
      <MailAttachmentList
        :attachments="modelValue.attachments ?? []"
        mode="compose"
        @remove="removeAttachment"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, toRef, unref, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import { useGroupwareAccountsStore, useRouteQuery } from '@opencloud-eu/web-pkg'
import {
  useTextEditor,
  TextEditorProvider,
  TextEditorContent,
  TextEditorToolbar
} from '@opencloud-eu/web-pkg/editor'
import { storeToRefs } from 'pinia'
import MailAttachmentList from './MailAttachmentList.vue'
import MailRecipientInput from './MailRecipientInput.vue'

type FromOption = {
  value: string
  label: string
  name: string
  email: string
  accountId: string
  identityId: string
}

export type MailComposeAttachment = {
  id: string
  blobId: string
  name: string
  type: string
  disposition: 'attachment'
  size: number
}

export type ComposeFormState = {
  from?: FromOption
  to: string
  cc: string
  bcc: string
  subject: string
  body: string
  attachments?: MailComposeAttachment[]
}

const {
  modelValue,
  actionsToDisplay = undefined,
  toolbarDropTeleport = undefined
} = defineProps<{
  modelValue: ComposeFormState
  actionsToDisplay?: string[]
  toolbarDropTeleport?: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: ComposeFormState): void
}>()

const { $gettext } = useGettext()

const textEditor = useTextEditor({
  contentType: 'html',
  modelValue: toRef(() => modelValue.body),
  autofocus: false,
  onUpdate: (content) => {
    updateField('body', content)
  }
})

const onWrapperClick = (event: MouseEvent) => {
  if (!textEditor.editor.value) return
  const editorDom = textEditor.editor.value.view.dom as HTMLElement
  if (editorDom.contains(event.target as Node)) return
  textEditor.focus()
}

const accountsStore = useGroupwareAccountsStore()
const { accounts } = storeToRefs(accountsStore)

const selectedAccountIdQuery = useRouteQuery('accountId')

const fromOptions = computed<FromOption[]>(() => {
  return (
    unref(accounts)?.flatMap((account) =>
      account.identities?.map((identity) => ({
        label: identity.name ? `${identity.name} <${identity.email}>` : identity.email,
        value: identity.id,
        name: identity.name || identity.email,
        email: identity.email,
        accountId: account.accountId,
        identityId: identity.id
      }))
    ) ?? []
  )
})

const updateField = <K extends keyof ComposeFormState>(key: K, value: ComposeFormState[K]) => {
  emit('update:modelValue', { ...modelValue, [key]: value })
}

const removeAttachment = (id: string) => {
  const next = (modelValue.attachments ?? []).filter((a) => a.id !== id)
  updateField('attachments', next)
}

watch(
  fromOptions,
  (options) => {
    if (!options.length) {
      return
    }
    const selectedAccountId = unref(selectedAccountIdQuery)
    const defaultFrom = selectedAccountId
      ? (options.find((o) => o.accountId === selectedAccountId) ?? options[0])
      : options[0]

    if (!modelValue.from && defaultFrom) {
      updateField('from', defaultFrom)
    }
  },
  { immediate: true }
)
</script>
