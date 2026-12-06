import { getUploadMtime, getUploadMtimeHeader } from '../../../src/helpers/uploadMtime'

describe('getUploadMtime', () => {
  it('returns the modification time in seconds', () => {
    expect(getUploadMtime({ lastModified: 1_700_000_000_500 } as File)).toBe(1_700_000_000.5)
  })

  it.each([
    ['no data', undefined],
    ['a blob', new Blob()],
    ['a remote file', { size: 10 }],
    ['zero', { lastModified: 0 } as File],
    ['a negative value', { lastModified: -1000 } as File],
    ['NaN', { lastModified: NaN } as File],
    ['Infinity', { lastModified: Infinity } as File]
  ])('returns undefined for %s', (_, data) => {
    expect(getUploadMtime(data)).toBeUndefined()
  })
})

describe('getUploadMtimeHeader', () => {
  it('returns the header with the rounded modification time in seconds', () => {
    expect(getUploadMtimeHeader({ lastModified: 1_700_000_000_500 } as File)).toEqual({
      'x-oc-mtime': '1700000001'
    })
  })

  it('returns no header without a valid modification time', () => {
    expect(getUploadMtimeHeader(new Blob())).toEqual({})
  })
})
