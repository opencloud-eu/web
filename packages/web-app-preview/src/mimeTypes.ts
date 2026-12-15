/**
 * Camera raws as reva types them (by file extension). The browser can't decode them, they are
 * only ever shown as the preview the server renders (generator with libraw, or Tika extracting
 * the embedded jpeg), and only when the server announces one via `oc:has-preview`.
 */
export const rawMimeTypes = [
  'image/x-adobe-dng',
  'image/x-canon-cr2',
  'image/x-canon-cr3',
  'image/x-canon-crw',
  'image/x-epson-erf',
  'image/x-fuji-raf',
  'image/x-kodak-k25',
  'image/x-kodak-kdc',
  'image/x-minolta-mrw',
  'image/x-nikon-nef',
  'image/x-nikon-nrw',
  'image/x-olympus-orf',
  'image/x-panasonic-raw',
  'image/x-panasonic-rw2',
  'image/x-pentax-pef',
  'image/x-sigma-x3f',
  'image/x-sony-arw',
  'image/x-sony-sr2',
  'image/x-sony-srf'
]

export const mimeTypes = [
  'audio/flac',
  'audio/mpeg',
  'audio/ogg',
  'audio/wav',
  'audio/x-flac',
  'audio/x-wav',
  'image/avif',
  'image/gif',
  'image/heic',
  'image/heic-sequence',
  'image/heif',
  'image/heif-sequence',
  'image/jpeg',
  'image/png',
  'image/svg+xml',
  'image/tiff',
  'image/bmp',
  'image/webp',
  'image/x-ms-bmp',
  'video/matroska',
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-matroska',
  ...rawMimeTypes
]
