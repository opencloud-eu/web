<template>
  <oc-hidden-announcer ref="politeAnnouncer" />
  <oc-hidden-announcer ref="assertiveAnnouncer" level="assertive" />
  <oc-notifications :class="{ 'mb-2': limitedMessages.length }">
    <oc-notification-message
      v-for="item in limitedMessages"
      :key="item.id"
      :title="item.title"
      :message="item.desc"
      :status="item.status"
      :timeout="item.timeout"
      :error-log-content="item.errorLogContent"
      :show-info-icon="false"
      @close="deleteMessage(item)"
    >
      <template #actions>
        <oc-list v-if="getVisibleActions(item).length" class="flex gap-2 mt-3 w-full">
          <action-menu-item
            v-for="(action, index) in getVisibleActions(item)"
            :key="index"
            :action="action"
            :action-options="item.actionOptions"
            size="small"
            appearance="outline"
            :shortcut-hint="false"
          />
        </oc-list>
      </template>
    </oc-notification-message>
  </oc-notifications>
</template>

<script setup lang="ts">
import { Message, useMessages, ActionMenuItem } from '@opencloud-eu/web-pkg'
import { OcHiddenAnnouncer } from '@opencloud-eu/design-system/components'
import { computed, unref, useTemplateRef, watch } from 'vue'

const messageStore = useMessages()
const politeAnnouncer = useTemplateRef<typeof OcHiddenAnnouncer>('politeAnnouncer')
const assertiveAnnouncer = useTemplateRef<typeof OcHiddenAnnouncer>('assertiveAnnouncer')

const limitedMessages = computed(() => {
  return messageStore.messages ? messageStore.messages.slice(0, 5) : []
})

const deleteMessage = (message: Message) => {
  messageStore.removeMessage(message)
}

// sentence breaks between the parts, without doubling existing punctuation
function joinSentences(sentences: string[]) {
  return sentences.reduce((text, sentence) =>
    /[.!?…:]$/.test(text) ? `${text} ${sentence}` : `${text}. ${sentence}`
  )
}

function toAnnouncement({ title, desc }: Message) {
  return desc ? joinSentences([title, desc]) : title
}

// announced but not yet read messages, extended by messages that arrive in the meantime
const pendingMessages = { polite: [] as Message[], assertive: [] as Message[] }

function getPendingMessages(level: keyof typeof pendingMessages) {
  const announcer = level === 'polite' ? politeAnnouncer : assertiveAnnouncer
  return unref(unref(announcer)?.isPending) ? pendingMessages[level] : []
}

function isDanger({ status }: Message) {
  return status === 'danger'
}

// the messages are no live regions themselves, inserted live regions aren't announced reliably
watch(
  () => messageStore.messages.map(({ id }) => id),
  (_ids, previousIds) => {
    const newMessages = messageStore.messages.filter(({ id }) => !previousIds.includes(id))
    if (!newMessages.length) {
      return
    }

    if (!newMessages.some(isDanger)) {
      pendingMessages.polite = [...getPendingMessages('polite'), ...newMessages]
      unref(politeAnnouncer)?.announce(joinSentences(pendingMessages.polite.map(toAnnouncement)))
      return
    }

    // an assertive announcement would interrupt a polite one, so it takes the pending polite messages along
    const messages = [
      ...getPendingMessages('assertive'),
      ...getPendingMessages('polite'),
      ...newMessages
    ]
    unref(politeAnnouncer)?.announce('')
    pendingMessages.assertive = [
      ...messages.filter(isDanger),
      ...messages.filter((m) => !isDanger(m))
    ]
    unref(assertiveAnnouncer)?.announce(
      joinSentences(pendingMessages.assertive.map(toAnnouncement))
    )
  }
)

const getVisibleActions = (item: Message) => {
  return item.actions?.filter((action) => action.isVisible(item.actionOptions)) || []
}
</script>
