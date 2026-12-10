import { getTagColorIndex, getTagColorVars, tagColorCount } from './tagColors'

describe('getTagColorIndex', () => {
  it('returns the same index for the same tag', () => {
    expect(getTagColorIndex('invoice')).toBe(getTagColorIndex('invoice'))
  })

  it('returns an index within the number of colors', () => {
    const indices = ['a', 'invoice', 'project x', '🏷️', 'a very long tag name'].map((tag) =>
      getTagColorIndex(tag)
    )
    expect(indices.every((index) => index >= 0 && index < tagColorCount)).toBe(true)
  })
})

describe('getTagColorVars', () => {
  it('returns the css vars of the color', () => {
    expect(getTagColorVars(3)).toEqual({
      fill: 'var(--oc-tag-color-3)',
      text: 'var(--oc-tag-color-text)'
    })
  })

  it.each([-1, 1.5, tagColorCount])('returns null for index %s', (index) => {
    expect(getTagColorVars(index)).toBeNull()
  })
})
