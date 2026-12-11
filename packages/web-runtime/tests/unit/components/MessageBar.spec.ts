import { Message, useMessages } from '@opencloud-eu/web-pkg'
import { OcNotificationMessage } from '@opencloud-eu/design-system/components'
import MessageBar from '../../../src/components/MessageBar.vue'
import { defaultPlugins, shallowMount } from '@opencloud-eu/web-test-helpers'
import { nextTick } from 'vue'

const messages: Message[] = [
  {
    id: '101',
    title: 'Error while moving',
    desc: '',
    status: 'danger'
  },
  {
    id: '102',
    title: 'Error while deleting',
    desc: '',
    status: 'danger'
  },
  {
    id: '103',
    title: 'Error while renaming',
    desc: '',
    status: 'danger'
  },
  {
    id: '104',
    title: 'Error while copying',
    desc: '',
    status: 'danger'
  },
  {
    id: '105',
    title: 'Error while restoring',
    desc: '',
    status: 'danger'
  },
  {
    id: '106',
    title: 'Error while uploading',
    desc: '',
    status: 'danger'
  }
]

const selectors = {
  notificationMessage: 'oc-notification-message-stub',
  politeRegion: '[aria-live="polite"]',
  assertiveRegion: '[aria-live="assertive"]'
}

describe('MessageBar component', () => {
  describe('when there is an active message', () => {
    it('should set props in oc-notification-message component', () => {
      const { wrapper } = getShallowWrapper([messages[0]])
      const notificationMessage = wrapper.findComponent<typeof OcNotificationMessage>(
        selectors.notificationMessage
      )

      expect(notificationMessage.attributes().title).toEqual(messages[0].title)
      expect(notificationMessage.attributes().status).toEqual(messages[0].status)
      expect(notificationMessage.attributes().message).toEqual(messages[0].desc)
    })
    it('should call "removeMessage" method on close event', () => {
      const { wrapper } = getShallowWrapper([messages[0]])
      const messageStore = useMessages()
      const notificationMessage = wrapper.findComponent<typeof OcNotificationMessage>(
        selectors.notificationMessage
      )
      notificationMessage.vm.$emit('close')

      expect(messageStore.removeMessage).toHaveBeenCalledTimes(1)
    })
  })

  describe('when there are more than five active messages', () => {
    it('should return only the first five messages', () => {
      const { wrapper } = getShallowWrapper(messages)

      expect(wrapper.findAll(selectors.notificationMessage).length).toBe(5)
    })
  })

  describe('screen reader announcements', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    async function setMessages(newMessages: Message[]) {
      useMessages().messages = newMessages
      await nextTick()
      vi.runAllTimers()
      await nextTick()
    }

    function addMessages(...newMessages: Message[]) {
      return setMessages([...useMessages().messages, ...newMessages])
    }

    // adds messages without waiting for the announcement delay
    function addMessagesQuickly(...newMessages: Message[]) {
      useMessages().messages = [...useMessages().messages, ...newMessages]
      return nextTick()
    }

    it('announces new messages politely', async () => {
      const { wrapper } = getShallowWrapper()
      await addMessages({ id: '1', title: 'Copied', desc: 'Link copied' })

      expect(wrapper.find(selectors.politeRegion).text()).toBe('Copied. Link copied')
      expect(wrapper.find(selectors.assertiveRegion).text()).toBe('')
    })

    it('does not double the punctuation of a title', async () => {
      const { wrapper } = getShallowWrapper()
      await addMessages({ id: '1', title: 'Preference saved.', desc: 'Reload to apply' })

      expect(wrapper.find(selectors.politeRegion).text()).toBe('Preference saved. Reload to apply')
    })

    it('announces danger messages assertively', async () => {
      const { wrapper } = getShallowWrapper()
      await addMessages(messages[0])

      expect(wrapper.find(selectors.assertiveRegion).text()).toBe(messages[0].title)
      expect(wrapper.find(selectors.politeRegion).text()).toBe('')
    })

    it('announces messages added at once together', async () => {
      const { wrapper } = getShallowWrapper()
      await addMessages({ id: '1', title: 'First' }, { id: '2', title: 'Second' })

      expect(wrapper.find(selectors.politeRegion).text()).toBe('First. Second')
    })

    it('announces messages added within the announcement delay together', async () => {
      const { wrapper } = getShallowWrapper()
      await addMessagesQuickly({ id: '1', title: 'First' })
      await addMessages({ id: '2', title: 'Second' })

      expect(wrapper.find(selectors.politeRegion).text()).toBe('First. Second')
    })

    it('announces danger messages first and assertively together with other messages', async () => {
      const { wrapper } = getShallowWrapper()
      await addMessages({ id: '1', title: 'Copied' }, messages[0])

      expect(wrapper.find(selectors.assertiveRegion).text()).toBe('Error while moving. Copied')
      expect(wrapper.find(selectors.politeRegion).text()).toBe('')
    })

    it('takes pending polite messages along into an assertive announcement', async () => {
      const { wrapper } = getShallowWrapper()
      await addMessagesQuickly({ id: '1', title: 'Copied' })
      await addMessages(messages[0])

      expect(wrapper.find(selectors.assertiveRegion).text()).toBe('Error while moving. Copied')
      expect(wrapper.find(selectors.politeRegion).text()).toBe('')
    })

    it('does not announce remaining messages again when one gets removed', async () => {
      const { wrapper } = getShallowWrapper()
      await addMessages({ id: '1', title: 'First' })
      await addMessages({ id: '2', title: 'Second' })

      await setMessages(useMessages().messages.filter(({ id }) => id !== '1'))

      expect(wrapper.find(selectors.politeRegion).text()).toBe('Second')
    })
  })
})

function getShallowWrapper(messages: Message[] = []) {
  return {
    wrapper: shallowMount(MessageBar, {
      global: {
        renderStubDefaultSlot: true,
        stubs: { OcHiddenAnnouncer: false },
        plugins: [...defaultPlugins({ piniaOptions: { messagesState: { messages } } })]
      }
    })
  }
}
