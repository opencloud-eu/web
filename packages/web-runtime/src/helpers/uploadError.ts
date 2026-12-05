import { DavHttpError, HttpError } from '@opencloud-eu/web-client'

// @uppy/xhr-upload attaches the failed XMLHttpRequest to its errors
export type UploadError = HttpError & { request?: XMLHttpRequest }

// TODO: Remove extraction code as soon as https://github.com/tus/tus-js-client/issues/448 is solved
export function getUploadErrorDetails(error: UploadError): {
  responseCode: number | null
  errorMessage?: string
} {
  // folders are created via webdav, its errors carry the status and the server message directly
  if (error instanceof DavHttpError) {
    // the webdav error parser falls back to "Unknown error" for bodies without a server message
    const errorMessage = error.message === 'Unknown error' ? undefined : error.message
    return { responseCode: error.statusCode, errorMessage }
  }

  // tus-js-client puts the response into the message, @uppy/xhr-upload into the request
  const { message, request } = error
  const tusResponseCode = message?.match(/response code: (\d+)/)?.[1]
  const responseCode = tusResponseCode ? parseInt(tusResponseCode, 10) : request?.status
  const responseText = tusResponseCode
    ? message.match(/response text: ([\s\S]+?), request id/)?.[1] || '{}'
    : request?.responseText || '{}'
  let errorBody: { error?: { message?: string } }
  try {
    errorBody = JSON.parse(responseText)
  } catch {
    errorBody = {
      error: { message: responseText.match(/<s:message>([\s\S]*?)<\/s:message>/)?.[1] }
    }
  }

  return { responseCode: responseCode || null, errorMessage: errorBody?.error?.message }
}
