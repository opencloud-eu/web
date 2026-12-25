import { nextTick, ref } from 'vue'
import { HttpError, type Resource } from '@opencloud-eu/web-client'
import { MESSAGE_TYPE } from '@opencloud-eu/web-client/sse'
import { getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { useProcessingFinished } from '../../../../src/composables/sse'

const FILE = {
  id: 'storage$space!file-1',
  fileId: 'storage$space!file-1',
  path: '/file.txt',
  etag: 'etag-1',
  processing: true
} as Resource
const PROCESSED_FILE = { ...FILE, etag: 'etag-2', processing: false } as Resource

function deferred() {
  let resolve: (resource: Resource) => void
  const promise = new Promise<Resource>((r) => (resolve = r))
  return { promise, resolve }
}

function setup({
  supportSSE = true,
  publicLinkContextReady = false,
  resource = FILE as Resource | undefined,
  loadResource = vi.fn<(resource: Resource, signal: AbortSignal) => Promise<Resource>>()
} = {}) {
  const listeners = new Map<string, Set<(msg: MessageEvent) => void>>()
  const sseAuthenticated = {
    addEventListener: vi.fn((topic: string, listener: (msg: MessageEvent) => void) => {
      listeners.set(topic, (listeners.get(topic) ?? new Set()).add(listener))
    }),
    removeEventListener: vi.fn((topic: string, listener: (msg: MessageEvent) => void) => {
      listeners.get(topic)?.delete(listener)
    })
  }
  const resourceRef = ref(resource)
  const onFinished = vi.fn()
  const onFailed = vi.fn()
  const wrapper = getComposableWrapper(
    () => {
      useProcessingFinished({ resource: resourceRef, loadResource, onFinished, onFailed })
    },
    {
      provide: { $clientService: { sseAuthenticated } },
      pluginOptions: {
        piniaOptions: {
          authState: { accessToken: 'token', publicLinkContextReady },
          capabilityState: { capabilities: { core: { 'support-sse': supportSSE } as any } }
        }
      }
    }
  )

  return {
    wrapper,
    sseAuthenticated,
    resourceRef,
    loadResource,
    onFinished,
    onFailed,
    listenerCount: () => listeners.get(MESSAGE_TYPE.POSTPROCESSING_FINISHED)?.size ?? 0,
    async emit(data: Record<string, unknown>) {
      for (const listener of listeners.get(MESSAGE_TYPE.POSTPROCESSING_FINISHED) ?? []) {
        listener({ data: JSON.stringify(data) } as MessageEvent)
      }
      await vi.advanceTimersByTimeAsync(0)
    }
  }
}

describe('useProcessingFinished', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  describe('with SSE', () => {
    it('listens and checks the resource right away, in case it finished meanwhile', async () => {
      const s = setup({ loadResource: vi.fn().mockResolvedValue(FILE) })
      await vi.advanceTimersByTimeAsync(0)

      expect(s.listenerCount()).toBe(1)
      expect(s.loadResource).toHaveBeenCalledTimes(1)
      expect(s.loadResource).toHaveBeenCalledWith(FILE, expect.any(AbortSignal))
    })

    it('does not listen while the resource is not processed', () => {
      const s = setup({ resource: PROCESSED_FILE })

      expect(s.sseAuthenticated.addEventListener).not.toHaveBeenCalled()
      expect(s.loadResource).not.toHaveBeenCalled()
    })

    it('reports an end that the first check finds', async () => {
      const s = setup({ loadResource: vi.fn().mockResolvedValue(PROCESSED_FILE) })
      await vi.advanceTimersByTimeAsync(0)

      expect(s.onFinished).toHaveBeenCalledExactlyOnceWith(PROCESSED_FILE)
      expect(s.listenerCount()).toBe(0)
    })

    it('reports the end with the loaded resource on the event', async () => {
      const loadResource = vi.fn().mockResolvedValueOnce(FILE).mockResolvedValueOnce(PROCESSED_FILE)
      const s = setup({ loadResource })
      await vi.advanceTimersByTimeAsync(0)
      expect(s.onFinished).not.toHaveBeenCalled()

      await s.emit({ itemid: FILE.id })

      expect(loadResource).toHaveBeenCalledTimes(2)
      expect(s.onFinished).toHaveBeenCalledExactlyOnceWith(PROCESSED_FILE)
      expect(s.listenerCount()).toBe(0)
    })

    it('polls every 30 seconds in case an event got missed', async () => {
      const s = setup({ loadResource: vi.fn().mockResolvedValue(FILE) })
      await vi.advanceTimersByTimeAsync(0)

      await vi.advanceTimersByTimeAsync(29999)
      expect(s.loadResource).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(1)
      expect(s.loadResource).toHaveBeenCalledTimes(2)
      await vi.advanceTimersByTimeAsync(30000)
      expect(s.loadResource).toHaveBeenCalledTimes(3)
    })

    it('polls sooner when the resource is still reported as processed after the event', async () => {
      const loadResource = vi
        .fn()
        .mockResolvedValueOnce(FILE)
        .mockResolvedValueOnce(FILE)
        .mockResolvedValueOnce(PROCESSED_FILE)
      const s = setup({ loadResource })
      await vi.advanceTimersByTimeAsync(0)

      await s.emit({ itemid: FILE.id })
      expect(s.onFinished).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(2000)

      expect(loadResource).toHaveBeenCalledTimes(3)
      expect(s.onFinished).toHaveBeenCalledTimes(1)
    })

    it('checks again when an event arrives during a check', async () => {
      const first = deferred()
      const second = deferred()
      const loadResource = vi
        .fn()
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise)
      const s = setup({ loadResource })
      await vi.advanceTimersByTimeAsync(0)

      await s.emit({ itemid: FILE.id })
      await s.emit({ itemid: FILE.id })
      expect(loadResource).toHaveBeenCalledTimes(1)

      first.resolve(FILE)
      await vi.advanceTimersByTimeAsync(0)
      expect(loadResource).toHaveBeenCalledTimes(2)

      second.resolve(PROCESSED_FILE)
      await vi.advanceTimersByTimeAsync(0)
      expect(s.onFinished).toHaveBeenCalledExactlyOnceWith(PROCESSED_FILE)
    })

    it('drops a check of the resource before it changed, e.g. by another save', async () => {
      const first = deferred()
      const second = deferred()
      const loadResource = vi
        .fn()
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise)
      const s = setup({ loadResource })
      await vi.advanceTimersByTimeAsync(0)

      const savedAgain = { ...FILE, etag: 'etag-saved-again' } as Resource
      s.resourceRef.value = savedAgain
      await vi.advanceTimersByTimeAsync(0)
      expect(loadResource).toHaveBeenCalledTimes(2)
      expect(loadResource.mock.calls[0][1].aborted).toBe(true)

      first.resolve(PROCESSED_FILE)
      await vi.advanceTimersByTimeAsync(0)
      expect(s.onFinished).not.toHaveBeenCalled()

      second.resolve({ ...savedAgain, processing: false })
      await vi.advanceTimersByTimeAsync(0)
      expect(s.onFinished).toHaveBeenCalledExactlyOnceWith({ ...savedAgain, processing: false })
    })

    it('checks the current resource, e.g. after a rename', async () => {
      const s = setup({ loadResource: vi.fn().mockResolvedValue(FILE) })
      await vi.advanceTimersByTimeAsync(0)

      const renamedFile = { ...FILE, path: '/renamed.txt' } as Resource
      s.resourceRef.value = renamedFile
      await s.emit({ itemid: FILE.id })

      expect(s.loadResource).toHaveBeenLastCalledWith(renamedFile, expect.any(AbortSignal))
    })

    it('ignores events of other resources', async () => {
      const s = setup({ loadResource: vi.fn().mockResolvedValue(FILE) })
      await vi.advanceTimersByTimeAsync(0)

      await s.emit({ itemid: 'storage$space!file-9' })

      expect(s.loadResource).toHaveBeenCalledTimes(1)
    })

    it('matches a share recipient by the composite file id', async () => {
      const loadResource = vi.fn().mockResolvedValueOnce(FILE).mockResolvedValue(PROCESSED_FILE)
      const s = setup({ resource: { ...FILE, id: 'share-id' }, loadResource })
      await vi.advanceTimersByTimeAsync(0)

      await s.emit({ itemid: FILE.fileId })

      expect(s.onFinished).toHaveBeenCalledTimes(1)
    })

    it('ignores events after the end', async () => {
      const s = setup({ loadResource: vi.fn().mockResolvedValue(PROCESSED_FILE) })
      await vi.advanceTimersByTimeAsync(0)

      await s.emit({ itemid: FILE.id })

      expect(s.loadResource).toHaveBeenCalledTimes(1)
      expect(s.onFinished).toHaveBeenCalledTimes(1)
    })

    it('stops listening on unmount', () => {
      const s = setup({ loadResource: vi.fn().mockResolvedValue(FILE) })

      s.wrapper.unmount()

      expect(s.listenerCount()).toBe(0)
    })
  })

  describe('without SSE', () => {
    it.each([
      ['SSE unsupported', { supportSSE: false }],
      ['public link context', { publicLinkContextReady: true }]
    ])('polls with %s', async (_, options) => {
      const s = setup({ ...options, loadResource: vi.fn().mockResolvedValue(PROCESSED_FILE) })

      await vi.advanceTimersByTimeAsync(1999)
      expect(s.loadResource).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(1)

      expect(s.sseAuthenticated.addEventListener).not.toHaveBeenCalled()
      expect(s.loadResource).toHaveBeenCalledWith(FILE, expect.any(AbortSignal))
      expect(s.onFinished).toHaveBeenCalledExactlyOnceWith(PROCESSED_FILE)
    })

    it('backs off from 2 to 30 seconds between the polls', async () => {
      const s = setup({ supportSSE: false, loadResource: vi.fn().mockResolvedValue(FILE) })
      const expectedCalls: [number, number][] = [
        [1999, 0],
        [1, 1],
        [4000, 2],
        [8000, 3],
        [16000, 4],
        [29999, 4],
        [1, 5],
        [30000, 6]
      ]

      for (const [ms, calls] of expectedCalls) {
        await vi.advanceTimersByTimeAsync(ms)
        expect(s.loadResource).toHaveBeenCalledTimes(calls)
      }
      expect(s.onFinished).not.toHaveBeenCalled()
    })

    it('keeps polling after a failed load', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const loadResource = vi
        .fn()
        .mockRejectedValueOnce(new Error('network'))
        .mockResolvedValueOnce(PROCESSED_FILE)
      const s = setup({ supportSSE: false, loadResource })

      await vi.advanceTimersByTimeAsync(2000)
      expect(s.onFinished).not.toHaveBeenCalled()
      expect(consoleErrorSpy).toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(4000)
      expect(s.onFinished).toHaveBeenCalledTimes(1)
      consoleErrorSpy.mockRestore()
    })

    it('keeps polling after a 401, which may be renewed', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const loadResource = vi
        .fn()
        .mockRejectedValueOnce(new HttpError('Unauthorized', undefined, 401))
        .mockResolvedValueOnce(PROCESSED_FILE)
      const s = setup({ supportSSE: false, loadResource })

      await vi.advanceTimersByTimeAsync(6000)

      expect(s.onFailed).not.toHaveBeenCalled()
      expect(s.onFinished).toHaveBeenCalledExactlyOnceWith(PROCESSED_FILE)
    })

    it.each([403, 404])(
      'stops and reports the failure when the resource is gone (%s)',
      async (statusCode) => {
        const error = new HttpError('gone', undefined, statusCode)
        const s = setup({ supportSSE: false, loadResource: vi.fn().mockRejectedValue(error) })

        await vi.advanceTimersByTimeAsync(120000)

        expect(s.loadResource).toHaveBeenCalledTimes(1)
        expect(s.onFailed).toHaveBeenCalledExactlyOnceWith(error)
        expect(s.onFinished).not.toHaveBeenCalled()
      }
    )

    it('stops polling once the processing finished', async () => {
      const s = setup({
        supportSSE: false,
        loadResource: vi.fn().mockResolvedValue(PROCESSED_FILE)
      })

      await vi.advanceTimersByTimeAsync(120000)

      expect(s.loadResource).toHaveBeenCalledTimes(1)
      expect(s.onFinished).toHaveBeenCalledTimes(1)
    })

    it('stops polling on unmount', async () => {
      const s = setup({ supportSSE: false, loadResource: vi.fn().mockResolvedValue(FILE) })

      s.wrapper.unmount()
      await vi.advanceTimersByTimeAsync(120000)

      expect(s.loadResource).not.toHaveBeenCalled()
    })

    it('aborts and drops a load that is running on unmount', async () => {
      const load = deferred()
      const loadResource = vi
        .fn<(resource: Resource, signal: AbortSignal) => Promise<Resource>>()
        .mockReturnValue(load.promise)
      const s = setup({ supportSSE: false, loadResource })

      await vi.advanceTimersByTimeAsync(2000)
      s.wrapper.unmount()
      load.resolve(PROCESSED_FILE)
      await vi.advanceTimersByTimeAsync(0)

      expect(loadResource.mock.calls[0][1].aborted).toBe(true)
      expect(s.onFinished).not.toHaveBeenCalled()
    })

    it('stops polling when the resource is no longer processed', async () => {
      const s = setup({ supportSSE: false, loadResource: vi.fn().mockResolvedValue(FILE) })

      s.resourceRef.value = PROCESSED_FILE
      await nextTick()
      await vi.advanceTimersByTimeAsync(120000)

      expect(s.loadResource).not.toHaveBeenCalled()
    })
  })
})
