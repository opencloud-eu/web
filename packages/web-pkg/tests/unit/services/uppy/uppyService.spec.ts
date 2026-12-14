import { mock } from 'vitest-mock-extended'
import { Language } from 'vue3-gettext'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import XHRUpload from '@uppy/xhr-upload'
import Tus from '@uppy/tus'
import {
  OcUppyBody,
  OcUppyFile,
  OcUppyMeta,
  UppyService
} from '../../../../src/services/uppy/uppyService'

describe('UppyService', () => {
  describe('cancelAllUploads', () => {
    let uppyService: UppyService

    beforeEach(() => {
      uppyService = getUppyService()
    })

    afterEach(() => {
      uppyService.uppy.destroy()
    })

    it('publishes successful and failed files before cancelling clears them', () => {
      const publish = vi.spyOn(uppyService, 'publish')
      const completedId = uppyService.uppy.addFile({
        name: 'completed.txt',
        data: new File(['completed'], 'completed.txt'),
        meta: mock<OcUppyMeta>({ spaceId: 'space-1', driveType: 'project' })
      })
      uppyService.uppy.setFileState(completedId, {
        progress: { ...uppyService.uppy.getFile(completedId).progress, uploadComplete: true }
      })
      const completed = uppyService.uppy.getFile(completedId)
      const failedId = uppyService.uppy.addFile({
        name: 'failed.txt',
        data: new File(['failed'], 'failed.txt')
      })
      uppyService.uppy.setFileState(failedId, { error: 'Upload failed' })
      const failed = uppyService.uppy.getFile(failedId)
      uppyService.uppy.addFile({
        name: 'pending.txt',
        data: new File(['pending'], 'pending.txt')
      })

      uppyService.cancelAllUploads()

      expect(publish).toHaveBeenCalledWith('uploadCancelled', {
        successful: [completed],
        failed: [failed]
      })
      expect(uppyService.uppy.getFiles()).toEqual([])
    })

    it('publishes an empty result when no files have finished', () => {
      const publish = vi.spyOn(uppyService, 'publish')
      uppyService.uppy.addFile({
        name: 'pending.txt',
        data: new File(['pending'], 'pending.txt')
      })

      uppyService.cancelAllUploads()

      expect(publish).toHaveBeenCalledWith('uploadCancelled', { successful: [], failed: [] })
    })
  })

  describe('isUploadInProgress', () => {
    let uppyService: UppyService

    beforeEach(() => {
      uppyService = getUppyService()
    })

    afterEach(() => {
      uppyService.uppy.destroy()
    })

    const addFile = (name: string) =>
      uppyService.uppy.addFile({ name, data: new File([name], name) })

    it('is false without files', () => {
      expect(uppyService.isUploadInProgress()).toBe(false)
    })

    it('is true for a file that has not finished', () => {
      addFile('pending.txt')
      expect(uppyService.isUploadInProgress()).toBe(true)
    })

    it('is false when all files have finished or failed', () => {
      const completedId = addFile('completed.txt')
      uppyService.uppy.setFileState(completedId, {
        progress: { ...uppyService.uppy.getFile(completedId).progress, uploadComplete: true }
      })
      const failedId = addFile('failed.txt')
      uppyService.uppy.setFileState(failedId, { error: 'Upload failed' })

      expect(uppyService.isUploadInProgress()).toBe(false)
    })

    it('is true while an upload run is still going', () => {
      uppyService.uppy.setState({
        currentUploads: { run: { fileIDs: [], step: 0, result: {} } }
      })
      expect(uppyService.isUploadInProgress()).toBe(true)
    })

    it('is true while files are held back', () => {
      const heldId = addFile('held.txt')
      uppyService.holdBackFiles([uppyService.uppy.getFile(heldId)])
      expect(uppyService.isUploadInProgress()).toBe(true)
    })
  })

  describe('holdBackFiles', () => {
    let uppyService: UppyService

    beforeEach(() => {
      uppyService = getUppyService()
    })

    afterEach(() => {
      uppyService.uppy.destroy()
    })

    function addFile(name: string, webkitRelativePath = '') {
      const data = new File([name], name, { lastModified: 1 })
      Object.defineProperty(data, 'webkitRelativePath', { value: webkitRelativePath })
      return uppyService.uppy.addFile({ name, data })
    }

    it('takes the files out of the uppy state', () => {
      const heldId = addFile('held.txt')
      const otherId = addFile('other.txt')

      uppyService.holdBackFiles([uppyService.uppy.getFile(heldId)])

      expect(uppyService.uppy.getFiles().map(({ id }) => id)).toEqual([otherId])
    })

    it('rejects adding held back files again until they are released', () => {
      const heldId = addFile('held.txt')
      const heldFile = uppyService.uppy.getFile(heldId)
      uppyService.holdBackFiles([heldFile])

      expect(() => addFile('held.txt')).toThrow()
      expect(uppyService.uppy.getFiles()).toEqual([])

      uppyService.releaseHeldBackFiles([heldFile])
      addFile('held.txt')
      expect(uppyService.uppy.getFiles().map(({ id }) => id)).toEqual([heldId])
    })

    it.each([
      { case: 'nested file from folder input', name: 'held.txt', path: 'folder/held.txt' },
      { case: 'NFD file name', name: 'héld.txt', path: '' }
    ])('rejects adding a held back $case again', ({ name, path }) => {
      const heldId = addFile(name, path)
      uppyService.holdBackFiles([uppyService.uppy.getFile(heldId)])

      expect(() => addFile(name, path)).toThrow()
      expect(uppyService.uppy.getFiles()).toEqual([])
    })

    it('rejects adding a failed file again while its upload run is still going', () => {
      const failedId = addFile('failed.txt')
      uppyService.uppy.setFileState(failedId, { error: 'failed' })
      uppyService.uppy.setState({
        currentUploads: { run: { fileIDs: [failedId], step: 0, result: {} } }
      })

      expect(() => addFile('failed.txt')).toThrow()

      uppyService.uppy.setState({ currentUploads: {} })
      expect(() => addFile('failed.txt')).not.toThrow()
    })

    it('counts held back remote files as remote uploads in progress', () => {
      const heldId = addFile('held.txt')
      const heldFile = { ...uppyService.uppy.getFile(heldId), isRemote: true } as OcUppyFile
      uppyService.holdBackFiles([heldFile])

      expect(uppyService.isRemoteUploadInProgress()).toBe(true)

      uppyService.releaseHeldBackFiles([heldFile])
      expect(uppyService.isRemoteUploadInProgress()).toBe(false)
    })
  })

  describe('useXhr', () => {
    it.each([true, false])(
      'configures the xhr plugin with withCredentials %s',
      (withCredentials) => {
        const uppyService = getUppyService()

        uppyService.useXhr({ endpoint: '', timeout: 60000, headers: {}, withCredentials })

        expect(uppyService.uppy.getPlugin('XHRUpload').opts).toEqual(
          expect.objectContaining({ withCredentials })
        )
      }
    )

    it('updates withCredentials on an already registered xhr plugin', () => {
      const uppyService = getUppyService()

      uppyService.useXhr({ endpoint: '', timeout: 60000, headers: {}, withCredentials: false })
      uppyService.useXhr({ endpoint: '', timeout: 60000, headers: {}, withCredentials: true })

      expect(uppyService.uppy.getPlugin('XHRUpload').opts).toEqual(
        expect.objectContaining({ withCredentials: true })
      )
    })

    it.each([
      { status: 0, contentType: null, retry: true },
      { status: 423, contentType: 'text/html', retry: false },
      { status: 500, contentType: 'application/xml', retry: false },
      { status: 502, contentType: 'text/html; charset=utf-8', retry: true },
      { status: 507, contentType: null, retry: false }
    ])(
      'retries an xhr upload with status $status and content type $contentType: $retry',
      ({ status, contentType, retry }) => {
        const uppyService = getUppyService()

        uppyService.useXhr({ endpoint: '', timeout: 60000, headers: {}, withCredentials: false })

        const { shouldRetry } =
          uppyService.getPlugin<XHRUpload<OcUppyMeta, OcUppyBody>>('XHRUpload').opts
        const xhr = mock<XMLHttpRequest>({ status })
        xhr.getResponseHeader.mockReturnValue(contentType)
        expect(shouldRetry(xhr)).toBe(retry)
      }
    )
  })

  describe('useTus', () => {
    it.each([
      { status: 500, contentType: 'application/xml', retry: false },
      { status: 502, contentType: 'text/html', retry: true },
      { status: 507, contentType: null, retry: false }
    ])(
      'retries a tus upload with status $status and content type $contentType: $retry',
      ({ status, contentType, retry }) => {
        const uppyService = getUppyService()
        uppyService.useTus({})

        const { onShouldRetry } = uppyService.getPlugin<Tus<OcUppyMeta, OcUppyBody>>('Tus').opts
        const err = {
          originalResponse: { getStatus: () => status, getHeader: () => contentType }
        } as never
        expect(onShouldRetry(err, 0, {}, () => true)).toBe(retry)
      }
    )
  })

  describe('registerUploadInput', () => {
    it('adds the files of every change event, not only of the first one', () => {
      const uppyService = getUppyService()
      const addFiles = vi.spyOn(uppyService, 'addFiles').mockImplementation(() => undefined)
      const input = document.createElement('input')
      uppyService.registerUploadInput(input)

      const first = new File(['first'], 'first.txt')
      Object.defineProperty(input, 'files', { value: [first], configurable: true })
      input.dispatchEvent(new Event('change'))

      const second = new File(['second'], 'second.txt')
      Object.defineProperty(input, 'files', { value: [second], configurable: true })
      input.dispatchEvent(new Event('change'))

      expect(addFiles).toHaveBeenCalledTimes(2)
      expect(addFiles).toHaveBeenNthCalledWith(1, [first])
      expect(addFiles).toHaveBeenNthCalledWith(2, [second])
    })
  })

  describe('removeFailedFiles', () => {
    let uppyService: UppyService
    let uploadedNames: string[]
    let failingNames: string[]

    beforeEach(() => {
      uppyService = getUppyService()
      uploadedNames = []
      failingNames = []
      uppyService.uppy.addUploader((fileIDs) => {
        const files = fileIDs.map((id) => uppyService.uppy.getFile(id))
        uppyService.uppy.emit('upload-start', files)
        for (const file of files) {
          uploadedNames.push(file.name)
          if (failingNames.includes(file.name)) {
            uppyService.uppy.emit('upload-error', file, new Error('Upload failed'))
            continue
          }
          uppyService.uppy.emit('upload-success', file, { status: 200, body: {}, uploadURL: '' })
        }
        return Promise.resolve()
      })
    })

    afterEach(() => {
      uppyService.uppy.destroy()
    })

    function addFile(name: string) {
      uppyService.uppy.addFile({ name, data: new File([name], name) })
    }

    async function uploadFailedFile() {
      failingNames = ['failed.txt']
      addFile('failed.txt')
      await uppyService.uploadFiles()
      failingNames = []
      uploadedNames = []
    }

    it('keeps the failed files of an upload so they can be retried', async () => {
      await uploadFailedFile()

      await uppyService.retryAllUploads()

      expect(uploadedNames).toEqual(['failed.txt'])
    })

    it('makes the next upload send only the new files', async () => {
      await uploadFailedFile()

      uppyService.removeFailedFiles()
      addFile('new.txt')
      await uppyService.uploadFiles()

      expect(uploadedNames).toEqual(['new.txt'])
    })

    it('keeps a failed file that has been added again', async () => {
      await uploadFailedFile()

      addFile('failed.txt')
      uppyService.removeFailedFiles()
      await uppyService.uploadFiles()

      expect(uploadedNames).toEqual(['failed.txt'])
    })
  })

  describe('on complete', () => {
    let uppyService: UppyService

    beforeEach(() => {
      uppyService = getUppyService()
      uppyService.uppy.addUploader((fileIDs) => {
        const files = fileIDs.map((id) => uppyService.uppy.getFile(id))
        uppyService.uppy.emit('upload-start', files)
        for (const file of files) {
          if (file.name.startsWith('failed')) {
            uppyService.uppy.emit('upload-error', file, new Error('Upload failed'))
            continue
          }
          uppyService.uppy.emit('upload-success', file, { status: 200, body: {}, uploadURL: '' })
        }
        return Promise.resolve()
      })
    })

    afterEach(() => {
      uppyService.uppy.destroy()
    })

    it('removes all successful files in one state update and keeps the failed ones', async () => {
      for (const name of ['a.txt', 'b.txt', 'failed.txt']) {
        uppyService.uppy.addFile({ name, data: new File([name], name) })
      }
      const removeFiles = vi.spyOn(uppyService.uppy, 'removeFiles')

      await uppyService.uploadFiles()

      expect(removeFiles).toHaveBeenCalledTimes(1)
      expect(uppyService.uppy.getFiles().map(({ name }) => name)).toEqual(['failed.txt'])
    })

    it('does not touch the state when no file succeeded', async () => {
      uppyService.uppy.addFile({ name: 'failed.txt', data: new File(['x'], 'failed.txt') })
      const removeFiles = vi.spyOn(uppyService.uppy, 'removeFiles')

      await uppyService.uploadFiles()

      expect(removeFiles).not.toHaveBeenCalled()
    })
  })

  describe('upload targets', () => {
    const space = mock<SpaceResource>({ id: 'space' })
    const folder = mock<Resource>({ id: 'folder' })

    it('returns the target of an upload', () => {
      const uppyService = getUppyService()
      uppyService.setUploadTarget('upload', { space, folder })
      expect(uppyService.getUploadTarget('upload')).toEqual({ space, folder })
    })
    it('returns a folder set without a space as target without a space', () => {
      const uppyService = getUppyService()
      uppyService.setUploadFolder('upload', folder)
      expect(uppyService.getUploadTarget('upload')).toEqual({ space: undefined, folder })
    })
    it.each(['removeUploadTarget', 'removeUploadFolder'] as const)(
      'forgets the target with %s',
      (method) => {
        const uppyService = getUppyService()
        uppyService.setUploadTarget('upload', { space, folder })
        uppyService[method]('upload')
        expect(uppyService.getUploadTarget('upload')).toBeUndefined()
        expect(uppyService.uploadFolderMap).toEqual({})
      }
    )
  })

  describe('uploadDroppedItems', () => {
    const space = mock<SpaceResource>({ id: 'space' })
    const folder = mock<Resource>({ id: 'folder' })

    function fileEntry(name: string, fullPath = `/${name}`) {
      return {
        isFile: true,
        isDirectory: false,
        name,
        fullPath,
        file: (resolve: (file: File) => void) => resolve(new File([name], name))
      }
    }

    function directoryEntry(fullPath: string, entries: unknown[]) {
      let isRead = false
      return {
        isFile: false,
        isDirectory: true,
        name: fullPath.split('/').pop(),
        fullPath,
        createReader: () => ({
          readEntries: (resolve: (entries: unknown[]) => void) => {
            resolve(isRead ? [] : entries)
            isRead = true
          }
        })
      }
    }

    // like the browser, which empties the items once the drop event got handled
    function getDataTransfer(entries: unknown[]) {
      const dataTransfer = {
        items: entries.map((entry) => ({ kind: 'file', webkitGetAsEntry: () => entry }))
      }
      return {
        dataTransfer: dataTransfer as unknown as DataTransfer,
        endDropEvent: () => {
          dataTransfer.items = []
        }
      }
    }

    it('adds the dropped files and folders as one upload into the target', async () => {
      const uppyService = getUppyService()
      const added: OcUppyFile[] = []
      uppyService.uppy.on('files-added', (files) => added.push(...files))
      const { dataTransfer, endDropEvent } = getDataTransfer([
        fileEntry('a.txt'),
        directoryEntry('/Pics', [
          fileEntry('b.png', '/Pics/b.png'),
          directoryEntry('/Pics/empty', [])
        ])
      ])

      const upload = uppyService.uploadDroppedItems(dataTransfer, { space, folder })
      endDropEvent()
      await upload

      expect(added.map(({ meta }) => meta.relativePath).sort()).toEqual([
        '/Pics/b.png',
        '/Pics/empty',
        undefined
      ])
      const uploadIds = new Set(added.map(({ meta }) => meta.uploadId))
      expect(uploadIds.size).toBe(1)
      expect(uppyService.getUploadTarget([...uploadIds][0])).toEqual({ space, folder })
    })
    it('adds the dropped files without a target for the current folder', async () => {
      const uppyService = getUppyService()
      const added: OcUppyFile[] = []
      uppyService.uppy.on('files-added', (files) => added.push(...files))
      const { dataTransfer } = getDataTransfer([fileEntry('a.txt')])

      await uppyService.uploadDroppedItems(dataTransfer)

      expect(added.map(({ name }) => name)).toEqual(['a.txt'])
      expect(added[0].meta.uploadId).toBeUndefined()
      expect(uppyService.uploadFolderMap).toEqual({})
    })
    it('sets no target when nothing got dropped', async () => {
      const uppyService = getUppyService()
      const addFiles = vi.spyOn(uppyService, 'addFiles')
      const { dataTransfer } = getDataTransfer([])

      await uppyService.uploadDroppedItems(dataTransfer, { space, folder })

      expect(addFiles).not.toHaveBeenCalled()
      expect(uppyService.uploadFolderMap).toEqual({})
    })
    it('forgets the target when the files could not be added', async () => {
      const uppyService = getUppyService()
      vi.spyOn(uppyService, 'addFiles').mockImplementation(() => {
        throw new Error('not added')
      })
      const { dataTransfer } = getDataTransfer([fileEntry('a.txt')])

      await uppyService.uploadDroppedItems(dataTransfer, { space, folder })

      expect(uppyService.uploadFolderMap).toEqual({})
    })
    it('adds the readable files when some dropped items could not be read', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const uppyService = getUppyService()
      const added: OcUppyFile[] = []
      uppyService.uppy.on('files-added', (files) => added.push(...files))
      const { dataTransfer } = getDataTransfer([
        {
          ...fileEntry('a.txt'),
          file: (_: unknown, reject: (error: Error) => void) => reject(new Error('not readable'))
        },
        fileEntry('b.txt')
      ])

      await uppyService.uploadDroppedItems(dataTransfer, { space, folder })

      expect(added.map(({ name }) => name)).toEqual(['b.txt'])
    })
  })
})

function getUppyService() {
  return new UppyService({ language: mock<Language>({ $gettext: (s: string) => s }) })
}
