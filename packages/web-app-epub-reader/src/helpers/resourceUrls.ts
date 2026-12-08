import type { Book } from 'epubjs'

/** Browsers show these types only as image, text or media, never as a page that runs scripts. */
const BLOB_URL_EXTENSIONS = [
  ...['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'],
  ...['css', 'woff2'],
  ...['mp3', 'm4a', 'aac', 'wav', 'opus', 'mp4', 'mov']
]

/**
 * Keeps blob URLs (which share the app's origin) only for the types above. Everything else
 * becomes a data URL, which gets an opaque origin when opened on its own.
 * Call it right after `ePub()`, before epub.js creates the first URL.
 */
export function restrictBlobUrls(book: Book) {
  const archive = book.archive
  const createUrl = archive.createUrl.bind(archive)
  archive.createUrl = function (url: string) {
    return createUrl(url, { base64: !isBlobUrlSafe(url) })
  }
}

/** epub.js derives the type of a resource from its extension, so we check the same. */
function isBlobUrlSafe(url: string) {
  const extension = (url.split('.').pop() || '').toLowerCase()
  return BLOB_URL_EXTENSIONS.includes(extension)
}
