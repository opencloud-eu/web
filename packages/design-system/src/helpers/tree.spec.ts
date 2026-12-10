import { getTreeIndent, getTreeIndentPx } from './tree'

describe('tree indent', () => {
  describe('getTreeIndentPx', () => {
    it('indents 20px per level up to level 4, then 8px per level, always deeper', () => {
      const indents = Array.from({ length: 13 }, (_, level) => getTreeIndentPx(level))
      expect(indents).toEqual([0, 20, 40, 60, 80, 88, 96, 104, 112, 120, 128, 136, 144])
      indents.slice(1).forEach((indent, index) => expect(indent).toBeGreaterThan(indents[index]))
    })
  })

  describe('getTreeIndent', () => {
    // a narrow tree, e.g. the 230px sidebar without its paddings
    const rowWidthPx = 206
    // chevron 24px, gap 2px, icon 20px, end padding 8px
    const rowContentPx = 54

    function isClamped(level: number) {
      return 8 + getTreeIndentPx(level) > rowWidthPx - rowContentPx
    }

    it('keeps the chevron and the icon of a row within it', () => {
      expect(getTreeIndent(5)).toBe('min(96px, calc(100% - 54px))')
    })
    it('only stops indenting at extreme depth', () => {
      expect(isClamped(12)).toBe(false)
      expect(isClamped(13)).toBe(true)
    })
  })
})
