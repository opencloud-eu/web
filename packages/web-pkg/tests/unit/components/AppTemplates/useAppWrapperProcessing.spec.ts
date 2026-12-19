import { mock } from 'vitest-mock-extended'
import { flushPromises } from '@vue/test-utils'
import { ref, unref } from 'vue'
import { HttpError, type Resource, type SpaceResource } from '@opencloud-eu/web-client'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { useAppWrapperProcessing } from '../../../../src/components/AppTemplates/useAppWrapperProcessing'
import type { FileContentOptions } from '../../../../src/composables/appDefaults'
import { useResourcesStore } from '../../../../src/composables/piniaStores'
import type { AuthServiceInterface } from '../../../../src/composables/authContext'

const fileFields = {
  id: 'storage$space!file-a',
  fileId: 'storage$space!file-a',
  path: '/a.md',
  etag: 'etag-a',
  size: 10,
  mdate: 'Mon, 14 Dec 2026 09:00:00 GMT',
  permissions: 'RDNVW'
}
const PROCESSING_FILE = { ...fileFields, processing: true } as Resource
const PROCESSED_FILE = {
  ...fileFields,
  etag: 'etag-processed',
  size: 20,
  mdate: 'Tue, 15 Dec 2026 11:00:00 GMT',
  processing: false
} as Resource

function version(name: string, day: number) {
  return { name, mdate: `${day} Dec 2026 10:00:00 GMT` } as Resource
}

function tooEarly() {
  return Object.assign(new Error('Too early'), { response: { status: 425 } })
}

function setup({
  resource = PROCESSING_FILE,
  storedResource = undefined as Resource | undefined,
  isLoading = false,
  isEnabled = true,
  hasContent = true,
  fileContentOptions = null as FileContentOptions | null,
  versions = [version('v1', 14)] as Resource[],
  getVersion = vi.fn().mockResolvedValue({ data: new TextEncoder().encode('earlier').buffer }),
  checkedResource = new Promise<Resource>(() => undefined)
} = {}) {
  const mocks = { ...defaultComponentMocks(), $authService: mock<AuthServiceInterface>() }
  vi.mocked(mocks.$clientService.webdav.listFileVersions).mockResolvedValue(versions)
  vi.mocked(mocks.$clientService.httpAuthenticated.get).mockImplementation(getVersion)
  vi.mocked(mocks.$clientService.webdav.getFileInfo).mockReturnValue(checkedResource)
  const getUrlForResource = vi.fn(
    (_space: SpaceResource, _resource: Resource, { version }: { version: string }) =>
      Promise.resolve(`url-${version}`)
  )
  const revokeUrl = vi.fn()
  const resourceRef = ref(resource)
  const isLoadingRef = ref(isLoading)
  const onFinished = vi.fn()
  const onFailed = vi.fn()
  let instance: ReturnType<typeof useAppWrapperProcessing>
  getComposableWrapper(
    () => {
      instance = useAppWrapperProcessing({
        resource: resourceRef,
        space: ref(mock<SpaceResource>()),
        storedResource: ref(storedResource),
        isLoading: isLoadingRef,
        isEnabled,
        hasContent,
        fileContentOptions,
        getUrlForResource,
        revokeUrl,
        onFinished,
        onFailed
      })
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: {
        piniaOptions: {
          authState: { accessToken: 'token' },
          capabilityState: { capabilities: { core: { 'support-sse': true } as any } }
        }
      }
    }
  )
  return {
    ...instance,
    resourceRef,
    isLoadingRef,
    onFinished,
    onFailed,
    getUrlForResource,
    revokeUrl,
    getVersion,
    clientService: mocks.$clientService
  }
}

describe('useAppWrapperProcessing', () => {
  describe('isProcessing', () => {
    it.each([
      {
        name: 'a file being processed',
        resource: PROCESSING_FILE,
        isEnabled: true,
        expected: true
      },
      { name: 'a processed file', resource: PROCESSED_FILE, isEnabled: true, expected: false },
      {
        name: 'an app that loads its files itself',
        resource: PROCESSING_FILE,
        isEnabled: false,
        expected: false
      }
    ])('is $expected for $name', ({ resource, isEnabled, expected }) => {
      const { isProcessing } = setup({ resource, isEnabled })

      expect(unref(isProcessing)).toBe(expected)
    })
  })

  describe('getEarlierVersionContents', () => {
    const signal = new AbortController().signal

    it('loads the newest earlier version', async () => {
      const s = setup({ versions: [version('v1', 13), version('v3', 15), version('v2', 14)] })

      const { body, isLossless } = await s.getEarlierVersionContents(signal)

      expect(s.getUrlForResource).toHaveBeenCalledExactlyOnceWith(
        expect.anything(),
        PROCESSING_FILE,
        expect.objectContaining({ version: 'v3' })
      )
      expect(s.getVersion).toHaveBeenCalledWith(
        'url-v3',
        expect.objectContaining({ responseType: 'arraybuffer' })
      )
      expect(body).toBe('earlier')
      expect(isLossless).toBe(true)
    })

    it('falls back to older versions that are not being processed themselves', async () => {
      const getVersion = vi
        .fn()
        .mockRejectedValueOnce(tooEarly())
        .mockRejectedValueOnce(tooEarly())
        .mockResolvedValue({ data: new TextEncoder().encode('older').buffer })
      const s = setup({
        versions: [version('v1', 12), version('v2', 13), version('v3', 14), version('v4', 15)],
        getVersion
      })

      const { body } = await s.getEarlierVersionContents(signal)

      expect(getVersion.mock.calls.map(([url]) => url)).toEqual(['url-v4', 'url-v3', 'url-v2'])
      expect(body).toBe('older')
    })

    it('also falls back when the URL of the newest version answers with 425', async () => {
      const s = setup({ versions: [version('v1', 13), version('v2', 14)] })
      s.getUrlForResource.mockRejectedValueOnce(new HttpError('Too early', undefined, 425))

      const { body } = await s.getEarlierVersionContents(signal)

      expect(s.getUrlForResource.mock.calls.map(([, , { version }]) => version)).toEqual([
        'v2',
        'v1'
      ])
      expect(s.getVersion).toHaveBeenCalledExactlyOnceWith('url-v1', expect.anything())
      expect(body).toBe('earlier')
    })

    it('gives up after three versions being processed', async () => {
      const s = setup({
        versions: [version('v1', 12), version('v2', 13), version('v3', 14), version('v4', 15)],
        getVersion: vi.fn().mockRejectedValue(tooEarly())
      })

      const { body } = await s.getEarlierVersionContents(signal)

      expect(s.getVersion).toHaveBeenCalledTimes(3)
      expect(body).toBeUndefined()
    })

    it('stays empty on other errors without trying older versions', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const s = setup({
        versions: [version('v1', 13), version('v2', 14)],
        getVersion: vi.fn().mockRejectedValue(new HttpError('Forbidden', undefined, 403))
      })

      const { body } = await s.getEarlierVersionContents(signal)

      expect(s.getVersion).toHaveBeenCalledTimes(1)
      expect(body).toBeUndefined()
    })

    it('revokes the URL of every version it read, also of failed ones', async () => {
      const getVersion = vi
        .fn()
        .mockRejectedValueOnce(tooEarly())
        .mockResolvedValue({ data: new TextEncoder().encode('older').buffer })
      const s = setup({ versions: [version('v1', 13), version('v2', 14)], getVersion })

      await s.getEarlierVersionContents(signal)

      expect(s.revokeUrl.mock.calls).toEqual([['url-v2'], ['url-v1']])
    })

    it('revokes the URL when reading the version fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const s = setup({
        getVersion: vi.fn().mockRejectedValue(new HttpError('Forbidden', undefined, 403))
      })

      await s.getEarlierVersionContents(signal)

      expect(s.revokeUrl).toHaveBeenCalledExactlyOnceWith('url-v1')
    })

    it('passes other response types through', async () => {
      const blob = new Blob(['earlier'])
      const s = setup({
        fileContentOptions: { responseType: 'blob' },
        getVersion: vi.fn().mockResolvedValue({ data: blob })
      })

      const { body } = await s.getEarlierVersionContents(signal)

      expect(s.getVersion).toHaveBeenCalledWith(
        'url-v1',
        expect.objectContaining({ responseType: 'blob' })
      )
      expect(body).toBe(blob)
    })

    it('rethrows when aborted', async () => {
      const abortController = new AbortController()
      abortController.abort()
      const error = new Error('aborted')
      const s = setup({ getVersion: vi.fn().mockRejectedValue(error) })

      await expect(s.getEarlierVersionContents(abortController.signal)).rejects.toBe(error)
    })
  })

  describe('getContents', () => {
    const signal = new AbortController().signal

    it('loads the current content of a file that is not being processed', async () => {
      const s = setup({ resource: PROCESSED_FILE })
      const getCurrentContents = vi.fn().mockResolvedValue({ body: 'current' })

      expect(await s.getContents(getCurrentContents, signal)).toEqual({ body: 'current' })
      expect(s.clientService.webdav.listFileVersions).not.toHaveBeenCalled()
    })

    it('loads an earlier version of a file being processed', async () => {
      const s = setup()
      const getCurrentContents = vi.fn()

      expect(await s.getContents(getCurrentContents, signal)).toMatchObject({ body: 'earlier' })
      expect(getCurrentContents).not.toHaveBeenCalled()
    })

    it('marks the file as processed again when the server answers with 425', async () => {
      const s = setup({ resource: PROCESSED_FILE })
      const getCurrentContents = vi
        .fn()
        .mockRejectedValue(new HttpError('Too early', undefined, 425))

      expect(await s.getContents(getCurrentContents, signal)).toMatchObject({ body: 'earlier' })
      expect(unref(s.isProcessing)).toBe(true)
      expect(useResourcesStore().updateResourceField).toHaveBeenCalledWith({
        id: fileFields.id,
        field: 'processing',
        value: true
      })
    })

    it('rethrows other errors', async () => {
      const s = setup({ resource: PROCESSED_FILE })
      const error = new HttpError('Forbidden', undefined, 403)

      await expect(s.getContents(vi.fn().mockRejectedValue(error), signal)).rejects.toBe(error)
      expect(unref(s.isProcessing)).toBe(false)
    })
  })

  describe('processingNotice', () => {
    it.each([
      {
        case: 'writers with an earlier version',
        hasContent: true,
        versions: [version('v1', 14)],
        permissions: 'RDNVW',
        expected:
          'This file is being processed, an earlier version is shown until then. You can edit it once that is finished.'
      },
      {
        case: 'writers without an earlier version',
        hasContent: true,
        versions: [],
        permissions: 'RDNVW',
        expected:
          'This file is being processed, its content is shown once that is finished. You can edit it then.'
      },
      {
        case: 'writers in apps without the content',
        hasContent: false,
        versions: [],
        permissions: 'RDNVW',
        expected: 'This file is being processed. You can edit it once that is finished.'
      },
      {
        case: 'readers with an earlier version',
        hasContent: true,
        versions: [version('v1', 14)],
        permissions: 'R',
        expected: 'This file is being processed, an earlier version is shown until then.'
      },
      {
        case: 'readers without an earlier version',
        hasContent: true,
        versions: [],
        permissions: 'R',
        expected: 'This file is being processed, its content is shown once that is finished.'
      },
      {
        case: 'readers in apps without the content',
        hasContent: false,
        versions: [],
        permissions: 'R',
        expected: 'This file is being processed.'
      }
    ])('tells $case', async ({ hasContent, versions, permissions, expected }) => {
      const s = setup({ resource: { ...PROCESSING_FILE, permissions }, hasContent, versions })
      if (hasContent) {
        await s.getEarlierVersionContents(new AbortController().signal)
      }

      expect(unref(s.processingNotice)).toBe(expected)
    })
  })

  describe('once the processing finished', () => {
    it('takes the loaded file info and clears the processing in the store', async () => {
      const s = setup({ checkedResource: Promise.resolve(PROCESSED_FILE) })
      await flushPromises()

      expect(s.clientService.webdav.getFileInfo).toHaveBeenCalledWith(
        expect.anything(),
        { path: '/a.md', fileId: fileFields.fileId },
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      )
      expect(unref(s.resourceRef)).toMatchObject({
        etag: 'etag-processed',
        size: 20,
        mdate: 'Tue, 15 Dec 2026 11:00:00 GMT',
        permissions: 'RDNVW',
        processing: false
      })
      expect(useResourcesStore().updateResourceField).toHaveBeenCalledWith({
        id: fileFields.id,
        field: 'processing',
        value: false
      })
      expect(s.onFinished).toHaveBeenCalledTimes(1)
    })

    it('only clears the processing in the store when just the store entry was processed', async () => {
      const s = setup({
        resource: PROCESSED_FILE,
        storedResource: { ...PROCESSED_FILE, etag: 'etag-saved', processing: true },
        checkedResource: Promise.resolve({ ...PROCESSED_FILE, etag: 'etag-saved' })
      })
      await flushPromises()

      expect(useResourcesStore().updateResourceField).toHaveBeenCalledWith({
        id: fileFields.id,
        field: 'processing',
        value: false
      })
      expect(unref(s.resourceRef)).toEqual(PROCESSED_FILE)
      expect(s.onFinished).not.toHaveBeenCalled()
    })

    it('does not report a failed check of a store entry that alone is processed', async () => {
      const s = setup({
        resource: PROCESSED_FILE,
        storedResource: { ...PROCESSED_FILE, processing: true },
        checkedResource: Promise.reject(new HttpError('Not found', undefined, 404))
      })
      await flushPromises()

      expect(s.clientService.webdav.getFileInfo).toHaveBeenCalledTimes(1)
      expect(s.onFailed).not.toHaveBeenCalled()
    })

    it('does not check while the wrapper loads a file, which may replace this one', async () => {
      const s = setup({ isLoading: true, checkedResource: Promise.resolve(PROCESSED_FILE) })
      await flushPromises()
      expect(s.clientService.webdav.getFileInfo).not.toHaveBeenCalled()

      s.isLoadingRef.value = false
      await flushPromises()

      expect(s.clientService.webdav.getFileInfo).toHaveBeenCalledTimes(1)
      expect(s.onFinished).toHaveBeenCalledTimes(1)
    })

    it('reports a file that is gone', async () => {
      const error = new HttpError('Not found', undefined, 404)
      const s = setup({ checkedResource: Promise.reject(error) })
      await flushPromises()

      expect(s.onFailed).toHaveBeenCalledExactlyOnceWith(error)
      expect(s.onFinished).not.toHaveBeenCalled()
    })
  })
})
