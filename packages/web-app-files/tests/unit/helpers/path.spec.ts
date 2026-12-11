import { Resource } from '@opencloud-eu/web-client'
import {
  isFolderAbove,
  isPathAtOrBelow,
  isPathBelow,
  normalizePath,
  rebasePath
} from '../../../src/helpers/path'

describe('path helpers', () => {
  it.each([
    { path: '', expected: '/' },
    { path: '/', expected: '/' },
    { path: 'a/b', expected: '/a/b' },
    { path: '/a/b/', expected: '/a/b' }
  ])('normalizes "$path" to "$expected"', ({ path, expected }) => {
    expect(normalizePath(path)).toBe(expected)
  })
  it.each([
    { path: '/a/b', base: '/a', below: true, atOrBelow: true },
    { path: '/a/b/c', base: '/a', below: true, atOrBelow: true },
    { path: '/a', base: '/', below: true, atOrBelow: true },
    { path: '/a', base: '/a/', below: false, atOrBelow: true },
    { path: '/', base: '/', below: false, atOrBelow: true },
    { path: '/ab', base: '/a', below: false, atOrBelow: false },
    { path: '/a', base: '/a/b', below: false, atOrBelow: false }
  ])('tells whether "$path" is below "$base": $below, at or below: $atOrBelow', (data) => {
    expect(isPathBelow(data.path, data.base)).toBe(data.below)
    expect(isPathAtOrBelow(data.path, data.base)).toBe(data.atOrBelow)
  })
  it.each([
    { path: '/a/b/c', expected: '/x/y/b/c' },
    { path: '/a', expected: '/x/y' }
  ])('moves "$path" along with "/a" to "/x/y": "$expected"', ({ path, expected }) => {
    expect(rebasePath(path, '/a', '/x/y')).toBe(expected)
  })
  describe('isFolderAbove', () => {
    const folder = { storageId: 'space-1', path: '/a', isFolder: true } as Resource

    it.each([
      {
        name: 'a resource below it',
        resource: { storageId: 'space-1', path: '/a/b/c' },
        above: true
      },
      { name: 'the folder itself', resource: { storageId: 'space-1', path: '/a' }, above: false },
      {
        name: 'a resource next to it',
        resource: { storageId: 'space-1', path: '/ab' },
        above: false
      },
      {
        name: 'the same path in another space',
        resource: { storageId: 'space-2', path: '/a/b' },
        above: false
      },
      { name: 'no resource', resource: undefined, above: false }
    ])('is above $name: $above', ({ resource, above }) => {
      expect(isFolderAbove(folder, resource as Resource)).toBe(above)
    })
    it('is not above anything as a file', () => {
      const file = { ...folder, isFolder: false } as Resource
      expect(isFolderAbove(file, { storageId: 'space-1', path: '/a/b' } as Resource)).toBe(false)
    })
  })
})
