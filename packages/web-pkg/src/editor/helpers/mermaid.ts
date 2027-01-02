// never inlined, the library build would embed all of mermaid as a data url
import mermaidUrl from 'mermaid/dist/mermaid.min.js?url&no-inline'

export const mermaidLanguage = 'mermaid'

/**
 * A rendered diagram for an `<img>`. Images can't run scripts, load resources or navigate.
 */
export type MermaidImage = {
  src: string
  style: Record<string, string>
}

/**
 * The sandbox failed, not the diagram. Its message is technical and not meant for users.
 */
export class MermaidSandboxError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'MermaidSandboxError'
  }
}

type Sandbox = {
  frame: HTMLIFrameElement
  port: Promise<MessagePort>
  abort: (error: Error) => void
}

type PendingRender = {
  resolve: (image: MermaidImage) => void
  reject: (error: Error) => void
}

const sandboxTimeout = 15000

// runs inside the sandbox, the first message on the port is the mermaid script
const sandboxScript = `
addEventListener('message', (event) => {
  const port = event.ports[0]
  port.onmessage = async ({ data }) => {
    if (data.script) {
      const script = document.createElement('script')
      script.textContent = data.script
      document.head.append(script)
      let ready = false
      try {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          suppressErrorRendering: true
        })
        ready = true
      } catch {}
      port.postMessage({ ready })
      return
    }
    try {
      const { svg } = await mermaid.render('mermaid-diagram-' + data.id, data.code, {
        config: { theme: data.theme }
      })
      // images need well-formed xml
      const template = document.createElement('template')
      template.innerHTML = svg
      const xml = new XMLSerializer().serializeToString(template.content.firstElementChild)
      port.postMessage({ id: data.id, svg: xml })
    } catch (error) {
      port.postMessage({ id: data.id, error: error instanceof Error ? error.message : String(error) })
    }
  }
}, { once: true })
`

// no network access, the sandbox only gets what is sent to it
const sandboxDocument = [
  '<!doctype html><html><head><meta charset="utf-8">',
  `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:">`,
  `</head><body><script>${sandboxScript}</script></body></html>`
].join('')

let sandbox: Sandbox | null = null
let mermaidScript: Promise<string> | null = null
let sandboxUsers = 0
let discardTimeout: ReturnType<typeof setTimeout> | undefined
let watchdog: ReturnType<typeof setTimeout> | undefined
let renderCount = 0
const pendingRenders = new Map<number, PendingRender>()

/**
 * Reads the natural size of an SVG from the view box of its root element.
 */
export function parseSvgSize(svg: string): { width: number; height: number } | null {
  const viewBox = svg.match(/<svg\b[^>]*\sviewBox\s*=\s*["']([^"']*)["']/i)
  if (!viewBox) {
    return null
  }
  const [, , width, height] = viewBox[1]
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  if (!(width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height))) {
    return null
  }
  return { width, height }
}

function toMermaidImage(svg: string): MermaidImage {
  const size = parseSvgSize(svg)
  return {
    src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    style: size
      ? { width: `${size.width}px`, aspectRatio: `${size.width} / ${size.height}` }
      : { width: '100%' }
  }
}

function loadMermaidScript(): Promise<string> {
  // mermaid is large, only load it once a diagram needs to be rendered
  mermaidScript ??= fetch(mermaidUrl)
    .then((response) => {
      if (!response.ok) {
        throw new MermaidSandboxError(`Failed to load mermaid (${response.status})`)
      }
      return response.text()
    })
    .catch((error) => {
      // allow a retry after e.g. a network failure
      mermaidScript = null
      throw error instanceof MermaidSandboxError
        ? error
        : new MermaidSandboxError('Failed to load mermaid', { cause: error })
    })
  return mermaidScript
}

function discardSandbox(error: Error) {
  clearTimeout(watchdog)
  sandbox?.frame.remove()
  sandbox?.abort(error)
  sandbox = null
  for (const { reject } of pendingRenders.values()) {
    reject(error)
  }
  pendingRenders.clear()
}

/**
 * A render that blocks the sandbox blocks all others, so the watchdog restarts with every answer.
 * Pending renders fail with the stuck one, the next render starts a new sandbox.
 */
function watchSandbox() {
  clearTimeout(watchdog)
  if (!pendingRenders.size) {
    return
  }
  watchdog = setTimeout(
    () => discardSandbox(new MermaidSandboxError('Rendering the diagram timed out')),
    sandboxTimeout
  )
}

function onSandboxMessage(data: any) {
  const pending = pendingRenders.get(data?.id)
  if (!pending) {
    return
  }
  pendingRenders.delete(data.id)
  watchSandbox()

  if (typeof data.error === 'string') {
    pending.reject(new Error(data.error))
    return
  }
  try {
    // the sandbox is not trusted, its svg never gets parsed as html by the app
    pending.resolve(toMermaidImage(String(data.svg ?? '')))
  } catch (error) {
    pending.reject(error instanceof Error ? error : new Error(String(error)))
  }
}

/**
 * Mermaid runs in an iframe with an opaque origin, so neither a malicious diagram
 * nor a vulnerability in mermaid can reach the app, its storage or the session.
 */
function connectSandbox(): Promise<MessagePort> {
  if (sandbox) {
    return sandbox.port
  }

  const frame = document.createElement('iframe')
  frame.setAttribute('sandbox', 'allow-scripts')
  // mermaid measures text without a layout
  frame.hidden = true
  frame.srcdoc = sandboxDocument

  let abort!: Sandbox['abort']
  const port = new Promise<MessagePort>((resolve, reject) => {
    abort = reject

    function fail(error: Error) {
      if (sandbox?.frame === frame) {
        discardSandbox(error)
      }
    }

    frame.addEventListener(
      'load',
      async () => {
        try {
          const script = await loadMermaidScript()
          if (sandbox?.frame !== frame) {
            return
          }
          const { port1, port2 } = new MessageChannel()
          const timeout = setTimeout(
            () => fail(new MermaidSandboxError('Mermaid did not start in time')),
            sandboxTimeout
          )
          port1.onmessage = ({ data }) => {
            if (typeof data?.ready !== 'boolean') {
              onSandboxMessage(data)
              return
            }
            clearTimeout(timeout)
            if (!data.ready) {
              fail(new MermaidSandboxError('Mermaid failed to start'))
              return
            }
            resolve(port1)
          }
          frame.contentWindow!.postMessage('connect', '*', [port2])
          port1.postMessage({ script })
        } catch (error) {
          fail(
            error instanceof MermaidSandboxError
              ? error
              : new MermaidSandboxError('Mermaid failed to start', { cause: error })
          )
        }
      },
      { once: true }
    )
  })

  sandbox = { frame, port, abort }
  document.body.append(frame)
  return port
}

/**
 * Keeps the sandbox for as long as it is in use, call the returned function to release it.
 * It gets discarded with its last user, so the diagrams of a document
 * never meet the ones of the next document in the same sandbox.
 */
export function retainMermaidSandbox(): () => void {
  clearTimeout(discardTimeout)
  sandboxUsers++
  let released = false

  return () => {
    if (released) {
      return
    }
    released = true
    if (--sandboxUsers > 0) {
      return
    }
    // deferred, the editor recreates its previews within a tick
    discardTimeout = setTimeout(() =>
      discardSandbox(new MermaidSandboxError('Rendering the diagram was aborted'))
    )
  }
}

/**
 * Renders mermaid code to an image. Throws on syntax errors.
 */
export async function renderMermaid(
  code: string,
  { dark = false }: { dark?: boolean } = {}
): Promise<MermaidImage> {
  const port = await connectSandbox()
  const id = ++renderCount

  return new Promise<MermaidImage>((resolve, reject) => {
    pendingRenders.set(id, { resolve, reject })
    if (pendingRenders.size === 1) {
      watchSandbox()
    }
    port.postMessage({ id, code, theme: dark ? 'dark' : 'default' })
  })
}
