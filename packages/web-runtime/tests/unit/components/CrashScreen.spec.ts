import CrashScreen from '../../../src/components/CrashScreen.vue'
import { crashCodes } from '../../../src/composables/crash'
import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'

const selectors = {
  code: '.crash-screen-code',
  reloadButton: '.crash-screen-reload'
}

describe('CrashScreen', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the crash code', () => {
    const { wrapper } = getWrapper()
    expect(wrapper.find(selectors.code).text()).toContain(crashCodes.userContextInit)
  })

  it('reloads the page via the reload button', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })

    const { wrapper } = getWrapper()
    await wrapper.find(selectors.reloadButton).trigger('click')
    expect(reload).toHaveBeenCalled()
  })
})

function getWrapper() {
  return {
    wrapper: mount(CrashScreen, {
      props: { code: crashCodes.userContextInit },
      global: { plugins: [...defaultPlugins()] }
    })
  }
}
