import type { Editor } from '@tiptap/core'
import printEditorCss from '../styles/print-editor.css?raw'
import { mermaidLanguage, renderMermaid } from './mermaid'

/**
 * Parses the editor html and replaces mermaid code blocks with their diagrams.
 */
async function buildPrintContent(html: string): Promise<HTMLElement> {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const blocks = doc.querySelectorAll(`pre > code.language-${mermaidLanguage}`)

  for (const code of blocks) {
    try {
      const diagram = doc.createElement('div')
      diagram.className = 'mermaid-diagram'
      diagram.innerHTML = await renderMermaid(code.textContent ?? '')
      code.parentElement!.replaceWith(diagram)
    } catch {
      // print the code of diagrams that fail to render
    }
  }

  return doc.body
}

export async function printEditorContent(editor: Editor, title: string): Promise<void> {
  // opened before anything is awaited, popup blockers only allow it during the click
  const printWindow = window.open('', '_blank')

  if (!printWindow) {
    return
  }

  const printContent = await buildPrintContent(editor.getHTML())

  const { document } = printWindow

  document.title = title

  const style = document.createElement('style')
  style.textContent = `
    ${printEditorCss}
    body { padding: 20mm; }
    @media print { body { padding: 0; } }
  `

  const content = document.createElement('div')
  // nodes instead of an html string, sanitized diagrams must not be parsed a second time
  for (const node of printContent.childNodes) {
    content.append(document.importNode(node, true))
  }

  document.head.append(style)
  document.body.append(content)
  document.close()

  function startPrint() {
    printWindow.focus()
    printWindow.print()
  }

  printWindow.addEventListener('afterprint', () => printWindow.close(), { once: true })

  if (document.readyState === 'complete') {
    startPrint()
    return
  }

  printWindow.addEventListener('load', startPrint, { once: true })
}
