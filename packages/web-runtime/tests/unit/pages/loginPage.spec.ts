import { ref } from 'vue'
import { AppLoadingSpinner, useRouteQuery } from '@opencloud-eu/web-pkg'
import { flushPromises } from '@vue/test-utils'
import { defaultComponentMocks, defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import LoginPage from '../../../src/pages/loginPage.vue'
import { authService } from '../../../src/services/auth'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  useRouteQuery: vi.fn()
}))

vi.mock('../../../src/services/auth', () => ({
  authService: { loginUser: vi.fn() }
}))

const selectors = {
  retryButton: '[data-testid="retry-button"]'
}

describe('login page', () => {
  beforeEach(() => {
    vi.mocked(authService.loginUser).mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  it('starts the login with the redirect url', async () => {
    const { wrapper } = getWrapper()
    await flushPromises()

    expect(authService.loginUser).toHaveBeenCalledWith('/files')
    expect(wrapper.findComponent(AppLoadingSpinner).exists()).toBeTruthy()
    expect(wrapper.find(selectors.retryButton).exists()).toBeFalsy()
  })

  it('shows an error with a retry button if the login fails', async () => {
    vi.mocked(authService.loginUser).mockRejectedValueOnce(new Error('idp unreachable'))
    const { wrapper } = getWrapper()
    await flushPromises()

    expect(wrapper.text()).toContain('Login failed')
    expect(wrapper.findComponent(AppLoadingSpinner).exists()).toBeFalsy()
    expect(wrapper.find(selectors.retryButton).exists()).toBeTruthy()
  })

  it('retries the login when clicking the retry button', async () => {
    vi.mocked(authService.loginUser).mockRejectedValueOnce(new Error('idp unreachable'))
    const { wrapper } = getWrapper()
    await flushPromises()

    await wrapper.find(selectors.retryButton).trigger('click')
    await flushPromises()

    expect(authService.loginUser).toHaveBeenCalledTimes(2)
    expect(authService.loginUser).toHaveBeenLastCalledWith('/files')
    expect(wrapper.findComponent(AppLoadingSpinner).exists()).toBeTruthy()
  })
})

function getWrapper() {
  vi.mocked(useRouteQuery).mockImplementation(() => ref('/files'))
  const mocks = defaultComponentMocks()

  return {
    mocks,
    wrapper: mount(LoginPage, {
      global: {
        plugins: [...defaultPlugins()],
        mocks,
        provide: mocks,
        stubs: { AppLoadingSpinner: true }
      }
    })
  }
}
