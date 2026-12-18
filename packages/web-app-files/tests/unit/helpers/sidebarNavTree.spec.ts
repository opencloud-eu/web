import { getNavTreeAncestorPaths, getNavTreeNodeKey } from '../../../src/helpers/sidebarNavTree'

describe('sidebarNavTree helpers', () => {
  describe('getNavTreeNodeKey', () => {
    it('identifies a folder by space and normalized path', () => {
      expect(getNavTreeNodeKey('space-1', 'a/b/')).toBe(getNavTreeNodeKey('space-1', '/a/b'))
      expect(getNavTreeNodeKey('space-1', '/a')).not.toBe(getNavTreeNodeKey('space-2', '/a'))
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
})
