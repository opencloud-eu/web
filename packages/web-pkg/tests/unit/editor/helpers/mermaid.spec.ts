import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { renderMermaid as RenderMermaid } from '../../../../src/editor/helpers/mermaid'

const { initialize, render } = vi.hoisted(() => ({ initialize: vi.fn(), render: vi.fn() }))
vi.mock('mermaid', () => ({ default: { initialize, render } }))

describe('renderMermaid', () => {
  let renderMermaid: typeof RenderMermaid

  beforeEach(async () => {
    // fresh module, so mermaid gets loaded and initialized again
    vi.resetModules()
    ;({ renderMermaid } = await import('../../../../src/editor/helpers/mermaid'))
    initialize.mockReset()
    render.mockReset()
    render.mockImplementation((id: string) => Promise.resolve({ svg: `<svg id="${id}"></svg>` }))
  })

  it('initializes once in strict security mode without error diagrams', async () => {
    await renderMermaid('pie')
    await renderMermaid('pie')

    expect(initialize).toHaveBeenCalledOnce()
    expect(initialize).toHaveBeenCalledWith({
      startOnLoad: false,
      securityLevel: 'strict',
      suppressErrorRendering: true
    })
  })

  it('renders with the default theme', async () => {
    await renderMermaid('pie')

    expect(render).toHaveBeenCalledWith(expect.any(String), 'pie', {
      config: { theme: 'default' }
    })
  })

  it('uses the dark theme on request', async () => {
    await renderMermaid('pie', { dark: true })

    expect(render).toHaveBeenCalledWith(expect.any(String), 'pie', {
      config: { theme: 'dark' }
    })
  })

  it('gives every diagram its own id', async () => {
    const [first, second] = await Promise.all([renderMermaid('pie'), renderMermaid('pie')])

    expect(first).not.toBe(second)
  })

  it('rejects on syntax errors without blocking later renders', async () => {
    render.mockRejectedValueOnce(new Error('Parse error'))

    await expect(renderMermaid('oops')).rejects.toThrow('Parse error')
    await expect(renderMermaid('pie')).resolves.toContain('<svg')
  })
})

describe('renderMermaid loading', () => {
  afterEach(() => {
    vi.doUnmock('mermaid')
    vi.resetModules()
  })

  it('loads mermaid again after a failed import', async () => {
    let fail = true
    vi.resetModules()
    vi.doMock('mermaid', () => {
      if (fail) {
        throw new Error('network error')
      }
      return {
        default: { initialize: vi.fn(), render: () => Promise.resolve({ svg: '<svg></svg>' }) }
      }
    })
    const { renderMermaid: render } = await import('../../../../src/editor/helpers/mermaid')

    await expect(render('pie')).rejects.toThrow()
    fail = false
    await expect(render('pie')).resolves.toBe('<svg></svg>')
  })
})
