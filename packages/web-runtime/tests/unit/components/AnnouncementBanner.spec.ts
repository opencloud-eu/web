import { nextTick } from 'vue'
import AnnouncementBanner from '../../../src/components/AnnouncementBanner.vue'
import { useConfigStore, useModals } from '@opencloud-eu/web-pkg'
import { defaultPlugins, shallowMount } from '@opencloud-eu/web-test-helpers'

describe('Announcement component', () => {
  it('renders the banner with the banner text', () => {
    const { wrapper } = getWrapper({ bannerText: 'Maintenance tonight' })
    expect(wrapper.find('.announcement').exists()).toBe(true)
    expect(wrapper.find('.announcement').text()).toContain('Maintenance tonight')
  })

  it.each([undefined, '# Details'])(
    'shows the full banner text as title on the truncated text (info text: %s)',
    (infoText) => {
      const { wrapper } = getWrapper({ bannerText: 'Maintenance tonight', infoText })
      expect(wrapper.find('.announcement-text .truncate').attributes('title')).toBe(
        'Maintenance tonight'
      )
    }
  )

  it('does not render when no announcement is set', () => {
    const { wrapper } = getWrapper()
    expect(wrapper.find('.announcement').exists()).toBe(false)
  })

  it('does not render when the banner text is empty', () => {
    const { wrapper } = getWrapper({ bannerText: '' })
    expect(wrapper.find('.announcement').exists()).toBe(false)
  })

  it('does not render in embed mode', () => {
    const { wrapper } = getWrapper({ bannerText: 'Maintenance tonight' }, { embedMode: true })
    expect(wrapper.find('.announcement').exists()).toBe(false)
  })

  it('hides the banner when dismissed', async () => {
    const { wrapper } = getWrapper({ bannerText: 'Maintenance tonight' })
    expect(wrapper.find('.announcement').exists()).toBe(true)

    await wrapper.find('.announcement-dismiss').trigger('click')

    expect(wrapper.find('.announcement').exists()).toBe(false)
  })

  it('opens the info dialog via the banner button when info text is present', async () => {
    const { wrapper } = getWrapper({ bannerText: 'Maintenance', infoText: '# Details' })
    const { dispatchModal } = useModals()

    await wrapper.find('.announcement-text').trigger('click')

    expect(dispatchModal).toHaveBeenCalled()
  })

  it('shows the details hint inside the banner button when info text is present', () => {
    const { wrapper } = getWrapper({ bannerText: 'Maintenance', infoText: '# Details' })
    expect(wrapper.find('button.announcement-text .announcement-details').exists()).toBe(true)
  })

  it('is not clickable and has no details button when no info text is present', () => {
    const { wrapper } = getWrapper({ bannerText: 'Maintenance' })
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.find('.announcement-details').exists()).toBe(false)
  })

  it('shows again when the announcement changes after being dismissed', async () => {
    const { wrapper } = getWrapper({ bannerText: 'First' })
    expect(wrapper.find('.announcement').exists()).toBe(true)

    await wrapper.find('.announcement-dismiss').trigger('click')
    expect(wrapper.find('.announcement').exists()).toBe(false)

    // a fresh preview / changed announcement arrives
    useConfigStore().options.announcement = { bannerText: 'Second' }
    await nextTick()

    expect(wrapper.find('.announcement').exists()).toBe(true)
    expect(wrapper.find('.announcement').text()).toContain('Second')
  })

  it.each([
    ['removed', undefined],
    ['disabled', { bannerText: '' }],
    ['left without banner text', { bannerText: '', infoText: '# Details' }],
    ['left without details', { bannerText: 'Maintenance' }]
  ])('closes the open info dialog when the announcement is %s', async (_, next) => {
    const { wrapper } = getWrapper({ bannerText: 'Maintenance', infoText: '# Details' })
    const { removeModal } = useModals()

    await wrapper.find('.announcement-text').trigger('click')
    useConfigStore().options.announcement = next
    await nextTick()

    expect(removeModal).toHaveBeenCalledWith('announcement-modal')
  })

  it('keeps the open info dialog when the announcement only changes', async () => {
    const { wrapper } = getWrapper({ bannerText: 'Maintenance', infoText: '# Details' })
    const { removeModal } = useModals()

    await wrapper.find('.announcement-text').trigger('click')
    useConfigStore().options.announcement = { bannerText: 'Maintenance', infoText: '# Later' }
    await nextTick()

    expect(removeModal).not.toHaveBeenCalled()
  })

  it('does not close anything when no info dialog was opened', async () => {
    getWrapper({ bannerText: 'Maintenance', infoText: '# Details' })
    const { removeModal } = useModals()

    useConfigStore().options.announcement = undefined
    await nextTick()

    expect(removeModal).not.toHaveBeenCalled()
  })
})

function getWrapper(
  announcement?: { bannerText?: string; infoText?: string },
  { embedMode = false }: { embedMode?: boolean } = {}
) {
  const wrapper = shallowMount(AnnouncementBanner, {
    global: {
      plugins: [
        ...defaultPlugins({
          piniaOptions: {
            configState: {
              options: {
                ...(announcement && { announcement }),
                embed: { enabled: embedMode }
              }
            }
          }
        })
      ]
    }
  })
  // the stubbed store returns nothing, the real one returns the modal with its id
  vi.mocked(useModals().dispatchModal).mockImplementation((data) => ({
    ...data,
    id: 'announcement-modal'
  }))
  return { wrapper }
}
