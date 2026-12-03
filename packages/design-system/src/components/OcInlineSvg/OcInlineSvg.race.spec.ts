import { flushPromises } from '@vue/test-utils'
import { mount } from '@opencloud-eu/web-test-helpers'
import OcInlineSvg from './OcInlineSvg.vue'

// the unit tests stub vue-inline-svg, the race only happens with the real component
vi.mock(
  'vue-inline-svg',
  // @ts-expect-error the dist file has no type declarations
  () => import('../../../node_modules/vue-inline-svg/dist/vue-inline-svg.esm.js')
)

describe('OcInlineSvg with vue-inline-svg', () => {
  it('keeps showing the current src if an older request finishes late', async () => {
    const requests = mockXhr()
    const wrapper = mount(OcInlineSvg, { props: { src: 'icons/a.svg' } })
    requests.respond('icons/a.svg', 'a')
    await flushPromises()

    await wrapper.setProps({ src: 'icons/b.svg' })
    await wrapper.setProps({ src: 'icons/a.svg' })
    await flushPromises()
    requests.respond('icons/b.svg', 'b')
    await flushPromises()

    expect(wrapper.find('svg').attributes('id')).toBe('a')
  })
})

// lets the test decide when, and in which order, the svg requests finish
function mockXhr() {
  const pending: Record<string, { status: number; responseText: string; onload: () => void }> = {}
  vi.stubGlobal(
    'XMLHttpRequest',
    class {
      status = 0
      responseText = ''
      onload: () => void
      onerror: () => void
      url: string
      open(_method: string, url: string) {
        this.url = url
      }
      send() {
        pending[this.url] = this
      }
    }
  )
  return {
    respond(url: string, id: string) {
      const xhr = pending[url]
      xhr.status = 200
      xhr.responseText = `<svg xmlns="http://www.w3.org/2000/svg" id="${id}" />`
      xhr.onload()
    }
  }
}
