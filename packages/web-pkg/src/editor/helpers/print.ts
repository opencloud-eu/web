import type { Editor } from '@tiptap/core'
import printEditorCss from '../styles/print-editor.css?raw'
import { mermaidLanguage, renderMermaid } from './mermaid'

async function renderDiagrams(html: string): Promise<string> {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const blocks = doc.querySelectorAll(`pre > code.language-${mermaidLanguage}`)

  if (!blocks.length) {
    return html
  }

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

  return doc.body.innerHTML
}

export async function printEditorContent(editor: Editor, title: string): Promise<void> {
  // opened before anything is awaited, popup blockers only allow it during the click
  const printWindow = window.open('', '_blank')

  if (!printWindow) {
    return
  }

  const html = await renderDiagrams(editor.getHTML())

  const { document } = printWindow

  document.title = title

  const style = document.createElement('style')
  style.textContent = `
    ${printEditorCss}
    body { padding: 20mm; }
    @media print { body { padding: 0; } }
  `

  const content = document.createElement('div')
  content.innerHTML = html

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
