import { mockDeep } from 'vitest-mock-extended'
import {
  defaultComponentMocks,
  defaultPlugins,
  mockAxiosResolve,
  shallowMount
} from '@opencloud-eu/web-test-helpers'
import { ClientService } from '@opencloud-eu/web-pkg'
import { flushPromises } from '@vue/test-utils'
import App from '../../../src/views/App.vue'

describe('ocm App view', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('polls for new connections while it is open', async () => {
    const { wrapper, clientService } = getWrapper()
    await flushPromises()
    vi.advanceTimersByTime(20 * 1000)
    await flushPromises()

    expect(clientService.httpAuthenticated.get).toHaveBeenCalledTimes(3)
    wrapper.unmount()
  })

  it('stops polling when it gets closed', async () => {
    const { wrapper, clientService } = getWrapper()
    await flushPromises()
    wrapper.unmount()
    vi.advanceTimersByTime(30 * 1000)
    await flushPromises()

    expect(clientService.httpAuthenticated.get).toHaveBeenCalledTimes(1)
  })

  it('does not start polling when it gets closed while the connections are loading', async () => {
    const { wrapper, clientService, resolveFirstLoad } = getWrapper({ delayFirstLoad: true })
    await flushPromises()
    wrapper.unmount()
    resolveFirstLoad()
    await flushPromises()
    vi.advanceTimersByTime(30 * 1000)
    await flushPromises()

    expect(clientService.httpAuthenticated.get).toHaveBeenCalledTimes(1)
  })
})

function getWrapper({ delayFirstLoad = false } = {}) {
  const clientService = mockDeep<ClientService>()
  let resolveFirstLoad: () => void = () => undefined
  if (delayFirstLoad) {
    clientService.httpAuthenticated.get.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFirstLoad = () => resolve(mockAxiosResolve([]))
      })
    )
  }
  clientService.httpAuthenticated.get.mockResolvedValue(mockAxiosResolve([]))
  const mocks = { ...defaultComponentMocks(), $clientService: clientService }
  return {
    clientService,
    resolveFirstLoad: () => resolveFirstLoad(),
    wrapper: shallowMount(App, {
      global: { plugins: [...defaultPlugins()], mocks, provide: mocks }
    })
  }
}
