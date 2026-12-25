import type { Editor } from '@tiptap/core'
import printEditorCss from '../styles/print-editor.css?raw'
import { mermaidLanguage, renderMermaid, retainMermaidSandbox } from './mermaid'

/**
 * Parses the editor html and replaces mermaid code blocks with their diagrams.
 */
async function buildPrintContent(html: string): Promise<HTMLElement> {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const blocks = doc.querySelectorAll(`pre > code.language-${mermaidLanguage}`)

  for (const code of blocks) {
    try {
      const { src, style } = await renderMermaid(code.textContent ?? '')
      // an image, the diagram is untrusted and must not become part of the document
      const image = doc.createElement('img')
      image.src = src
      image.alt = ''
      Object.assign(image.style, style)
      const diagram = doc.createElement('div')
      diagram.className = 'mermaid-diagram'
      diagram.append(image)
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

  const releaseSandbox = retainMermaidSandbox()
  let printContent: HTMLElement
  try {
    printContent = await buildPrintContent(editor.getHTML())
  } finally {
    releaseSandbox()
  }

  const { document } = printWindow

  document.title = title

  const style = document.createElement('style')
  style.textContent = `
    ${printEditorCss}
    body { padding: 20mm; }
    @media print { body { padding: 0; } }
  `

  const content = document.createElement('div')
  for (const node of printContent.childNodes) {
    content.append(document.importNode(node, true))
  }

  const diagramsLoaded = [
    ...content.querySelectorAll<HTMLImageElement>('.mermaid-diagram > img')
  ].map((image) => {
    if (image.complete) {
      return Promise.resolve()
    }
    return new Promise((resolve) => {
      image.addEventListener('load', resolve, { once: true })
      image.addEventListener('error', resolve, { once: true })
    })
  })

  document.head.append(style)
  document.body.append(content)
  document.close()

  // diagrams that are still being decoded would be missing in the print
  await Promise.all(diagramsLoaded)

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
