import ePub, { Book } from 'epubjs'
import { restrictBlobUrls } from '../../../src/helpers/resourceUrls'

function u16(value: number) {
  return [value & 0xff, value >> 8]
}

function u32(value: number) {
  return [...u16(value & 0xffff), ...u16(value >>> 16)]
}

/** Builds an uncompressed zip. JSZip doesn't verify checksums by default, so they stay 0. */
function createZip(files: Record<string, string>) {
  const encoder = new TextEncoder()
  const entries: number[] = []
  const directory: number[] = []
  for (const [path, content] of Object.entries(files)) {
    const name = [...encoder.encode(path)]
    const data = [...encoder.encode(content)]
    // version, flags + method, time + date, checksum, sizes, name length, extra length
    const header = [
      ...u16(20),
      ...u32(0),
      ...u32(0),
      ...u32(0),
      ...u32(data.length),
      ...u32(data.length),
      ...u16(name.length),
      ...u16(0)
    ]
    // version made by, header, comment length, disk + attributes, offset of the entry
    directory.push(...u32(0x02014b50), ...u16(20), ...header, ...u16(0), ...u32(0), ...u32(0))
    directory.push(...u32(entries.length), ...name)
    entries.push(...u32(0x04034b50), ...header, ...name, ...data)
  }
  const count = Object.keys(files).length
  const end = [...u32(0x06054b50), ...u32(0), ...u16(count), ...u16(count)]
  end.push(...u32(directory.length), ...u32(entries.length), ...u16(0))
  return new Uint8Array([...entries, ...directory, ...end]).buffer
}

function createBook() {
  const createUrl = vi.fn(() => Promise.resolve('resource-url'))
  return { book: { archive: { createUrl } } as unknown as Book, createUrl }
}

describe('restrictBlobUrls', () => {
  it.each([
    '/OEBPS/image.svg',
    '/OEBPS/IMAGE.SVG',
    '/OEBPS/page.html',
    '/OEBPS/page.xhtml',
    '/OEBPS/data.xml',
    '/OEBPS/image.png.svg',
    '/OEBPS/file',
    '/OEBPS/font.woff',
    '/OEBPS/font.ttf',
    '/OEBPS/font.otf',
    '/OEBPS/audio.ogg',
    '/OEBPS/audio.oga',
    '/OEBPS/video.ogv',
    '/OEBPS/video.webm'
  ])('creates a data url for %s', async (url) => {
    const { book, createUrl } = createBook()
    restrictBlobUrls(book)

    await book.archive.createUrl(url, { base64: false })

    expect(createUrl).toHaveBeenCalledWith(url, { base64: true })
  })

  it.each([
    '/OEBPS/photo.png',
    '/OEBPS/PHOTO.JPG',
    '/OEBPS/style.css',
    '/OEBPS/font.woff2',
    '/OEBPS/audio.mp3',
    '/OEBPS/video.mp4'
  ])('keeps a blob url for %s', async (url) => {
    const { book, createUrl } = createBook()
    restrictBlobUrls(book)

    await book.archive.createUrl(url, { base64: false })

    expect(createUrl).toHaveBeenCalledWith(url, { base64: false })
  })

  describe('with a real book', () => {
    const createObjectURL = URL.createObjectURL

    beforeEach(() => {
      // jsdom doesn't implement blob urls
      URL.createObjectURL = vi.fn(() => 'blob:resource')
    })

    afterEach(() => {
      URL.createObjectURL = createObjectURL
    })

    it('replaces the resources of the book with data and blob urls', async () => {
      const content = createZip({
        mimetype: 'application/epub+zip',
        'META-INF/container.xml':
          '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
        'OEBPS/content.opf':
          '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata/><manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/><item id="svg" href="image.svg" media-type="image/svg+xml"/><item id="png" href="photo.png" media-type="image/png"/></manifest><spine><itemref idref="c1"/></spine></package>',
        'OEBPS/c1.xhtml': '<html xmlns="http://www.w3.org/1999/xhtml"><body/></html>',
        'OEBPS/image.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
        'OEBPS/photo.png': 'png'
      })

      const book = ePub(content)
      restrictBlobUrls(book)
      await book.opened

      expect(await book.resources.get('image.svg')).toMatch(/^data:image\/svg\+xml;base64,/)
      expect(await book.resources.get('photo.png')).toBe('blob:resource')
      book.destroy()
    })
  })
})
