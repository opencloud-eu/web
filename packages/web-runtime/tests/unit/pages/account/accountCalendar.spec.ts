import {
  defaultComponentMocks,
  defaultPlugins,
  mount,
  writable
} from '@opencloud-eu/web-test-helpers'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import AccountCalendar from '../../../../src/pages/account/accountCalendar.vue'
import { useConfigStore } from '@opencloud-eu/web-pkg'
import { AxiosResponse } from 'axios'
import { OcIcon } from '@opencloud-eu/design-system/components'

const copyMock = vi.fn()
vi.mock('@vueuse/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@vueuse/core')>()),
  useClipboard: vi.fn(() => {
    const copied = ref(false)
    function copy(value: string) {
      copyMock(value)
      copied.value = true
    }
    return { copy, copied }
  })
}))

const announceMock = vi.fn()
// exposes a spy as the announce method, so the tests can check what gets announced
const OcHiddenAnnouncerStub = defineComponent({
  setup(_, { expose }) {
    expose({ announce: announceMock })
    return () => h('span')
  }
})

describe('account calendar page', () => {
  it('renders calendar information', async () => {
    const wrapper = getWrapper()

    await flushPromises()
    await nextTick()

    expect(wrapper.text()).toContain('Calendar Setup')
    expect(wrapper.text()).toContain('CalDAV URL')
    expect(wrapper.text()).toContain(
      'Here, you can access your personal calendar for integration with third-party apps like Thunderbird, Apple Calendar, and others.'
    )
    expect(wrapper.find('.calendar-not-configured-message').exists()).toBeFalsy()
    expect(wrapper.find('[title="https://example.com/"]').text()).toContain('https://example.com/')
  })

  it('does not render content if CalDAV is not available', async () => {
    const wrapper = getWrapper({ available: false })

    await flushPromises()
    await nextTick()

    expect(wrapper.find('.calendar-not-configured-message').exists()).toBeTruthy()
  })

  it('copies CalDAV URL and username to clipboard on button click', async () => {
    const wrapper = getWrapper()

    await flushPromises()

    const urlBtn = wrapper.get('[data-testid="copy-caldav-url"]')
    const userBtn = wrapper.get('[data-testid="copy-caldav-username"]')

    await urlBtn.trigger('click')
    expect(copyMock).toHaveBeenCalledWith('https://example.com/')

    await userBtn.trigger('click')
    expect(copyMock).toHaveBeenCalledWith('test-user')
  })

  it.each(['copy-caldav-url', 'copy-caldav-username'])(
    'shows the copied icon only on the clicked button (%s)',
    async (testId) => {
      const wrapper = getWrapper()

      await flushPromises()

      await wrapper.get(`[data-testid="${testId}"]`).trigger('click')
      await flushPromises()

      for (const id of ['copy-caldav-url', 'copy-caldav-username']) {
        const icon = wrapper.get(`[data-testid="${id}"]`).findComponent(OcIcon)
        expect(icon.props('name')).toBe(id === testId ? 'check' : 'file-copy')
      }
    }
  )

  it('announces each copy of the CalDAV URL and username', async () => {
    const wrapper = getWrapper()

    await flushPromises()

    await wrapper.get('[data-testid="copy-caldav-url"]').trigger('click')
    await flushPromises()
    expect(announceMock).toHaveBeenCalledWith('Copied to clipboard!')

    await wrapper.get('[data-testid="copy-caldav-username"]').trigger('click')
    await flushPromises()
    expect(announceMock).toHaveBeenCalledTimes(2)
    expect(announceMock).toHaveBeenLastCalledWith('Copied to clipboard!')
  })
})

function getWrapper(opts: { available?: boolean } = {}) {
  const { available = true } = opts

  const mocks = {
    ...defaultComponentMocks()
  }

  const plugins = defaultPlugins({
    piniaOptions: {
      userState: {
        user: {
          onPremisesSamAccountName: 'test-user',
          displayName: 'test-user'
        }
      },
      configState: {
        server: 'https://example.com/'
      }
    }
  })

  const configStore = useConfigStore()
  writable(configStore).serverUrl = 'https://example.com/'

  mocks.$clientService.httpAuthenticated.get.mockResolvedValue({
    status: 301,
    request: {
      responseURL: available ? 'https://example.com/caldav/' : 'https://example.com/somewhere-else'
    }
  } as AxiosResponse)
  return mount(AccountCalendar, {
    global: {
      plugins: plugins,
      mocks,
      provide: mocks,
      stubs: { OcHiddenAnnouncer: OcHiddenAnnouncerStub }
    }
  })
}
