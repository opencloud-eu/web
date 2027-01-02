import { common, createLowlight } from 'lowlight'
import type { LanguageFn } from 'highlight.js'
import { mermaidLanguage } from '../helpers/mermaid'

// Minimal grammar, mainly so that mermaid code isn't auto-detected as another language.
const mermaid: LanguageFn = (hljs) => ({
  name: 'Mermaid',
  keywords: {
    // match e.g. "stateDiagram-v2" as a whole, but not arrows like "end-->"
    $pattern: /[A-Za-z]\w*(?:-\w+)*/,
    keyword: [
      'graph',
      'flowchart',
      'sequenceDiagram',
      'classDiagram',
      'classDiagram-v2',
      'stateDiagram',
      'stateDiagram-v2',
      'erDiagram',
      'gantt',
      'pie',
      'journey',
      'mindmap',
      'timeline',
      'gitGraph',
      'subgraph',
      'end',
      'participant',
      'actor',
      'section',
      'title',
      'class',
      'state',
      'note'
    ]
  },
  contains: [hljs.COMMENT('%%', '$'), hljs.QUOTE_STRING_MODE]
})

/**
 * One registry for the whole editor. Registering the common grammars is not
 * free, and both the code block and the frontmatter block highlight against it.
 */
export const lowlight = createLowlight(common)

// lowlight ignores `disableAutodetect`. Mermaid's common keywords like "end" or
// "class" would claim unrelated snippets, so only detect the common grammars.
const autoDetectLanguages = lowlight.listLanguages()
const highlightAuto = lowlight.highlightAuto
lowlight.highlightAuto = (value, options) =>
  highlightAuto(value, { subset: autoDetectLanguages, ...options })

lowlight.register(mermaidLanguage, mermaid)
