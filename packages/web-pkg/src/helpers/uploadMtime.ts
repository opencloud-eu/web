/**
 * Returns the modification time in seconds of the data of an upload, or `undefined` if it has none.
 * Blobs and remote files have no `lastModified`, the server then uses the upload time.
 */
export function getUploadMtime(data: unknown): number | undefined {
  const lastModified = (data as File)?.lastModified
  if (!Number.isFinite(lastModified) || lastModified <= 0) {
    return undefined
  }
  return lastModified / 1000
}

/**
 * Returns the `x-oc-mtime` header for the data of an upload, or no header if it has no valid mtime.
 */
export function getUploadMtimeHeader(data: unknown): { 'x-oc-mtime'?: string } {
  const mtime = getUploadMtime(data)
  return mtime === undefined ? {} : { 'x-oc-mtime': mtime.toFixed(0) }
}
