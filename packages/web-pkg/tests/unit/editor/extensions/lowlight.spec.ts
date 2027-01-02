import { describe, expect, it } from 'vitest'
import { lowlight } from '../../../../src/editor/extensions/lowlight'

describe('lowlight', () => {
  it('knows mermaid, so it is offered as code block language', () => {
    expect(lowlight.listLanguages()).toContain('mermaid')
  })

  it('highlights mermaid comments and keywords', () => {
    const tree = lowlight.highlight('mermaid', '%% note\nflowchart TD')
    const classes = JSON.stringify(tree)

    expect(classes).toContain('hljs-comment')
    expect(classes).toContain('hljs-keyword')
  })

  it('highlights hyphenated keywords as a whole', () => {
    const tree = lowlight.highlight('mermaid', 'stateDiagram-v2')

    expect(JSON.stringify(tree)).toContain('"value":"stateDiagram-v2"')
  })

  it('highlights a keyword directly followed by an arrow', () => {
    const tree = lowlight.highlight('mermaid', 'end-->B')

    expect(JSON.stringify(tree)).toContain('"value":"end"')
  })
})

describe('lowlight auto detection', () => {
  it('never guesses mermaid for code without a language', () => {
    const tree = lowlight.highlightAuto(
      'Note: the state of the class title section ends here.\nend'
    )

    expect(tree.data?.language).not.toBe('mermaid')
  })
})
