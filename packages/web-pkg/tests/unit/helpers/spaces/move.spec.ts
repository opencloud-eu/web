import { canMoveBetweenSpaces } from '../../../../src/helpers/spaces'

describe('canMoveBetweenSpaces', () => {
  it.each([
    { source: 'storage$personal', target: 'storage$personal', expected: true },
    { source: 'storage$personal', target: 'storage$project', expected: true },
    { source: 'storage$project', target: 'storage$personal!share-root', expected: true },
    { source: 'storage$personal', target: 'other-storage$project', expected: false },
    { source: 'public-link-token', target: 'storage$personal', expected: false },
    { source: 'storage$personal', target: 'public-link-token', expected: false },
    { source: 'public-link-token', target: 'public-link-token', expected: true },
    { source: 'token-a', target: 'token-b', expected: false },
    { source: undefined, target: 'storage$personal', expected: false }
  ])('is $expected from $source into $target', ({ source, target, expected }) => {
    expect(canMoveBetweenSpaces(source, target)).toBe(expected)
  })
})
