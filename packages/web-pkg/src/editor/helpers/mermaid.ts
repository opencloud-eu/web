import type { Mermaid } from 'mermaid'

export const mermaidLanguage = 'mermaid'

let mermaidPromise: Promise<Mermaid> | null = null
let renderCount = 0

function loadMermaid(): Promise<Mermaid> {
  // mermaid is large, only load it once a diagram needs to be rendered
  mermaidPromise ??= import('mermaid').then(
    ({ default: mermaid }) => {
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        suppressErrorRendering: true
      })
      return mermaid
    },
    (error) => {
      // allow a retry after e.g. a network failure
      mermaidPromise = null
      throw error
    }
  )
  return mermaidPromise
}

/**
 * Renders mermaid code to an SVG string. Throws on syntax errors.
 */
export async function renderMermaid(
  code: string,
  { dark = false }: { dark?: boolean } = {}
): Promise<string> {
  const id = `mermaid-diagram-${++renderCount}`
  const mermaid = await loadMermaid()
  const { svg } = await mermaid.render(id, code, {
    config: { theme: dark ? 'dark' : 'default' }
  })
  return svg
}
