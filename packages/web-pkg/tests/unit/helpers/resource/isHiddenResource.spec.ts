import { isHiddenResource } from '../../../../src'

describe('isHiddenResource', () => {
  it.each(['.hidden', '.hidden.txt', '.'])('is true for "%s"', (name) => {
    expect(isHiddenResource({ name })).toBe(true)
  })

  it.each(['visible', 'file.txt', 'folder.', ' .leading-space'])('is false for "%s"', (name) => {
    expect(isHiddenResource({ name })).toBe(false)
  })
})
