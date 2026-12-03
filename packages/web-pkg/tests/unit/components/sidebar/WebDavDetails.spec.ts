import WebDavDetails from '../../../../src/components/SideBar/WebDavDetails.vue'
import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { OcIcon } from '@opencloud-eu/design-system/components'
import { flushPromises } from '@vue/test-utils'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { mock } from 'vitest-mock-extended'
import { defineComponent, h, ref } from 'vue'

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

describe('WebDavDetails', () => {
  afterEach(() => {
    announceMock.mockReset()
  })

  it('shows the full WebDAV path and URL as title on the truncated values', () => {
    const wrapper = getWrapper()
    const values = wrapper.findAll('dd .truncate')

    expect(values.at(0).attributes('title')).toBe('/dav/spaces/1/file.txt')
    expect(values.at(1).attributes('title')).toBe('https://example.com/dav/spaces/1/file.txt')
  })

  it.each([
    { index: 0, copied: '/dav/spaces/1/file.txt' },
    { index: 1, copied: 'https://example.com/dav/spaces/1/file.txt' }
  ])('announces each copy of the WebDAV path or URL ($copied)', async ({ index, copied }) => {
    const wrapper = getWrapper()

    await wrapper.findAll('button').at(index).trigger('click')
    await flushPromises()
    expect(copyMock).toHaveBeenCalledWith(copied)
    expect(announceMock).toHaveBeenCalledWith('Copied to clipboard!')

    await wrapper.findAll('button').at(index).trigger('click')
    await flushPromises()
    expect(announceMock).toHaveBeenCalledTimes(2)
  })

  it.each([0, 1])('shows the copied icon only on the clicked button (%s)', async (index) => {
    const wrapper = getWrapper()

    await wrapper.findAll('button').at(index).trigger('click')
    await flushPromises()
    const icons = wrapper.findAllComponents(OcIcon)
    expect(icons.at(index).props('name')).toBe('check')
    expect(icons.at(1 - index).props('name')).toBe('file-copy')
  })
})

function getWrapper() {
  const space = mock<SpaceResource>({
    getWebDavUrl: () => 'https://example.com/dav/spaces/1/file.txt'
  })
  const resource = mock<Resource>({ path: '/file.txt', webDavPath: '/dav/spaces/1/file.txt' })

  return mount(WebDavDetails, {
    props: { space },
    global: {
      plugins: [...defaultPlugins()],
      provide: { resource: ref(resource) },
      stubs: { OcHiddenAnnouncer: OcHiddenAnnouncerStub }
    }
  })
}
