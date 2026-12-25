import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Editor } from '@tiptap/core'
import { printEditorContent } from '../../../../src/editor/helpers/print'

const renderMermaidMock = vi.fn()
vi.mock('../../../../src/editor/helpers/mermaid', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/editor/helpers/mermaid')>()),
  renderMermaid: (...args: unknown[]) => renderMermaidMock(...args)
}))

function createEditor(content: string): Editor {
  return {
    getHTML: () => content
  } as unknown as Editor
}

function createMockWindow(readyState: DocumentReadyState = 'complete') {
  const listeners: Record<string, Array<() => void>> = {}

  const mockDocument = {
    title: '',
    readyState,
    head: {
      append: vi.fn()
    },
    body: {
      append: vi.fn()
    },
    close: vi.fn(),
    createElement: (tag: string) => document.createElement(tag),
    importNode: (node: Node, deep: boolean) => document.importNode(node, deep)
  }

  return {
    document: mockDocument,
    focus: vi.fn(),
    print: vi.fn(),
    close: vi.fn(),
    addEventListener: vi.fn((event: string, listener: () => void) => {
      listeners[event] = [...(listeners[event] ?? []), listener]
    }),
    dispatch: (event: string) => listeners[event]?.forEach((listener) => listener())
  }
}

describe('printEditorContent', () => {
  let windowOpenSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    windowOpenSpy = vi.spyOn(window, 'open')
  })

  afterEach(() => {
    windowOpenSpy.mockRestore()
    renderMermaidMock.mockReset()
  })

  it('embeds editor html in the print document', async () => {
    const mockWindow = createMockWindow()
    windowOpenSpy.mockReturnValue(mockWindow as any)

    const editor = createEditor(
      '<p><span style="background-color: #ffffcc; color: #000000;">highlighted</span></p>'
    )

    await printEditorContent(editor, 'My document')

    expect(mockWindow.document.title).toBe('My document')
    expect(mockWindow.document.head.append).toHaveBeenCalled()
    expect(mockWindow.document.body.append).toHaveBeenCalled()

    const styleCall = mockWindow.document.head.append.mock.calls[0][0]
    expect(styleCall.textContent).toContain('body { padding: 20mm; }')
    expect(styleCall.textContent).toContain('@media print { body { padding: 0; } }')

    const contentCall = mockWindow.document.body.append.mock.calls[0][0]
    expect(contentCall.innerHTML).toContain('background-color: #ffffcc; color: #000000;')
  })

  it('defines print color adjustment in the stylesheet', async () => {
    const stylesheetPath = resolve(
      process.cwd(),
      'packages/web-pkg/src/editor/styles/print-editor.css'
    )
    const stylesheet = readFileSync(stylesheetPath, 'utf8')

    expect(stylesheet).toContain('-webkit-print-color-adjust: exact;')
    expect(stylesheet).toContain('print-color-adjust: exact;')
    expect(stylesheet).toContain('th {')
    expect(stylesheet).toContain('background: rgba(148, 163, 184, 0.08);')
  })

  it('closes the print document stream so it can finish loading', async () => {
    const mockWindow = createMockWindow()
    windowOpenSpy.mockReturnValue(mockWindow as any)

    await printEditorContent(createEditor('<p>content</p>'), 'My document')

    expect(mockWindow.document.close).toHaveBeenCalledOnce()
  })

  it('focuses and prints the already loaded print document', async () => {
    const mockWindow = createMockWindow()
    windowOpenSpy.mockReturnValue(mockWindow as any)

    await printEditorContent(createEditor('<p>content</p>'), 'My document')

    expect(mockWindow.focus).toHaveBeenCalledOnce()
    expect(mockWindow.print).toHaveBeenCalledOnce()
  })

  it('keeps the window open until printing finished', async () => {
    const mockWindow = createMockWindow()
    windowOpenSpy.mockReturnValue(mockWindow as any)

    await printEditorContent(createEditor('<p>content</p>'), 'My document')

    expect(mockWindow.close).not.toHaveBeenCalled()

    mockWindow.dispatch('afterprint')

    expect(mockWindow.close).toHaveBeenCalledOnce()
  })

  it('defers printing until the print document finished loading', async () => {
    const mockWindow = createMockWindow('loading')
    windowOpenSpy.mockReturnValue(mockWindow as any)

    await printEditorContent(createEditor('<p>content</p>'), 'My document')

    expect(mockWindow.print).not.toHaveBeenCalled()

    mockWindow.dispatch('load')

    expect(mockWindow.focus).toHaveBeenCalledOnce()
    expect(mockWindow.print).toHaveBeenCalledOnce()
    expect(mockWindow.close).not.toHaveBeenCalled()
  })

  it('prints mermaid code blocks as rendered diagrams', async () => {
    const mockWindow = createMockWindow()
    windowOpenSpy.mockReturnValue(mockWindow as any)
    renderMermaidMock.mockResolvedValue('<svg id="diagram"></svg>')

    await printEditorContent(
      createEditor(
        '<pre><code class="language-mermaid">pie\n"A" : 1</code></pre><pre><code class="language-js">x</code></pre>'
      ),
      'My document'
    )

    expect(renderMermaidMock).toHaveBeenCalledWith('pie\n"A" : 1')
    const { innerHTML } = mockWindow.document.body.append.mock.calls[0][0]
    expect(innerHTML).toContain('<div class="mermaid-diagram"><svg id="diagram"></svg></div>')
    expect(innerHTML).not.toContain('language-mermaid')
    expect(innerHTML).toContain('<code class="language-js">x</code>')
  })

  it('prints the code of mermaid diagrams that fail to render', async () => {
    const mockWindow = createMockWindow()
    windowOpenSpy.mockReturnValue(mockWindow as any)
    renderMermaidMock.mockRejectedValue(new Error('Parse error'))

    await printEditorContent(
      createEditor('<pre><code class="language-mermaid">invalid</code></pre>'),
      'My document'
    )

    const { innerHTML } = mockWindow.document.body.append.mock.calls[0][0]
    expect(innerHTML).toContain('<code class="language-mermaid">invalid</code>')
  })

  it('passes rendered diagrams on as nodes instead of parsing their html again', async () => {
    const mockWindow = createMockWindow()
    windowOpenSpy.mockReturnValue(mockWindow as any)
    renderMermaidMock.mockResolvedValue('<svg id="diagram"></svg>')
    const innerHTMLSetter = vi.spyOn(Element.prototype, 'innerHTML', 'set')

    await printEditorContent(
      createEditor('<p>text</p><pre><code class="language-mermaid">pie</code></pre>'),
      'My document'
    )

    // only the diagram itself gets parsed, once
    expect(innerHTMLSetter.mock.calls).toEqual([['<svg id="diagram"></svg>']])
    innerHTMLSetter.mockRestore()
  })

  it('returns early when window.open fails', async () => {
    windowOpenSpy.mockReturnValue(null)

    const editor = createEditor('<p>content</p>')
    await printEditorContent(editor, 'My document')

    expect(windowOpenSpy).toHaveBeenCalledWith('', '_blank')
  })
})
