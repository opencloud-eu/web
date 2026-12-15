import { defineComponent, h } from 'vue'
import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { flushPromises } from '@vue/test-utils'
import { defineLazyComponent } from '../../../src/components/defineLazyComponent'

const Loaded = defineComponent({ render: () => h('p', { id: 'loaded' }, 'loaded') })

/** A loader the test settles by hand. */
function deferredLoader() {
  let resolve: (component: typeof Loaded) => void
  let reject: (error: Error) => void
  const loader = () =>
    new Promise<typeof Loaded>((res, rej) => {
      resolve = res
      reject = rej
    })
  return { loader, resolve: (c = Loaded) => resolve(c), reject: (e: Error) => reject(e) }
}

describe('defineLazyComponent', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders the component once it is loaded', async () => {
    const { loader, resolve } = deferredLoader()
    const wrapper = getWrapper(defineLazyComponent(loader))

    resolve()
    await flushPromises()

    expect(wrapper.find('#loaded').exists()).toBe(true)
  })

  it('shows the spinner only after the delay, so fast loads do not flicker', async () => {
    const { loader } = deferredLoader()
    const wrapper = getWrapper(defineLazyComponent(loader))

    await vi.advanceTimersByTimeAsync(150)
    expect(wrapper.find('#app-loading-spinner').exists()).toBe(false)

    await vi.advanceTimersByTimeAsync(100)
    expect(wrapper.find('#app-loading-spinner').exists()).toBe(true)
  })

  it('takes a custom delay', async () => {
    const { loader } = deferredLoader()
    const wrapper = getWrapper(defineLazyComponent(loader, { delay: 0 }))

    await vi.advanceTimersByTimeAsync(0)
    expect(wrapper.find('#app-loading-spinner').exists()).toBe(true)
  })

  it('shows an error when the component fails to load', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { loader, reject } = deferredLoader()
    const wrapper = getWrapper(defineLazyComponent(loader))

    reject(new Error('chunk gone'))
    await flushPromises()

    expect(wrapper.find('#app-loading-error').exists()).toBe(true)
    expect(wrapper.find('#app-loading-error').attributes('role')).toBe('alert')
  })
})

function getWrapper(component: ReturnType<typeof defineLazyComponent>) {
  // test-utils can't mount an async component as the root
  const Parent = defineComponent({ render: () => h(component) })
  return mount(Parent, { global: { plugins: [...defaultPlugins()] } })
}
