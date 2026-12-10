import { Resource } from '@opencloud-eu/web-client'
import {
  getNavTreeAncestorPaths,
  getNavTreeNodeKey,
  isNavTreeKeyAtOrBelow,
  sortNavTreeResources
} from '../../../src/helpers/sidebarNavTree'

describe('sidebarNavTree helpers', () => {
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
})
