import { EventSourceMessage, fetchEventSource } from '@microsoft/fetch-event-source'
import {
  SSEAdapter,
  sse,
  resetSSE,
  MESSAGE_TYPE,
  RetriableError,
  SSE_CONNECTED_EVENT
} from '../../src/sse'
import { Mock } from 'vitest'

vi.mock('@microsoft/fetch-event-source', () => ({
  fetchEventSource: vi.fn()
}))

const url = 'https://opencloud.test/'

const eventStreamResponse = () =>
  new Response(null, { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
describe('SSEAdapter', () => {
  let mockFetch: Mock

  beforeEach(() => {
    mockFetch = vi.fn()

    // Mock fetchEventSource and window.fetch

    global.window.fetch = mockFetch
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  test('it should initialize the SSEAdapter', () => {
    const fetchOptions = { method: 'GET', headers: { Authorization: 'Bearer xy' } }

    const sseAdapter = new SSEAdapter(url, fetchOptions)

    expect(sseAdapter.url).toBe(url)
    expect(sseAdapter.fetchOptions).toBe(fetchOptions)
    expect(sseAdapter.readyState).toBe(sseAdapter.CONNECTING)
  })

  test('it should call connect and set up event listeners', () => {
    const fetchOptions = { method: 'GET', headers: { Authorization: 'Bearer xy' } }
    const sseAdapter = new SSEAdapter(url, fetchOptions)

    const fetchEventSourceMock = vi.mocked(fetchEventSource)
    expect(fetchEventSourceMock).toHaveBeenCalledWith(url, expect.any(Object))
    expect(fetchEventSourceMock.mock.calls[0][1].onopen).toEqual(expect.any(Function))

    fetchEventSourceMock.mock.calls[0][1].onopen(eventStreamResponse())

    expect(sseAdapter.readyState).toBe(sseAdapter.OPEN)
  })

  describe('onopen', () => {
    test.each([
      [
        'an error status',
        new Response(null, { status: 401, headers: { 'Content-Type': 'text/event-stream' } })
      ],
      [
        'an html page',
        new Response('<html />', { status: 200, headers: { 'Content-Type': 'text/html' } })
      ],
      ['no content type', new Response(null, { status: 200 })]
    ])('it should reject a response with %s', async (_, response) => {
      const sseAdapter = new SSEAdapter(url, { headers: { Authorization: 'Bearer xy' } })
      const onopen = vi.fn()
      sseAdapter.onopen = onopen

      await expect(vi.mocked(fetchEventSource).mock.calls[0][1].onopen(response)).rejects.toThrow()

      expect(onopen).not.toHaveBeenCalled()
    })

    test('it should accept an event stream', async () => {
      const sseAdapter = new SSEAdapter(url, { headers: { Authorization: 'Bearer xy' } })
      const onopen = vi.fn()
      sseAdapter.onopen = onopen

      await vi.mocked(fetchEventSource).mock.calls[0][1].onopen(
        new Response(null, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream; charset=utf-8' }
        })
      )

      expect(onopen).toHaveBeenCalled()
    })
  })

  describe('connected event', () => {
    const createAdapter = () => {
      const sseAdapter = new SSEAdapter(url, { headers: { Authorization: 'Bearer xy' } })
      const onConnected = vi.fn()
      sseAdapter.addEventListener(SSE_CONNECTED_EVENT, onConnected)
      return { sseAdapter, onConnected }
    }
    const getOptions = (call = 0) => vi.mocked(fetchEventSource).mock.calls[call][1]

    test('it should fire on the first connect', async () => {
      const { onConnected } = createAdapter()

      await getOptions().onopen(eventStreamResponse())

      expect(onConnected).toHaveBeenCalledTimes(1)
    })

    test('it should fire once on the next open after an error', async () => {
      const { onConnected } = createAdapter()
      const options = getOptions()
      await options.onopen(eventStreamResponse())
      onConnected.mockClear()

      options.onerror(new Error('connection lost'))
      await options.onopen(eventStreamResponse())
      await options.onopen(eventStreamResponse())

      expect(onConnected).toHaveBeenCalledTimes(1)
    })

    test('it should fire on the next open after the stream got closed', async () => {
      const { onConnected } = createAdapter()
      const options = getOptions()
      await options.onopen(eventStreamResponse())
      onConnected.mockClear()

      expect(() => options.onclose()).toThrow(RetriableError)
      await options.onopen(eventStreamResponse())

      expect(onConnected).toHaveBeenCalledTimes(1)
    })

    test('it should not fire before a valid response', async () => {
      const { onConnected } = createAdapter()
      const options = getOptions()
      await options.onopen(eventStreamResponse())
      onConnected.mockClear()

      options.onerror(new Error('connection lost'))
      await expect(options.onopen(new Response(null, { status: 502 }))).rejects.toThrow()

      expect(onConnected).not.toHaveBeenCalled()
    })

    test('it should not fire on the reconnect after a language change', async () => {
      const { sseAdapter, onConnected } = createAdapter()
      await getOptions().onopen(eventStreamResponse())
      onConnected.mockClear()

      sseAdapter.updateLanguage('de')
      await getOptions(1).onopen(eventStreamResponse())

      expect(onConnected).not.toHaveBeenCalled()
    })

    test('it should not pass a server event of the same name to the listeners', () => {
      const { onConnected } = createAdapter()

      getOptions().onmessage({ data: '', event: SSE_CONNECTED_EVENT } as EventSourceMessage)

      expect(onConnected).not.toHaveBeenCalled()
    })
  })

  test('it should close the previous connection on a language change', () => {
    const sseAdapter = new SSEAdapter(url, { headers: { Authorization: 'Bearer xy' } })
    const firstSignal = vi.mocked(fetchEventSource).mock.calls[0][1].signal

    sseAdapter.updateLanguage('de')
    sseAdapter.updateLanguage('en')

    const secondSignal = vi.mocked(fetchEventSource).mock.calls[1][1].signal
    expect(firstSignal.aborted).toBe(true)
    expect(secondSignal.aborted).toBe(true)
    expect(vi.mocked(fetchEventSource).mock.calls[2][1].signal.aborted).toBe(false)
  })

  test('it should handle onmessage events', () => {
    const fetchOptions = { method: 'GET', headers: { Authorization: 'Bearer xy' } }
    const sseAdapter = new SSEAdapter(url, fetchOptions)
    const message = { data: 'Message data', event: MESSAGE_TYPE.NOTIFICATION } as EventSourceMessage

    const messageListener = vi.fn()
    sseAdapter.addEventListener(MESSAGE_TYPE.NOTIFICATION, messageListener)
    const fetchEventSourceMock = vi.mocked(fetchEventSource)
    fetchEventSourceMock.mock.calls[0][1].onmessage(message)

    expect(messageListener).toHaveBeenCalledWith(expect.any(Object))
  })

  test('it should handle onclose events and throw RetriableError', () => {
    const fetchOptions = { method: 'GET', headers: { Authorization: 'Bearer xy' } }
    new SSEAdapter(url, fetchOptions)
    const fetchEventSourceMock = vi.mocked(fetchEventSource)
    expect(() => {
      // Simulate onclose
      fetchEventSourceMock.mock.calls[0][1].onclose()
    }).toThrow(RetriableError)
  })

  test('it should call fetchProvider with fetch options', () => {
    const fetchOptions = { headers: { Authorization: 'Bearer xy' } }
    const sseAdapter = new SSEAdapter(url, fetchOptions)

    sseAdapter.fetchProvider(url, fetchOptions)

    expect(mockFetch).toHaveBeenCalledWith(url, { ...fetchOptions, cache: 'no-store' })
  })

  test('it should update the access token in fetch options', () => {
    const fetchOptions = { headers: { Authorization: 'Bearer xy' } }
    const sseAdapter = new SSEAdapter(url, fetchOptions)

    const token = 'new-token'
    sseAdapter.updateAccessToken(token)

    expect(sseAdapter.fetchOptions.headers.Authorization).toBe(`Bearer ${token}`)
  })

  test('it should not connect without an access token or credentials', () => {
    new SSEAdapter(url, { headers: {} })

    expect(fetchEventSource).not.toHaveBeenCalled()
  })

  test('it should connect with credentials but without an access token', () => {
    new SSEAdapter(url, { headers: {}, credentials: 'include' })

    expect(fetchEventSource).toHaveBeenCalledTimes(1)
  })

  test('it should connect on the first access token only', () => {
    const sseAdapter = new SSEAdapter(url, { headers: {} })

    sseAdapter.updateAccessToken('token')
    sseAdapter.updateAccessToken('other-token')

    expect(fetchEventSource).toHaveBeenCalledTimes(1)
  })

  test('it should not connect on a language change without an access token', () => {
    const sseAdapter = new SSEAdapter(url, { headers: {} })

    sseAdapter.updateLanguage('de')

    expect(fetchEventSource).not.toHaveBeenCalled()
  })

  test('it should close the SSEAdapter', () => {
    const fetchOptions = { method: 'GET', headers: { Authorization: 'Bearer xy' } }
    const sseAdapter = new SSEAdapter(url, fetchOptions)

    sseAdapter.close()

    expect(sseAdapter.readyState).toBe(sseAdapter.CLOSED)
  })
})

describe('sse', () => {
  afterEach(() => {
    resetSSE()
  })

  test('it should create and return an SSEAdapter instance', () => {
    const fetchOptions = { method: 'GET', headers: { Authorization: 'Bearer xy' } }
    const eventSource = sse(url, fetchOptions)

    expect(eventSource).toBeInstanceOf(SSEAdapter)
    expect(eventSource.url).toBe(`${url}ocs/v2.php/apps/notifications/api/v1/notifications/sse`)
  })
})
