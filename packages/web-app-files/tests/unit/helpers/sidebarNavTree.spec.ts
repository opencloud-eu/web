import { Resource } from '@opencloud-eu/web-client'
import {
  getNavTreeAncestorPaths,
  getNavTreeIndent,
  getNavTreeIndentPx,
  getNavTreeNodeKey,
  isNavTreeKeyAtOrBelow,
  normalizeNavTreePath,
  sortNavTreeResources
} from '../../../src/helpers/sidebarNavTree'

describe('sidebarNavTree helpers', () => {
  describe('normalizeNavTreePath', () => {
    it.each([
      { path: '', expected: '/' },
      { path: '/', expected: '/' },
      { path: 'a/b', expected: '/a/b' },
      { path: '/a/b/', expected: '/a/b' }
    ])('normalizes "$path" to "$expected"', ({ path, expected }) => {
      expect(normalizeNavTreePath(path)).toBe(expected)
    })
  })

  describe('getNavTreeNodeKey', () => {
    it('identifies a folder by space and normalized path', () => {
      expect(getNavTreeNodeKey('space-1', 'a/b/')).toBe(getNavTreeNodeKey('space-1', '/a/b'))
      expect(getNavTreeNodeKey('space-1', '/a')).not.toBe(getNavTreeNodeKey('space-2', '/a'))
    })
  })

  describe('isNavTreeKeyAtOrBelow', () => {
    it.each([
      { key: 's:/a', folderKey: 's:/a', expected: true },
      { key: 's:/a/b', folderKey: 's:/a', expected: true },
      { key: 's:/ab', folderKey: 's:/a', expected: false },
      { key: 's:/a', folderKey: 's:/', expected: true },
      { key: 's:/', folderKey: 's:/a', expected: false },
      { key: 'other:/a', folderKey: 's:/', expected: false }
    ])('$key at or below $folderKey: $expected', ({ key, folderKey, expected }) => {
      expect(isNavTreeKeyAtOrBelow(key, folderKey)).toBe(expected)
    })
  })
  describe('getNavTreeAncestorPaths', () => {
    it('returns all folders above the given one, starting at the space root', () => {
      expect(getNavTreeAncestorPaths('/a/b/c')).toEqual(['/', '/a', '/a/b'])
    })
    it('returns nothing for the space root', () => {
      expect(getNavTreeAncestorPaths('/')).toEqual([])
    })
  })

  describe('sortNavTreeResources', () => {
    it('sorts by name with numbers in natural order, ignoring case', () => {
      const resources = ['Folder 10', 'b', 'Folder 2', 'A'].map((name) => ({ name }) as Resource)
      expect(sortNavTreeResources(resources).map(({ name }) => name)).toEqual([
        'A',
        'b',
        'Folder 2',
        'Folder 10'
      ])
    })
  })

  describe('getNavTreeIndentPx', () => {
    it('indents 20px per level up to level 4, then 8px per level, always deeper', () => {
      const indents = Array.from({ length: 13 }, (_, level) => getNavTreeIndentPx(level))
      expect(indents).toEqual([0, 20, 40, 60, 80, 88, 96, 104, 112, 120, 128, 136, 144])
      indents.slice(1).forEach((indent, index) => expect(indent).toBeGreaterThan(indents[index]))
    })
  })

  describe('getNavTreeIndent', () => {
    // the 230px sidebar without its paddings
    const rowWidthPx = 206
    // chevron 24px, gap 2px, icon 20px, end padding 8px
    const rowContentPx = 54

    function isClamped(level: number) {
      return 8 + getNavTreeIndentPx(level) > rowWidthPx - rowContentPx
    }

    it('keeps the chevron and the icon of a row within it', () => {
      expect(getNavTreeIndent(5)).toBe('min(96px, calc(100% - 54px))')
    })
    it('only stops indenting at extreme depth', () => {
      expect(isClamped(12)).toBe(false)
      expect(isClamped(13)).toBe(true)
    })
  })
})
