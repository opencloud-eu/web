import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type * as MermaidHelpers from '../../../../src/editor/helpers/mermaid'
import { parseSvgSize } from '../../../../src/editor/helpers/mermaid'

type SandboxRequest = { id: number; code: string; theme: string }
type SandboxResponse = Record<string, unknown>
type SandboxOptions = {
  ready?: boolean | null
  respond?: (request: SandboxRequest) => SandboxResponse | undefined
}

const ports: MessagePort[] = []

function findSandboxFrame() {
  return document.querySelector<HTMLIFrameElement>('body > iframe')
}

function svgOf(code: string) {
  return `<svg viewBox="0 0 200 100">${code}</svg>`
}

function srcOf(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** port messages are not driven by fake timers */
function deliverMessages() {
  return new Promise((resolve) => setImmediate(resolve))
}

function useFakeTimeouts() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
}

/**
 * Plays the part of the sandboxed document, which the test environment does not run.
 */
function startSandbox({ ready = true, respond }: SandboxOptions = {}) {
  const scripts: string[] = []
  const requests: SandboxRequest[] = []
  let sandboxPort: MessagePort

  Object.defineProperty(findSandboxFrame(), 'contentWindow', {
    value: {
      postMessage: (_message: unknown, _targetOrigin: string, [port]: MessagePort[]) => {
        sandboxPort = port
        ports.push(port)
        port.onmessage = ({ data }) => {
          if (data.script) {
            scripts.push(data.script)
            if (ready !== null) {
              port.postMessage({ ready })
            }
            return
          }
          requests.push(data)
          const response = respond ? respond(data) : { svg: svgOf(data.code) }
          if (response) {
            port.postMessage({ id: data.id, ...response })
          }
        }
      }
    }
  })
  findSandboxFrame().dispatchEvent(new Event('load'))

  return {
    scripts,
    requests,
    reply: (id: number, response: SandboxResponse) => sandboxPort.postMessage({ id, ...response })
  }
}

describe('renderMermaid', () => {
  let renderMermaid: typeof MermaidHelpers.renderMermaid
  let retainMermaidSandbox: typeof MermaidHelpers.retainMermaidSandbox
  let MermaidSandboxError: typeof MermaidHelpers.MermaidSandboxError
  const fetchMock = vi.fn()

  beforeEach(async () => {
    // fresh module, so every test starts without a sandbox
    vi.resetModules()
    ;({ renderMermaid, retainMermaidSandbox, MermaidSandboxError } =
      await import('../../../../src/editor/helpers/mermaid'))
    fetchMock.mockReset()
    fetchMock.mockResolvedValue({ ok: true, text: () => Promise.resolve('mermaid script') })
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    ports.splice(0).forEach((port) => port.close())
    document.body.innerHTML = ''
  })

  it('renders in a hidden iframe that may only run scripts', async () => {
    const image = renderMermaid('pie')
    const frame = findSandboxFrame()
    const { scripts } = startSandbox()

    await image
    expect(frame.getAttribute('sandbox')).toBe('allow-scripts')
    expect(frame.hidden).toBe(true)
    expect(frame.srcdoc).toContain("default-src 'none'")
    expect(scripts).toEqual(['mermaid script'])
  })

  it('returns the diagram as an image in its natural size', async () => {
    const image = renderMermaid('pie')
    startSandbox()

    await expect(image).resolves.toEqual({
      src: srcOf(svgOf('pie')),
      style: { width: '200px', aspectRatio: '200 / 100' }
    })
  })

  it('renders with the default theme', async () => {
    const image = renderMermaid('pie')
    const { requests } = startSandbox()
    await image

    expect(requests).toEqual([{ id: expect.any(Number), code: 'pie', theme: 'default' }])
  })

  it('uses the dark theme on request', async () => {
    const image = renderMermaid('pie', { dark: true })
    const { requests } = startSandbox()
    await image

    expect(requests[0].theme).toBe('dark')
  })

  it('uses one sandbox for all diagrams', async () => {
    const images = Promise.all([renderMermaid('pie'), renderMermaid('graph TD')])
    const { requests } = startSandbox()

    const [first, second] = await images
    await renderMermaid('gantt')

    expect(first.src).toBe(srcOf(svgOf('pie')))
    expect(second.src).toBe(srcOf(svgOf('graph TD')))
    expect(new Set(requests.map(({ id }) => id)).size).toBe(3)
    expect(document.querySelectorAll('iframe')).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('rejects on syntax errors without blocking later renders', async () => {
    const failing = renderMermaid('oops')
    startSandbox({
      respond: ({ code }) => (code === 'oops' ? { error: 'Parse error' } : { svg: svgOf(code) })
    })

    await expect(failing).rejects.toThrow('Parse error')
    await expect(failing).rejects.not.toBeInstanceOf(MermaidSandboxError)
    await expect(renderMermaid('pie')).resolves.toMatchObject({ src: srcOf(svgOf('pie')) })
  })

  it('does not trust the types of what the sandbox returns', async () => {
    const image = renderMermaid('pie')
    startSandbox({ respond: () => ({ svg: 42 }) })

    await expect(image).resolves.toEqual({ src: srcOf('42'), style: { width: '100%' } })
  })

  it('rejects a diagram that can not be turned into an image', async () => {
    const image = renderMermaid('pie')
    startSandbox({ respond: () => ({ svg: '<svg>\ud800</svg>' }) })

    await expect(image).rejects.toThrow()
  })

  it('starts over after mermaid failed to load', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network error'))
    const failing = renderMermaid('pie')
    const failedFrame = findSandboxFrame()
    startSandbox()

    await expect(failing).rejects.toBeInstanceOf(MermaidSandboxError)
    await expect(failing).rejects.toMatchObject({ cause: new Error('network error') })
    expect(failedFrame.isConnected).toBe(false)

    const image = renderMermaid('pie')
    startSandbox()

    await expect(image).resolves.toMatchObject({ src: srcOf(svgOf('pie')) })
  })

  it('fails as the sandbox if mermaid can not be downloaded', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 404 })
    const failing = renderMermaid('pie')
    startSandbox()

    await expect(failing).rejects.toThrow('Failed to load mermaid (404)')
    await expect(failing).rejects.toBeInstanceOf(MermaidSandboxError)
  })

  it('starts over after mermaid failed to start in the sandbox', async () => {
    const failing = renderMermaid('pie')
    startSandbox({ ready: false })

    await expect(failing).rejects.toThrow('Mermaid failed to start')
    await expect(failing).rejects.toBeInstanceOf(MermaidSandboxError)
    expect(findSandboxFrame()).toBeNull()
  })

  it('starts over if the sandbox does not get ready in time', async () => {
    useFakeTimeouts()
    const failing = renderMermaid('pie')
    startSandbox({ ready: null })
    await deliverMessages()

    vi.advanceTimersByTime(15000)

    await expect(failing).rejects.toThrow('Mermaid did not start in time')
    await expect(failing).rejects.toBeInstanceOf(MermaidSandboxError)
    expect(findSandboxFrame()).toBeNull()
  })

  describe('stuck sandbox', () => {
    it('fails all pending renders and discards the sandbox if it stops answering', async () => {
      const first = renderMermaid('pie')
      // a blocked sandbox does not answer any other render either
      startSandbox({ respond: ({ code }) => (code === 'pie' ? { svg: svgOf(code) } : undefined) })
      await first

      useFakeTimeouts()
      const stuck = renderMermaid('stuck')
      const blocked = renderMermaid('blocked')
      await deliverMessages()
      vi.advanceTimersByTime(15000)

      await expect(stuck).rejects.toThrow('timed out')
      await expect(stuck).rejects.toBeInstanceOf(MermaidSandboxError)
      await expect(blocked).rejects.toThrow('timed out')
      expect(findSandboxFrame()).toBeNull()
    })

    it('keeps waiting as long as the sandbox answers one render after the other', async () => {
      const first = renderMermaid('pie')
      const { requests, reply } = startSandbox({
        respond: ({ code }) => (code === 'pie' ? { svg: svgOf(code) } : undefined)
      })
      await first

      useFakeTimeouts()
      const slow = renderMermaid('slow')
      const slower = renderMermaid('slower')
      await deliverMessages()

      vi.advanceTimersByTime(10000)
      reply(requests[1].id, { svg: svgOf('slow') })
      await deliverMessages()
      // longer than the timeout after the request, but not after the last answer
      vi.advanceTimersByTime(10000)

      expect(findSandboxFrame()).not.toBeNull()
      reply(requests[2].id, { svg: svgOf('slower') })
      await expect(slow).resolves.toMatchObject({ src: srcOf(svgOf('slow')) })
      await expect(slower).resolves.toMatchObject({ src: srcOf(svgOf('slower')) })
    })

    it('does not time out while nothing is pending', async () => {
      const image = renderMermaid('pie')
      startSandbox()
      await image

      useFakeTimeouts()
      vi.advanceTimersByTime(60000)

      expect(findSandboxFrame()).not.toBeNull()
    })
  })

  describe('sandbox script', () => {
    type MermaidStub = { initialize: ReturnType<typeof vi.fn>; render: ReturnType<typeof vi.fn> }

    function createMermaid(): MermaidStub {
      return {
        initialize: vi.fn(),
        render: vi.fn().mockResolvedValue({ svg: '<svg viewBox="0 0 20 10"><rect></svg>' })
      }
    }

    /**
     * Runs the script of the sandboxed document with a stubbed mermaid.
     */
    function runSandboxScript(mermaid: MermaidStub) {
      const frame = findSandboxFrame()
      const [, script] = frame.srcdoc.match(/<script>([\s\S]*)<\/script>/)
      let connect: (event: { ports: MessagePort[] }) => void
      new Function('addEventListener', 'mermaid', script)(
        (_type: string, listener: typeof connect) => (connect = listener),
        mermaid
      )

      Object.defineProperty(frame, 'contentWindow', {
        value: {
          postMessage: (_message: unknown, _targetOrigin: string, [port]: MessagePort[]) => {
            ports.push(port)
            connect({ ports: [port] })
          }
        }
      })
      frame.dispatchEvent(new Event('load'))
    }

    beforeEach(() => {
      fetchMock.mockResolvedValue({ ok: true, text: () => Promise.resolve('/* mermaid */') })
    })

    afterEach(() => {
      document.head.querySelectorAll('script').forEach((script) => script.remove())
    })

    it('loads the given mermaid script and renders with it', async () => {
      const mermaid = createMermaid()
      const image = renderMermaid('pie', { dark: true })
      runSandboxScript(mermaid)
      const { src, style } = await image

      expect(document.head.querySelector('script').textContent).toBe('/* mermaid */')
      expect(mermaid.initialize).toHaveBeenCalledWith(
        expect.objectContaining({ securityLevel: 'strict', startOnLoad: false })
      )
      expect(mermaid.render).toHaveBeenCalledWith(
        expect.stringMatching(/^mermaid-diagram-\d+$/),
        'pie',
        { config: { theme: 'dark' } }
      )
      expect(style).toEqual({ width: '20px', aspectRatio: '20 / 10' })
      const svg = decodeURIComponent(src.split(',')[1])
      expect(svg).toMatch(/^<svg [^>]*viewBox="0 0 20 10"[^>]*>(<rect\/>|<rect><\/rect>)<\/svg>$/)
    })

    it.each([
      ['an error', new Error('Parse error')],
      ['anything else', 'Parse error']
    ])('reports a render that throws %s', async (_name, error) => {
      const mermaid = createMermaid()
      mermaid.render.mockRejectedValueOnce(error)
      const failing = renderMermaid('oops')
      runSandboxScript(mermaid)

      await expect(failing).rejects.toThrow('Parse error')
      await expect(renderMermaid('pie')).resolves.toMatchObject({ style: { width: '20px' } })
    })

    it('reports a mermaid that fails to start', async () => {
      const mermaid = createMermaid()
      mermaid.initialize.mockImplementation(() => {
        throw new Error('broken')
      })
      const failing = renderMermaid('pie')
      runSandboxScript(mermaid)

      await expect(failing).rejects.toThrow('Mermaid failed to start')
    })
  })

  describe('sandbox lifetime', () => {
    async function renderOnce() {
      const image = renderMermaid('pie')
      startSandbox()
      await image
    }

    it('discards the sandbox once its last user released it', async () => {
      const releaseFirst = retainMermaidSandbox()
      const releaseSecond = retainMermaidSandbox()
      await renderOnce()
      vi.useFakeTimers()

      releaseFirst()
      // releasing twice does not count twice
      releaseFirst()
      vi.runAllTimers()
      expect(findSandboxFrame()).not.toBeNull()

      releaseSecond()
      vi.runAllTimers()
      expect(findSandboxFrame()).toBeNull()
    })

    it('keeps the sandbox if it is retained again right away', async () => {
      const release = retainMermaidSandbox()
      await renderOnce()
      vi.useFakeTimers()

      release()
      const releaseNext = retainMermaidSandbox()
      vi.runAllTimers()

      expect(findSandboxFrame()).not.toBeNull()
      releaseNext()
    })

    it('rejects renders that are still pending when the sandbox is discarded', async () => {
      const release = retainMermaidSandbox()
      vi.useFakeTimers()
      // the sandbox never finishes loading
      const starting = renderMermaid('pie')

      release()
      vi.runAllTimers()

      await expect(starting).rejects.toThrow('aborted')
      expect(findSandboxFrame()).toBeNull()
    })
  })
})

describe('parseSvgSize', () => {
  it.each([
    ['<svg viewBox="0 0 200 100"></svg>', { width: 200, height: 100 }],
    [
      '<svg id="a" width="100%" viewBox="-8 -8 370.5 401.25" role="img">',
      { width: 370.5, height: 401.25 }
    ],
    ["<svg viewBox='0,0,20,10'>", { width: 20, height: 10 }],
    ['<svg viewBox=" 0  0  20  10 ">', { width: 20, height: 10 }]
  ])('reads the size from the view box of %s', (svg, size) => {
    expect(parseSvgSize(svg)).toEqual(size)
  })

  it.each([
    '<svg></svg>',
    '<svg viewBox="0 0 200"></svg>',
    '<svg viewBox="0 0 0 100"></svg>',
    '<svg viewBox="0 0 -5 100"></svg>',
    '<svg viewBox="0 0 a b"></svg>',
    '<svg viewBox="0 0 Infinity 100"></svg>',
    '<div viewBox="0 0 200 100"></div>',
    ''
  ])('returns null for %s', (svg) => {
    expect(parseSvgSize(svg)).toBeNull()
  })

  it('ignores the view box of nested elements', () => {
    expect(parseSvgSize('<svg><marker viewBox="0 0 10 10"></marker></svg>')).toBeNull()
  })
})
