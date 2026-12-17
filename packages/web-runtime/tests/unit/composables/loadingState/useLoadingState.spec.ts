import { unref } from 'vue'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { LoadingService, LoadingTaskState } from '@opencloud-eu/web-pkg'
import { useLoadingState } from '../../../../src/composables/loadingState'

describe('useLoadingState', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('follows the loading service', async () => {
    const loadingService = new LoadingService()
    let state: ReturnType<typeof useLoadingState>
    const mocks = { ...defaultComponentMocks(), $loadingService: loadingService }
    getComposableWrapper(
      () => {
        state = useLoadingState()
      },
      { mocks, provide: mocks }
    )
    expect(unref(state.isLoading)).toBe(false)

    let report: (state: LoadingTaskState) => void
    let finish: () => void
    const task = loadingService.addTask(
      ({ setProgress }) => {
        report = setProgress
        return new Promise<void>((resolve) => {
          finish = resolve
        })
      },
      { debounceTime: 0, indeterminate: false }
    )
    await vi.runAllTimersAsync()
    expect(unref(state.isLoading)).toBe(true)

    report({ total: 10, current: 4 })
    expect(unref(state.currentProgress)).toBe(40)

    finish()
    await task
    expect(unref(state.isLoading)).toBe(false)
  })

  it('stops following the loading service when it is unmounted', async () => {
    const loadingService = new LoadingService()
    let state: ReturnType<typeof useLoadingState>
    const mocks = { ...defaultComponentMocks(), $loadingService: loadingService }
    const wrapper = getComposableWrapper(
      () => {
        state = useLoadingState()
      },
      { mocks, provide: mocks }
    )
    wrapper.unmount()

    loadingService.addTask(() => new Promise<void>(() => undefined), { debounceTime: 0 })
    await vi.runAllTimersAsync()

    expect(loadingService.isLoading).toBe(true)
    expect(unref(state.isLoading)).toBe(false)
  })
})
