import Uppy, { State, UnknownPlugin } from '@uppy/core'
import { HandleUpload } from '../../src/HandleUpload'
import { mock, mockDeep } from 'vitest-mock-extended'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import { computed, ref, unref } from 'vue'
import {
  ClientService,
  UppyService,
  locationSpacesGeneric,
  useUserStore,
  useMessages,
  useSpacesStore,
  useExtensionRegistry,
  useResourcesStore,
  resolveVaultEngine,
  getVaultClaim,
  getVaultNameMaxBytes,
  VaultClaim,
  VaultEngine,
  OcUppyFile,
  OcUppyMeta,
  OcUppyBody,
  UploadTarget,
  useAuthStore
} from '@opencloud-eu/web-pkg'
import { Language } from 'vue3-gettext'
import { omit } from 'lodash-es'
import { createTestingPinia } from '@opencloud-eu/web-test-helpers'
import { ListFilesResult } from '@opencloud-eu/web-client/webdav'
import { UploadResourceConflict } from '../../src/helpers/resource/actions'

let getConflictsMock = vi.fn()
let displayOverwriteDialogMock = vi.fn()

vi.mock('../../src/helpers/resource/actions', async (importOriginal) => {
  const UploadResourceConflict = vi.fn(
    class {
      getConflicts = getConflictsMock
      displayOverwriteDialog = displayOverwriteDialogMock
    }
  )
  return { ...(await importOriginal<object>()), UploadResourceConflict }
})

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  resolveVaultEngine: vi.fn(),
  getVaultNameMaxBytes: vi.fn(),
  getVaultClaim: vi.fn()
}))

type UppyPlugin = UnknownPlugin<OcUppyMeta, OcUppyBody, Record<string, unknown>>

describe('HandleUpload', () => {
  it('installs the handleUpload callback when files are being added', () => {
    const { instance, mocks } = getWrapper()
    instance.install()
    expect(mocks.uppy.on).toHaveBeenCalledWith('files-added', instance.handleUpload)
  })
  it('uninstalls the handleUpload callback when files are being added', () => {
    const { instance, mocks } = getWrapper()
    instance.uninstall()
    expect(mocks.uppy.off).toHaveBeenCalledWith('files-added', instance.handleUpload)
  })
  describe('method prepareFiles', () => {
    it('correctly prepares all files that need to be uploaded', () => {
      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
      const fileToUpload = mock<OcUppyFile>({ name: 'name' })
      const uploadFolder = mock<Resource>({ id: '1', path: '/' })
      const processedFiles = instance.prepareFiles(
        [fileToUpload],
        uploadTarget(mocks, uploadFolder)
      )

      const route = unref(mocks.opts.route)

      expect(processedFiles[0].tus.endpoint).toEqual('/')
      expect(processedFiles[0].meta.name).toEqual(fileToUpload.name)
      expect(processedFiles[0].meta.spaceId).toEqual(unref(mocks.opts.space).id)
      expect(processedFiles[0].meta.spaceName).toEqual(unref(mocks.opts.space).name)
      expect(processedFiles[0].meta.driveAlias).toEqual(unref(mocks.opts.space).driveAlias)
      expect(processedFiles[0].meta.driveType).toEqual(unref(mocks.opts.space).driveType)
      expect(processedFiles[0].meta.currentFolder).toEqual(uploadFolder.path)
      expect(processedFiles[0].meta.currentFolderId).toEqual(uploadFolder.id)
      expect(processedFiles[0].meta.tusEndpoint).toEqual(uploadFolder.path)
      expect(processedFiles[0].meta.relativeFolder).toEqual('')
      expect(processedFiles[0].meta.routeName).toEqual(route.name)
      expect(processedFiles[0].meta.routeDriveAliasAndItem).toEqual(route.params.driveAliasAndItem)
      expect(processedFiles[0].meta.routeShareId).toEqual(route.query.shareId)
    })
    it('includes the folder name in the "relativeFolder" prop for folder files', () => {
      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
      const fileToUpload = mock<OcUppyFile>({ name: 'name', type: 'directory' })
      const uploadFolder = mock<Resource>({ id: '1', path: '/' })
      const processedFiles = instance.prepareFiles(
        [fileToUpload],
        uploadTarget(mocks, uploadFolder)
      )

      expect(processedFiles[0].meta.relativeFolder).toEqual(`/${fileToUpload.name}`)
    })
    it('sets name and mtime meta for public file drop uploads', () => {
      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
      mocks.opts.resourcesStore.currentFolder = null
      unref(mocks.opts.route).params.token = 'public-token'
      mocks.opts.clientService.webdav.getPublicFileUrl.mockReturnValue('https://public/')

      const lastModified = 1_700_000_000_000
      const fileToUpload = mock<OcUppyFile>({
        name: 'name',
        data: { lastModified } as File
      })
      const uploadFolder = mock<Resource>({ id: '1', path: '/' })
      const processedFiles = instance.prepareFiles(
        [fileToUpload],
        uploadTarget(mocks, uploadFolder)
      )

      expect(processedFiles[0].meta.name).toEqual(fileToUpload.name)
      expect(processedFiles[0].meta.mtime).toEqual(lastModified / 1000)
    })
    it('sends the mtime of files with a valid modification time', () => {
      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
      const lastModified = 1_700_000_000_000
      const fileToUpload = mock<OcUppyFile>({ name: 'name', data: { lastModified } as File })

      const [processedFile] = instance.prepareFiles(
        [fileToUpload],
        uploadTarget(mocks, mock<Resource>({ path: '/' }))
      )

      expect(processedFile.meta.mtime).toEqual(lastModified / 1000)
      expect(processedFile.tus).not.toHaveProperty('allowedMetaFields')
    })
    it.each([
      ['a blob', new Blob()],
      ['a zero modification time', { lastModified: 0 } as File],
      ['an invalid modification time', { lastModified: NaN } as File]
    ])('sends no mtime for %s', (_, data) => {
      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
      const fileToUpload = mock<OcUppyFile>({ name: 'name', data })

      const [processedFile] = instance.prepareFiles(
        [fileToUpload],
        uploadTarget(mocks, mock<Resource>({ path: '/' }))
      )

      expect(processedFile.meta).not.toHaveProperty('mtime')
      expect(processedFile.tus.allowedMetaFields).toEqual(['name'])
    })
    it('keeps sending no mtime after vault encryption', async () => {
      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
      const vaultEngine = mock<VaultEngine>()
      vaultEngine.encryptPath.mockResolvedValue('encrypted')
      vaultEngine.encryptContent.mockReturnValue(new Blob(['cipher']).stream())
      const fileToUpload = mock<OcUppyFile>({ name: 'name', type: 'text/plain', data: new Blob() })
      const [preparedFile] = instance.prepareFiles(
        [fileToUpload],
        uploadTarget(mocks, mock<Resource>({ path: '/' }))
      )

      const [encryptedFile] = await (instance as any).applyVaultEncryption(
        [preparedFile],
        uploadTarget(mocks, mock<Resource>({ path: '/' })),
        vaultEngine
      )

      expect(encryptedFile.meta).not.toHaveProperty('mtime')
      expect(encryptedFile.tus.allowedMetaFields).toEqual(['name'])
    })
    it('sets a separate endpoint per file for public file drop uploads without tus', () => {
      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(undefined)
      mocks.opts.resourcesStore.currentFolder = null
      unref(mocks.opts.route).params.token = 'public-token'
      mocks.opts.clientService.webdav.getPublicFileUrl.mockReturnValue('https://public/')

      const filesToUpload = ['a.txt', 'b.txt', 'c.txt'].map((name) =>
        mock<OcUppyFile>({ id: name, name, type: 'text/plain', data: {} as File })
      )
      const uploadFolder = mock<Resource>({ id: '1', path: '/' })
      const processedFiles = instance.prepareFiles(filesToUpload, uploadTarget(mocks, uploadFolder))

      expect(processedFiles.map(({ xhrUpload }) => xhrUpload.endpoint)).toEqual([
        'https://public/a.txt',
        'https://public/b.txt',
        'https://public/c.txt'
      ])
    })
  })
  describe('method createDirectoryTree', () => {
    it('creates a directory for a single file with a relative folder given', async () => {
      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
      const relativeFolder = '/relativeFolder'
      const fileToUpload = mock<OcUppyFile>({ name: 'name', meta: { relativeFolder } })
      const createdFolder = mock<Resource>()
      mocks.opts.clientService.webdav.createFolder.mockResolvedValue(createdFolder)

      const uploadFolder = mock<Resource>({ id: '1', path: '/' })
      const { filesToUpload } = await instance.createDirectoryTree(
        [fileToUpload],
        uploadTarget(mocks, uploadFolder)
      )

      expect(mocks.opts.uppyService.publish).toHaveBeenCalledWith(
        'uploadSuccess',
        expect.objectContaining({
          name: relativeFolder.split('/')[1],
          type: 'folder',
          meta: expect.objectContaining({
            spaceId: unref(mocks.opts.space).id,
            spaceName: unref(mocks.opts.space).name,
            driveAlias: unref(mocks.opts.space).driveAlias,
            driveType: unref(mocks.opts.space).driveType,
            currentFolder: uploadFolder.path,
            currentFolderId: uploadFolder.id,
            relativeFolder: '',
            routeName: fileToUpload.meta.routeName,
            routeDriveAliasAndItem: fileToUpload.meta.routeDriveAliasAndItem,
            routeShareId: fileToUpload.meta.routeShareId,
            fileId: createdFolder.fileId,
            isFolder: true
          })
        })
      )
      expect(mocks.opts.clientService.webdav.createFolder).toHaveBeenCalledTimes(1)
      expect(mocks.opts.clientService.webdav.createFolder).toHaveBeenCalledWith(
        unref(mocks.opts.space),
        {
          path: relativeFolder,
          fetchFolder: true
        }
      )
      expect(filesToUpload.length).toBe(1)
    })
    it('filters out files whose folders could not be created', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
      const relativeFolder = '/relativeFolder'
      const fileToUpload = mock<OcUppyFile>({ name: 'name', meta: { relativeFolder } })
      mocks.opts.clientService.webdav.createFolder.mockRejectedValue({})

      const { filesToUpload } = await instance.createDirectoryTree(
        [fileToUpload],
        uploadTarget(mocks, mock<Resource>())
      )

      expect(mocks.opts.uppyService.publish).toHaveBeenCalledWith('uploadError', expect.anything())
      expect(filesToUpload.length).toBe(0)
    })
    it('emits uploadSuccess for a folder that already exists (merge scenario)', async () => {
      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
      const folderName = 'relativeFolder'
      const relativeFolder = `/${folderName}`
      const fileToUpload = mock<OcUppyFile>({ name: 'name', meta: { relativeFolder } })
      mocks.opts.clientService.webdav.createFolder.mockRejectedValue({ statusCode: 405 })

      const uploadFolder = mock<Resource>({ id: '1', path: '/' })
      const { filesToUpload } = await instance.createDirectoryTree(
        [fileToUpload],
        uploadTarget(mocks, uploadFolder),
        [folderName]
      )

      expect(mocks.opts.uppyService.publish).toHaveBeenCalledWith(
        'uploadSuccess',
        expect.objectContaining({
          name: folderName,
          type: 'folder',
          meta: expect.objectContaining({ isFolder: true })
        })
      )
      expect(mocks.opts.uppyService.publish).not.toHaveBeenCalledWith(
        'uploadError',
        expect.anything()
      )
      expect(filesToUpload.length).toBe(1)
    })
    it('does not emit uploadSuccess for a folder that exists but was not merged by the user', async () => {
      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
      const relativeFolder = '/relativeFolder'
      const fileToUpload = mock<OcUppyFile>({ name: 'name', meta: { relativeFolder } })
      mocks.opts.clientService.webdav.createFolder.mockRejectedValue({ statusCode: 405 })

      const uploadFolder = mock<Resource>({ id: '1', path: '/' })
      // mergedFolders is empty - user did not choose merge
      const { filesToUpload } = await instance.createDirectoryTree(
        [fileToUpload],
        uploadTarget(mocks, uploadFolder),
        []
      )

      expect(mocks.opts.uppyService.publish).not.toHaveBeenCalledWith(
        'uploadSuccess',
        expect.anything()
      )
      expect(filesToUpload.length).toBe(1)
    })
    it('returns folder files and filters them out of the files to upload', async () => {
      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
      const relativeFolder = '/relativeFolder'
      const fileToUpload = mock<OcUppyFile>({
        name: 'directory',
        type: 'directory',
        meta: { relativeFolder }
      })
      const createdFolder = mock<Resource>()
      mocks.opts.clientService.webdav.createFolder.mockResolvedValue(createdFolder)

      const uploadFolder = mock<Resource>({ id: '1', path: '/' })
      const { filesToUpload, folderFiles } = await instance.createDirectoryTree(
        [fileToUpload],
        uploadTarget(mocks, uploadFolder)
      )

      expect(mocks.opts.clientService.webdav.createFolder).toHaveBeenCalledTimes(1)
      expect(filesToUpload.length).toBe(0)
      expect(folderFiles.length).toBe(1)
    })
    it('creates parent folders before their children', async () => {
      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
      const files = ['/a/b/c', '/a/d'].map((relativeFolder) =>
        mock<OcUppyFile>({ name: 'name', meta: { relativeFolder } })
      )
      mocks.opts.clientService.webdav.createFolder.mockResolvedValue(mock<Resource>())

      await instance.createDirectoryTree(
        files,
        uploadTarget(mocks, mock<Resource>({ id: '1', path: '/' }))
      )

      const paths = mocks.opts.clientService.webdav.createFolder.mock.calls.map(
        ([, { path }]) => path
      )
      expect(paths).toEqual(['/a', '/a/b', '/a/d', '/a/b/c'])
    })
    it('limits the number of concurrently created folders', async () => {
      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
      const files = Array.from({ length: 20 }, (_, i) =>
        mock<OcUppyFile>({ name: 'name', meta: { relativeFolder: `/folder${i}` } })
      )
      let running = 0
      let maxRunning = 0
      mocks.opts.clientService.webdav.createFolder.mockImplementation(async () => {
        running++
        maxRunning = Math.max(maxRunning, running)
        await new Promise((resolve) => setTimeout(resolve))
        running--
        return mock<Resource>()
      })

      await instance.createDirectoryTree(
        files,
        uploadTarget(mocks, mock<Resource>({ id: '1', path: '/' }))
      )

      expect(mocks.opts.clientService.webdav.createFolder).toHaveBeenCalledTimes(20)
      expect(maxRunning).toBe(5)
    })
    it('announces all top level folders before creating them', async () => {
      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
      const files = Array.from({ length: 7 }, (_, i) =>
        mock<OcUppyFile>({ name: 'name', meta: { relativeFolder: `/folder${i}/sub` } })
      )
      const { publish } = mocks.opts.uppyService
      let announcedBeforeCreation: string[]
      mocks.opts.clientService.webdav.createFolder.mockImplementation(() => {
        announcedBeforeCreation ??= publish.mock.calls
          .filter(([topic]) => topic === 'addedForUpload')
          .flatMap(([, files]) => (files as OcUppyFile[]).map(({ name }) => name))
        return Promise.resolve(mock<Resource>())
      })

      await instance.createDirectoryTree(
        files,
        uploadTarget(mocks, mock<Resource>({ id: '1', path: '/' }))
      )

      expect(announcedBeforeCreation).toEqual(files.map((_, i) => `folder${i}`))
      const announcedRootFolders = publish.mock.calls
        .filter(([topic]) => topic === 'addedForUpload')
        .flatMap(([, files]) => files as OcUppyFile[])
        .filter(({ meta }) => !meta.relativeFolder)
      expect(announcedRootFolders).toHaveLength(7)
    })
    it('stops creating folders once the upload is cancelled', async () => {
      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
      const files = Array.from({ length: 20 }, (_, i) =>
        mock<OcUppyFile>({ name: 'name', meta: { relativeFolder: `/folder${i}` } })
      )
      const cancelController = new AbortController()
      mocks.opts.clientService.webdav.createFolder.mockImplementation(() => {
        cancelController.abort()
        return Promise.resolve(mock<Resource>())
      })

      await instance.createDirectoryTree(
        files,
        uploadTarget(mocks, mock<Resource>({ id: '1', path: '/' })),
        [],
        cancelController.signal
      )

      expect(mocks.opts.clientService.webdav.createFolder.mock.calls.length).toBeLessThanOrEqual(5)
    })
    it('skips sub folders and their files if a parent folder could not be created', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      const { instance, mocks } = getWrapper()
      mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
      const files = ['/a/b/c', '/d'].map((relativeFolder) =>
        mock<OcUppyFile>({ name: 'name', meta: { relativeFolder } })
      )
      mocks.opts.clientService.webdav.createFolder.mockImplementation((_, { path }) =>
        path === '/a' ? Promise.reject({}) : Promise.resolve(mock<Resource>())
      )

      const { filesToUpload } = await instance.createDirectoryTree(
        files,
        uploadTarget(mocks, mock<Resource>({ id: '1', path: '/' }))
      )

      const paths = mocks.opts.clientService.webdav.createFolder.mock.calls.map(
        ([, { path }]) => path
      )
      expect(paths).toEqual(['/a', '/d'])
      expect(filesToUpload).toEqual([files[1]])
    })
  })
  describe('method handleUpload', () => {
    it('prepares files and eventually triggers the upload in uppy', async () => {
      const { instance, mocks } = getWrapper()
      const prepareFilesSpy = vi.spyOn(instance, 'prepareFiles')
      await instance.handleUpload([mock<OcUppyFile>({ name: 'name' })])
      expect(prepareFilesSpy).toHaveBeenCalledTimes(1)
      expect(mocks.opts.uppyService.publish).toHaveBeenCalledWith(
        'addedForUpload',
        expect.anything()
      )
      expect(mocks.opts.uppyService.uploadFiles).toHaveBeenCalledTimes(1)
    })
    describe('holding back the batch', () => {
      function setup() {
        const batchFile = mock<OcUppyFile>({ id: 'batch', name: 'batch.txt' })
        const otherBatchFile = mock<OcUppyFile>({ id: 'other', name: 'other.txt' })
        const { instance, mocks } = getWrapper({ conflictHandlingEnabled: false })
        vi.spyOn(instance, 'prepareFiles').mockReturnValue([batchFile])
        const uppyFileIds = useUppyFileState(mocks, [batchFile, otherBatchFile])
        return { instance, mocks, batchFile, uppyFileIds }
      }
      function getCancelHandler(mocks: ReturnType<typeof getWrapper>['mocks']) {
        const [, onCancel] = mocks.uppy.on.mock.calls.find(([event]) => event === 'cancel-all')
        return onCancel as () => void
      }
      function cancelAll(mocks: ReturnType<typeof getWrapper>['mocks']) {
        getCancelHandler(mocks)()
      }

      it('keeps the batch out of uppy until vault encryption is done', async () => {
        const { instance, mocks, batchFile, uppyFileIds } = setup()
        vi.mocked(resolveVaultEngine).mockResolvedValueOnce(mock<VaultEngine>())
        let idsWhileEncrypting: string[]
        vi.spyOn(instance as any, 'applyVaultEncryption').mockImplementation(() => {
          idsWhileEncrypting = uppyFileIds()
          return Promise.resolve([batchFile])
        })

        await instance.handleUpload([batchFile])
        expect(idsWhileEncrypting).toEqual(['other'])
        expect(uppyFileIds()).toEqual(['other', 'batch'])
        expect(mocks.opts.uppyService.uploadFiles).toHaveBeenCalledTimes(1)
      })
      it('keeps the batch out of uppy until its folders are created', async () => {
        const { instance, mocks, batchFile, uppyFileIds } = setup()
        let idsWhileCreatingFolders: string[]
        vi.spyOn(instance, 'createDirectoryTree').mockImplementation(() => {
          idsWhileCreatingFolders = uppyFileIds()
          return Promise.resolve({ filesToUpload: [batchFile], folderFiles: [] })
        })

        await instance.handleUpload([batchFile])
        expect(idsWhileCreatingFolders).toEqual(['other'])
        expect(uppyFileIds()).toEqual(['other', 'batch'])
        expect(mocks.opts.uppyService.uploadFiles).toHaveBeenCalledTimes(1)
      })
      it('releases the batch once its upload has started', async () => {
        const { instance, mocks, batchFile } = setup()
        const { releaseHeldBackFiles, uploadFiles } = mocks.opts.uppyService

        await instance.handleUpload([batchFile])
        expect(mocks.opts.uppyService.holdBackFiles).toHaveBeenCalledWith([batchFile])
        expect(releaseHeldBackFiles).toHaveBeenCalledWith([batchFile])
        expect(uploadFiles.mock.invocationCallOrder[0]).toBeLessThan(
          releaseHeldBackFiles.mock.invocationCallOrder[0]
        )
      })
      it('removes its cancel listener once the batch is done', async () => {
        const { instance, mocks, batchFile } = setup()

        await instance.handleUpload([batchFile])
        expect(mocks.uppy.off).toHaveBeenCalledWith('cancel-all', getCancelHandler(mocks))
      })
      it('drops the batch if its preparation fails', async () => {
        const { instance, mocks, batchFile, uppyFileIds } = setup()
        vi.spyOn(instance, 'createDirectoryTree').mockRejectedValue(new Error('failed'))

        await expect(instance.handleUpload([batchFile])).rejects.toThrow('failed')
        expect(mocks.opts.uppyService.releaseHeldBackFiles).toHaveBeenCalledWith([batchFile])
        expect(uppyFileIds()).toEqual(['other'])
        expect(mocks.opts.uppyService.uploadFiles).not.toHaveBeenCalled()
      })
      it('does not upload the batch if all uploads were cancelled during encryption', async () => {
        const { instance, mocks, batchFile, uppyFileIds } = setup()
        vi.mocked(resolveVaultEngine).mockResolvedValueOnce(mock<VaultEngine>())
        vi.spyOn(instance as any, 'applyVaultEncryption').mockImplementation(() => {
          cancelAll(mocks)
          return Promise.resolve([batchFile])
        })

        await instance.handleUpload([batchFile])
        expect(mocks.opts.uppyService.publish).not.toHaveBeenCalledWith('uploadStarted')
        expect(uppyFileIds()).toEqual(['other'])
        expect(mocks.opts.uppyService.uploadFiles).not.toHaveBeenCalled()
        expect(mocks.opts.uppyService.clearInputs).toHaveBeenCalled()
      })
      it('does not upload the batch if all uploads were cancelled during folder creation', async () => {
        const { instance, mocks, batchFile, uppyFileIds } = setup()
        vi.spyOn(instance, 'createDirectoryTree').mockImplementation(() => {
          cancelAll(mocks)
          return Promise.resolve({ filesToUpload: [batchFile], folderFiles: [] })
        })

        await instance.handleUpload([batchFile])
        expect(mocks.opts.uppyService.publish).not.toHaveBeenCalledWith(
          'addedForUpload',
          expect.anything()
        )
        expect(uppyFileIds()).toEqual(['other'])
        expect(mocks.opts.uppyService.uploadFiles).not.toHaveBeenCalled()
      })
      it('releases the batch as soon as all uploads are cancelled', async () => {
        const { instance, mocks, batchFile } = setup()
        const { releaseHeldBackFiles } = mocks.opts.uppyService
        let releasedOnCancel: OcUppyFile[][]
        vi.spyOn(instance, 'createDirectoryTree').mockImplementation(() => {
          cancelAll(mocks)
          releasedOnCancel = releaseHeldBackFiles.mock.calls.map(([files]) => files)
          return Promise.resolve({ filesToUpload: [batchFile], folderFiles: [] })
        })

        await instance.handleUpload([batchFile])
        expect(releasedOnCancel).toEqual([[batchFile]])
        expect(releaseHeldBackFiles).toHaveBeenCalledTimes(1)
      })
    })
    describe('quota check', () => {
      it('checks quota if check enabled', async () => {
        const { instance } = getWrapper()
        const checkQuotaExceededSpy = vi.spyOn(instance, 'checkQuotaExceeded')
        await instance.handleUpload([mock<OcUppyFile>({ name: 'name' })])
        expect(checkQuotaExceededSpy).toHaveBeenCalled()
      })
      it('does not check quota if check disabled', async () => {
        const { instance } = getWrapper({ quotaCheckEnabled: false })
        const checkQuotaExceededSpy = vi.spyOn(instance, 'checkQuotaExceeded')
        await instance.handleUpload([mock<OcUppyFile>({ name: 'name' })])
        expect(checkQuotaExceededSpy).not.toHaveBeenCalled()
      })
      it.each([
        { size: 100, remaining: 90, driveType: 'project', quotaExceeded: true },
        { size: 10, remaining: 90, driveType: 'project', quotaExceeded: false },
        { size: 100, remaining: 90, driveType: 'personal', quotaExceeded: true },
        { size: 10, remaining: 90, driveType: 'personal', quotaExceeded: false }
      ])(
        'returns a correct result after quota has been checked for own personal and project spaces',
        async ({ size, remaining, driveType, quotaExceeded }) => {
          const space = mock<SpaceResource>({
            driveType,
            id: '1',
            spaceQuota: { remaining },
            isOwner: () => true
          })
          const { instance } = getWrapper({ spaces: [space] })
          const result = await instance.checkQuotaExceeded([
            mock<OcUppyFile>({
              name: 'name',
              meta: { spaceId: '1', routeName: locationSpacesGeneric.name as string },
              data: { size } as Blob
            })
          ])
          expect(result).toBe(quotaExceeded)
        }
      )
      it.each([
        { remaining: 100, quotaExceeded: true },
        { remaining: 0, quotaExceeded: true },
        { remaining: 130, quotaExceeded: false }
      ])(
        'sums up the size of all files of a multi-file upload (remaining: $remaining)',
        async ({ remaining, quotaExceeded }) => {
          const space = mock<SpaceResource>({
            driveType: 'project',
            id: '1',
            spaceQuota: { remaining },
            isOwner: () => true
          })
          const { instance } = getWrapper({ spaces: [space] })
          const files = ['a', 'b', 'c'].map((name) =>
            mock<OcUppyFile>({
              name,
              meta: { spaceId: '1', routeName: locationSpacesGeneric.name as string },
              data: { size: 40 } as Blob
            })
          )
          expect(await instance.checkQuotaExceeded(files)).toBe(quotaExceeded)
        }
      )
      it.each([
        { total: 1000, withTotal: true },
        { total: 0, withTotal: false }
      ])(
        'shows the sizes when the quota is exceeded (total: $total)',
        async ({ total, withTotal }) => {
          const space = mock<SpaceResource>({
            driveType: 'project',
            id: '1',
            name: 'Marketing',
            spaceQuota: { remaining: 90, total },
            isOwner: () => true
          })
          const { instance, mocks } = getWrapper({ spaces: [space] })
          mocks.opts.clientService.graphAuthenticated.drives.getDrive.mockResolvedValue(space)

          await instance.checkQuotaExceeded([
            mock<OcUppyFile>({
              name: 'name',
              meta: { spaceId: '1', routeName: locationSpacesGeneric.name as string },
              data: { size: 100 } as Blob
            })
          ])

          expect(mocks.opts.messageStore.showErrorMessage).toHaveBeenCalledTimes(1)
          const [message, params] = vi
            .mocked(mocks.opts.language.$gettext)
            .mock.calls.find(([, params]) => (params as Record<string, string>)?.uploadSize)
          expect(message.includes('%{total}')).toBe(withTotal)
          expect(params).toEqual({
            spaceName: 'Marketing',
            uploadSize: '100 B',
            remaining: '90 B',
            total: total ? '1 kB' : '0 B'
          })
        }
      )
      it('blocks a folder upload whose files exceed the quota', async () => {
        const space = mock<SpaceResource>({
          driveType: 'project',
          id: '1',
          spaceQuota: { remaining: 100 },
          isOwner: () => true
        })
        const { instance } = getWrapper({ spaces: [space] })
        const meta = { spaceId: '1', routeName: locationSpacesGeneric.name as string }
        const folder = mock<OcUppyFile>({
          name: 'folder',
          type: 'directory',
          meta: { ...meta, relativeFolder: 'folder' },
          data: {} as Blob
        })
        const files = ['a', 'b', 'c'].map((name) =>
          mock<OcUppyFile>({
            name,
            meta: { ...meta, relativeFolder: 'folder' },
            data: { size: 40 } as Blob
          })
        )
        expect(await instance.checkQuotaExceeded([folder, ...files])).toBe(true)
      })
      it.each([
        { relativeFolder: '', quotaExceeded: false },
        { relativeFolder: 'folder', quotaExceeded: true }
      ])(
        'subtracts the size of an existing file only for top level files (relativeFolder: "$relativeFolder")',
        async ({ relativeFolder, quotaExceeded }) => {
          const space = mock<SpaceResource>({
            driveType: 'project',
            id: '1',
            spaceQuota: { remaining: 50 },
            isOwner: () => true
          })
          const existing = mock<Resource>({ name: 'a.txt', size: 80 })
          const { instance } = getWrapper({ spaces: [space], resources: [existing] })
          const file = mock<OcUppyFile>({
            name: 'a.txt',
            meta: { spaceId: '1', routeName: locationSpacesGeneric.name as string, relativeFolder },
            data: { size: 100 } as Blob
          })
          expect(await instance.checkQuotaExceeded([file])).toBe(quotaExceeded)
        }
      )
      it('still blocks the upload if one of the files has an unknown size', async () => {
        const space = mock<SpaceResource>({
          driveType: 'project',
          id: '1',
          spaceQuota: { remaining: 100 },
          isOwner: () => true
        })
        const { instance } = getWrapper({ spaces: [space] })
        const meta = { spaceId: '1', routeName: locationSpacesGeneric.name as string }
        const files = [undefined, 60, 60].map((size, i) =>
          mock<OcUppyFile>({ name: `file${i}`, meta, data: { size } as Blob })
        )
        expect(await instance.checkQuotaExceeded(files)).toBe(true)
      })
      it('does not check quota for share spaces', async () => {
        const size = 100
        const remaining = 90
        const space = mock<SpaceResource>({
          driveType: 'share',
          id: '1',
          spaceQuota: { remaining }
        })
        const { instance } = getWrapper({ spaces: [space] })
        const result = await instance.checkQuotaExceeded([
          mock<OcUppyFile>({
            name: 'name',
            meta: { spaceId: '1', routeName: locationSpacesGeneric.name as string },
            data: { size } as Blob
          })
        ])
        expect(result).toBeFalsy()
      })
      it("does not check quota for other's personal spaces", async () => {
        const size = 100
        const remaining = 90
        const space = mock<SpaceResource>({
          driveType: 'personal',
          id: '1',
          spaceQuota: { remaining },
          isOwner: () => false
        })
        const { instance } = getWrapper({ spaces: [space] })
        const result = await instance.checkQuotaExceeded([
          mock<OcUppyFile>({
            name: 'name',
            meta: { spaceId: '1', routeName: locationSpacesGeneric.name as string },
            data: { size } as Blob
          })
        ])
        expect(result).toBeFalsy()
      })
      describe('outdated cached quota', () => {
        function setup(freshRemaining: number) {
          const space = mock<SpaceResource>({
            driveType: 'project',
            id: '1',
            name: 'Project',
            spaceQuota: { remaining: 100 },
            isOwner: () => true
          })
          const { instance, mocks } = getWrapper({ spaces: [space] })
          const freshSpace = mock<SpaceResource>({
            id: '1',
            spaceQuota: { remaining: freshRemaining }
          })
          const getDriveMock = mocks.opts.clientService.graphAuthenticated.drives.getDrive
          getDriveMock.mockResolvedValue(freshSpace)
          const showErrorMessageSpy = vi.spyOn(mocks.opts.messageStore, 'showErrorMessage')
          const file = mock<OcUppyFile>({
            name: 'name',
            meta: { spaceId: '1', routeName: locationSpacesGeneric.name as string },
            data: { size: 500 } as Blob
          })
          return { instance, mocks, freshSpace, getDriveMock, showErrorMessageSpy, file }
        }

        it('does not block the upload if the fresh quota has enough room', async () => {
          const { instance, mocks, freshSpace, getDriveMock, showErrorMessageSpy, file } =
            setup(1000)
          expect(await instance.checkQuotaExceeded([file])).toBe(false)
          expect(getDriveMock).toHaveBeenCalledWith('1')
          expect(showErrorMessageSpy).not.toHaveBeenCalled()
          expect(mocks.opts.spacesStore.updateSpaceField).toHaveBeenCalledWith({
            id: '1',
            field: 'spaceQuota',
            value: freshSpace.spaceQuota
          })
        })
        it('blocks the upload if the fresh quota is still too small', async () => {
          const { instance, mocks, showErrorMessageSpy, file } = setup(200)
          expect(await instance.checkQuotaExceeded([file])).toBe(true)
          expect(showErrorMessageSpy).toHaveBeenCalledTimes(1)
          expect(mocks.opts.language.$gettext).toHaveBeenCalledWith(
            expect.any(String),
            expect.objectContaining({ uploadSize: '500 B', remaining: '200 B' })
          )
        })
        it('falls back to the cached quota if loading the fresh quota fails', async () => {
          const { instance, getDriveMock, showErrorMessageSpy, file } = setup(1000)
          getDriveMock.mockRejectedValue(new Error())
          vi.spyOn(console, 'error').mockImplementation(() => undefined)
          expect(await instance.checkQuotaExceeded([file])).toBe(true)
          expect(showErrorMessageSpy).toHaveBeenCalledTimes(1)
        })
        it('does not load the fresh quota if the cached quota has enough room', async () => {
          const { instance, getDriveMock, file } = setup(1000)
          file.data = { size: 50 } as Blob
          expect(await instance.checkQuotaExceeded([file])).toBe(false)
          expect(getDriveMock).not.toHaveBeenCalled()
        })
      })
    })
    describe('quota check after conflict handling', () => {
      function setup({
        remaining,
        resolvedFiles,
        mergedFolders = [] as string[],
        resources = [] as Resource[]
      }: {
        remaining: number
        resolvedFiles: OcUppyFile[]
        mergedFolders?: string[]
        resources?: Resource[]
      }) {
        const space = mock<SpaceResource>({
          driveType: 'project',
          id: '1',
          spaceQuota: { remaining },
          isOwner: () => true,
          getWebDavUrl: () => 'https://localhost/dav/spaces/1'
        })
        const { instance, mocks } = getWrapper({
          spaces: [space],
          conflicts: [mock<Resource>()],
          conflictHandlerResult: resolvedFiles,
          mergedFolders
        })
        unref(mocks.opts.route).name = locationSpacesGeneric.name
        mocks.opts.space.value = space
        mocks.opts.resourcesStore.currentFolder = mock<Resource>({ path: '/', storageId: '1' })
        mocks.opts.resourcesStore.resources = resources
        const showErrorMessageSpy = vi.spyOn(mocks.opts.messageStore, 'showErrorMessage')
        return { instance, mocks, showErrorMessageSpy }
      }
      function uppyFile(name: string, size: number, relativePath?: string) {
        return {
          id: name,
          name,
          type: 'text/plain',
          data: { size, lastModified: 0 } as File,
          meta: { relativePath }
        } as unknown as OcUppyFile
      }

      it('does not block files that are uploaded into a merged folder', async () => {
        const files = [uppyFile('a', 60, '/folder/a'), uppyFile('b', 60, '/folder/b')]
        const { instance, mocks, showErrorMessageSpy } = setup({
          remaining: 100,
          resolvedFiles: files,
          mergedFolders: ['folder']
        })
        await instance.handleUpload(files)
        expect(showErrorMessageSpy).not.toHaveBeenCalled()
        expect(mocks.opts.uppyService.uploadFiles).toHaveBeenCalled()
      })
      it('blocks a folder that is kept as a copy and exceeds the quota', async () => {
        const files = [uppyFile('a', 60, '/folder/a'), uppyFile('b', 60, '/folder/b')]
        const { instance, mocks, showErrorMessageSpy } = setup({
          remaining: 100,
          resolvedFiles: files
        })
        const uppyFileIds = useUppyFileState(mocks, files)
        await instance.handleUpload(files)
        expect(displayOverwriteDialogMock).toHaveBeenCalled()
        expect(showErrorMessageSpy).toHaveBeenCalled()
        expect(uppyFileIds()).toEqual([])
        expect(mocks.opts.uppyService.publish).not.toHaveBeenCalledWith('uploadStarted')
        expect(mocks.opts.uppyService.uploadFiles).not.toHaveBeenCalled()
      })
      it('does not count a skipped file', async () => {
        const skipped = uppyFile('big', 200)
        const small = uppyFile('small', 10)
        const { instance, mocks, showErrorMessageSpy } = setup({
          remaining: 100,
          resolvedFiles: [small]
        })
        await instance.handleUpload([skipped, small])
        expect(showErrorMessageSpy).not.toHaveBeenCalled()
        expect(mocks.opts.uppyService.uploadFiles).toHaveBeenCalled()
      })
      it('uploads if the cached quota is outdated and the fresh quota has enough room', async () => {
        const file = uppyFile('file', 150)
        const { instance, mocks, showErrorMessageSpy } = setup({
          remaining: 100,
          resolvedFiles: [file]
        })
        mocks.opts.clientService.graphAuthenticated.drives.getDrive.mockResolvedValue(
          mock<SpaceResource>({ id: '1', spaceQuota: { remaining: 1000 } })
        )
        await instance.handleUpload([file])
        expect(showErrorMessageSpy).not.toHaveBeenCalled()
        expect(mocks.opts.uppyService.uploadFiles).toHaveBeenCalled()
      })
      it('subtracts the size of a replaced file', async () => {
        const replaced = uppyFile('file', 150)
        const { instance, mocks, showErrorMessageSpy } = setup({
          remaining: 100,
          resolvedFiles: [replaced],
          resources: [mock<Resource>({ name: 'file', size: 100 })]
        })
        await instance.handleUpload([replaced])
        expect(showErrorMessageSpy).not.toHaveBeenCalled()
        expect(mocks.opts.uppyService.uploadFiles).toHaveBeenCalled()
      })
    })
    describe('conflict handling check', () => {
      it('checks for conflicts if check enabled', async () => {
        const { instance } = getWrapper()
        await instance.handleUpload([mock<OcUppyFile>({ name: 'name' })])
        expect(getConflictsMock).toHaveBeenCalled()
      })
      it('does not check for conflicts if check disabled', async () => {
        const { instance } = getWrapper({ conflictHandlingEnabled: false })
        await instance.handleUpload([mock<OcUppyFile>({ name: 'name' })])
        expect(getConflictsMock).not.toHaveBeenCalled()
      })
      it('checks for conflicts before encrypting vault uploads', async () => {
        // getConflicts compares file names against the cleartext resource
        // store, so it has to run before applyVaultEncryption rewrites them to
        // ciphertext. Otherwise every real collision is missed and the
        // existing file is silently overwritten.
        const { instance } = getWrapper()
        vi.mocked(resolveVaultEngine).mockResolvedValueOnce(mock<VaultEngine>())
        const encryptSpy = vi
          .spyOn(instance as any, 'applyVaultEncryption')
          .mockImplementation((...args: unknown[]) => Promise.resolve(args[0]))

        await instance.handleUpload([mock<OcUppyFile>({ name: 'name' })])

        expect(getConflictsMock).toHaveBeenCalled()
        expect(encryptSpy).toHaveBeenCalled()
        expect(getConflictsMock.mock.invocationCallOrder[0]).toBeLessThan(
          encryptSpy.mock.invocationCallOrder[0]
        )
      })
      it('does not start upload if all files were skipped in conflict handling', async () => {
        const file = mock<OcUppyFile>({ id: 'skipped', name: 'name' })
        const { instance, mocks } = getWrapper({ conflicts: [{}], conflictHandlerResult: [] })
        const uppyFileIds = useUppyFileState(mocks, [file])

        await instance.handleUpload([file])
        expect(mocks.opts.uppyService.uploadFiles).not.toHaveBeenCalled()
        expect(mocks.opts.uppyService.clearInputs).toHaveBeenCalled()
        expect(uppyFileIds()).toEqual([])
      })
      it('informs the user if the conflict dialog was closed without an answer', async () => {
        const file = mock<OcUppyFile>({ id: 'dismissed', name: 'name' })
        const { instance, mocks } = getWrapper({ conflicts: [{}] })
        displayOverwriteDialogMock.mockResolvedValue({
          files: [],
          mergedFolders: [],
          dismissed: true
        })
        const showMessageSpy = vi.spyOn(mocks.opts.messageStore, 'showMessage')

        await instance.handleUpload([file])
        expect(showMessageSpy).toHaveBeenCalledWith(expect.objectContaining({ status: 'warning' }))
        expect(mocks.opts.uppyService.uploadFiles).not.toHaveBeenCalled()
      })
      it('does not show a message if all files were skipped in the conflict dialog', async () => {
        const file = mock<OcUppyFile>({ id: 'skipped', name: 'name' })
        const { instance, mocks } = getWrapper({ conflicts: [{}], conflictHandlerResult: [] })
        const showMessageSpy = vi.spyOn(mocks.opts.messageStore, 'showMessage')

        await instance.handleUpload([file])
        expect(showMessageSpy).not.toHaveBeenCalled()
      })
      it('keeps the batch out of uppy while the conflict dialog is open', async () => {
        const conflictFile = mock<OcUppyFile>({ id: 'conflict', name: 'one.txt' })
        const freshFile = mock<OcUppyFile>({ id: 'fresh', name: 'fresh.txt' })
        const otherBatchFile = mock<OcUppyFile>({ id: 'other', name: 'other.txt' })
        const { instance, mocks } = getWrapper({
          conflicts: [{}],
          conflictHandlerResult: [conflictFile, freshFile]
        })
        vi.spyOn(instance, 'prepareFiles').mockReturnValue([conflictFile, freshFile])
        const uppyFileIds = useUppyFileState(mocks, [conflictFile, freshFile, otherBatchFile])
        const { releaseHeldBackFiles } = mocks.opts.uppyService
        let idsWhileDialogOpen: string[]
        displayOverwriteDialogMock.mockImplementation(() => {
          idsWhileDialogOpen = uppyFileIds()
          expect(releaseHeldBackFiles).not.toHaveBeenCalled()
          return Promise.resolve({ files: [conflictFile, freshFile], mergedFolders: [] })
        })

        await instance.handleUpload([conflictFile, freshFile])
        expect(mocks.opts.uppyService.holdBackFiles).toHaveBeenCalledWith([conflictFile, freshFile])
        expect(idsWhileDialogOpen).toEqual(['other'])
        expect(releaseHeldBackFiles).toHaveBeenCalledWith([conflictFile, freshFile])
        expect(uppyFileIds()).toEqual(['other', 'conflict', 'fresh'])
        expect(mocks.opts.uppyService.uploadFiles).toHaveBeenCalled()
      })
      it('does not re-add skipped files to uppy and uploads the remaining ones', async () => {
        const skippedFile = mock<OcUppyFile>({ id: 'skipped', name: 'one.txt' })
        const freshFile = mock<OcUppyFile>({ id: 'fresh', name: 'fresh.txt' })
        const { instance, mocks } = getWrapper({
          conflicts: [{}],
          conflictHandlerResult: [freshFile]
        })
        vi.spyOn(instance, 'prepareFiles').mockReturnValue([skippedFile, freshFile])
        const uppyFileIds = useUppyFileState(mocks, [skippedFile, freshFile])

        await instance.handleUpload([skippedFile, freshFile])
        expect(uppyFileIds()).toEqual(['fresh'])
        expect(mocks.opts.uppyService.uploadFiles).toHaveBeenCalled()
      })
      it('sets the result of the conflict handler as uppy file state', async () => {
        const files = [mock<OcUppyFile>({ id: '1' }), mock<OcUppyFile>({ id: '2' })]
        const renamedFile = mock<OcUppyFile>({ id: '1', name: 'renamed' })
        const { instance, mocks } = getWrapper({
          conflicts: [{}],
          conflictHandlerResult: [renamedFile]
        })
        vi.spyOn(instance, 'prepareFiles').mockReturnValue(files)
        useUppyFileState(mocks, files)
        await instance.handleUpload(files)

        expect(mocks.uppy.getState().files).toEqual({ '1': renamedFile })
      })
    })
    describe('vault name length check', () => {
      const maxNameBytes = 10

      it('removes files whose name or folder names are too long and uploads the rest', async () => {
        const { instance, mocks } = getWrapper()
        vi.mocked(getVaultNameMaxBytes).mockReturnValueOnce(maxNameBytes)
        const fine = mock<OcUppyFile>({ id: 'fine', name: 'ok.txt', meta: { relativeFolder: '' } })
        const longName = mock<OcUppyFile>({
          id: 'longName',
          name: 'x'.repeat(maxNameBytes + 1),
          meta: { relativeFolder: '' }
        })
        const longFolder = mock<OcUppyFile>({
          id: 'longFolder',
          name: 'ok.txt',
          meta: { relativeFolder: `/${'y'.repeat(maxNameBytes + 1)}` }
        })
        vi.spyOn(instance, 'prepareFiles').mockReturnValue([fine, longName, longFolder])
        const uppyFileIds = useUppyFileState(mocks, [fine, longName, longFolder])

        await instance.handleUpload([fine, longName, longFolder])

        expect(uppyFileIds()).toEqual(['fine'])
        expect(mocks.opts.messageStore.showErrorMessage).toHaveBeenCalled()
        expect(mocks.opts.uppyService.uploadFiles).toHaveBeenCalled()
      })
      it('re-checks names after conflict handling renamed them', async () => {
        const original = mock<OcUppyFile>({
          id: 'conflict',
          name: 'x'.repeat(maxNameBytes),
          meta: { relativeFolder: '' }
        })
        const keptBoth = mock<OcUppyFile>({
          id: 'conflict',
          name: `${'x'.repeat(maxNameBytes)} (1)`,
          meta: { relativeFolder: '' }
        })
        const { instance, mocks } = getWrapper({
          conflicts: [{}],
          conflictHandlerResult: [keptBoth]
        })
        vi.mocked(getVaultNameMaxBytes)
          .mockReturnValueOnce(maxNameBytes)
          .mockReturnValueOnce(maxNameBytes)
        vi.spyOn(instance, 'prepareFiles').mockReturnValue([original])
        vi.spyOn(instance, 'isCurrentFolder').mockReturnValue(true)
        const uppyFileIds = useUppyFileState(mocks, [original])

        await instance.handleUpload([original])

        expect(mocks.opts.messageStore.showErrorMessage).toHaveBeenCalled()
        expect(uppyFileIds()).toEqual([])
        expect(mocks.opts.uppyService.uploadFiles).not.toHaveBeenCalled()
      })
      it('counts bytes, not characters', async () => {
        const { instance, mocks } = getWrapper()
        vi.mocked(getVaultNameMaxBytes).mockReturnValueOnce(maxNameBytes)
        const file = mock<OcUppyFile>({
          id: 'umlauts',
          name: 'ä'.repeat(6),
          meta: { relativeFolder: '' }
        })
        vi.spyOn(instance, 'prepareFiles').mockReturnValue([file])

        await instance.handleUpload([file])

        expect(mocks.opts.messageStore.showErrorMessage).toHaveBeenCalled()
        expect(mocks.opts.uppyService.uploadFiles).not.toHaveBeenCalled()
      })
      it('does not start the upload if all files were removed', async () => {
        const { instance, mocks } = getWrapper()
        vi.mocked(getVaultNameMaxBytes).mockReturnValueOnce(maxNameBytes)
        const file = mock<OcUppyFile>({
          name: 'x'.repeat(maxNameBytes + 1),
          meta: { relativeFolder: '' }
        })
        vi.spyOn(instance, 'prepareFiles').mockReturnValue([file])

        await instance.handleUpload([file])

        expect(mocks.opts.uppyService.clearInputs).toHaveBeenCalled()
        expect(mocks.opts.uppyService.uploadFiles).not.toHaveBeenCalled()
      })
      it('lists only the first name in the error message', async () => {
        const { instance, mocks } = getWrapper()
        vi.mocked(getVaultNameMaxBytes).mockReturnValueOnce(maxNameBytes)
        const files = ['a', 'b', 'c', 'd', 'e'].map((char) =>
          mock<OcUppyFile>({
            id: char,
            name: char.repeat(maxNameBytes + 1),
            meta: { relativeFolder: '' }
          })
        )
        vi.spyOn(instance, 'prepareFiles').mockReturnValue(files)

        await instance.handleUpload(files)

        expect(mocks.opts.language.$ngettext).toHaveBeenCalledWith(
          '»%{name}« and %{count} more could not be uploaded.',
          expect.any(String),
          4,
          { name: 'a'.repeat(maxNameBytes + 1), count: '4' }
        )
      })
      it('does not check names outside of vaults', async () => {
        const { instance, mocks } = getWrapper()
        vi.mocked(getVaultNameMaxBytes).mockReturnValueOnce(undefined)
        const file = mock<OcUppyFile>({
          id: 'long',
          name: 'x'.repeat(200),
          meta: { relativeFolder: '' }
        })
        vi.spyOn(instance, 'prepareFiles').mockReturnValue([file])
        const uppyFileIds = useUppyFileState(mocks, [file])

        await instance.handleUpload([file])

        expect(mocks.opts.messageStore.showErrorMessage).not.toHaveBeenCalled()
        expect(uppyFileIds()).toEqual(['long'])
        expect(mocks.opts.uppyService.uploadFiles).toHaveBeenCalled()
      })
    })
    describe('upload target', () => {
      function setup({
        space = {},
        children = [] as Resource[],
        withTargetSpace = true,
        folder = mock<Resource>({ id: 'target-folder', path: '/target folder' })
      }: {
        folder?: Resource
        space?: Partial<SpaceResource>
        children?: Resource[]
        withTargetSpace?: boolean
      } = {}) {
        const targetSpace = mock<SpaceResource>({
          id: 'target-space',
          name: 'Target',
          driveAlias: 'project/target',
          driveType: 'project',
          spaceQuota: { remaining: 100 },
          isOwner: () => true,
          getWebDavUrl: ({ path }: { path: string }) => `https://dav/target-space${path}`,
          getDriveAliasAndItem: ({ path }: Resource) => `project/target${path}`,
          ...space
        })
        const targetFolder = folder
        const { instance, mocks } = getWrapper({
          spaces: [targetSpace],
          uploadTargets: {
            'upload-1': { ...(withTargetSpace && { space: targetSpace }), folder: targetFolder }
          }
        })
        mocks.uppy.getPlugin.mockReturnValue(mock<UppyPlugin>())
        mocks.opts.clientService.webdav.listFiles.mockResolvedValue(
          mock<ListFilesResult>({ children })
        )
        unref(mocks.opts.route).name = 'files-common-favorites'
        const showErrorMessageSpy = vi.spyOn(mocks.opts.messageStore, 'showErrorMessage')
        return { instance, mocks, targetSpace, targetFolder, showErrorMessageSpy }
      }
      function targetFile(name: string, { size = 1, relativePath = '' } = {}) {
        return {
          id: name,
          name,
          type: 'text/plain',
          data: { size, lastModified: 0 } as File,
          meta: { uploadId: 'upload-1', relativePath }
        } as unknown as OcUppyFile
      }
      function uploadedFiles(mocks: ReturnType<typeof getWrapper>['mocks']) {
        return mocks.opts.uppyService.publish.mock.calls
          .filter(([topic]) => topic === 'addedForUpload')
          .flatMap(([, files]) => files as OcUppyFile[])
      }

      it('uploads into the target space and folder', async () => {
        const { instance, mocks } = setup()

        await instance.handleUpload([targetFile('a.txt')])

        const [file] = uploadedFiles(mocks)
        expect(file.tus.endpoint).toBe('https://dav/target-space/target%20folder')
        expect(file.meta).toMatchObject({
          spaceId: 'target-space',
          currentFolder: '/target folder',
          currentFolderId: 'target-folder'
        })
        expect(mocks.opts.uppyService.uploadFiles).toHaveBeenCalled()
        expect(mocks.opts.uppyService.removeUploadTarget).toHaveBeenCalledWith('upload-1')
      })
      it('falls back to the current space for a target without a space', async () => {
        const { instance, mocks } = setup({ withTargetSpace: false })

        await instance.handleUpload([targetFile('a.txt')])

        const [file] = uploadedFiles(mocks)
        expect(file.meta.spaceId).toBe(unref(mocks.opts.space).id)
        expect(file.meta.currentFolder).toBe('/target folder')
      })
      it.each([
        {
          space: { driveType: 'project' },
          guest: false,
          route: { routeName: 'files-spaces-generic', routeShareId: '' }
        },
        {
          space: { driveType: 'share', id: 'share-id' },
          guest: false,
          route: { routeName: 'files-spaces-generic', routeShareId: 'share-id' }
        },
        {
          space: { driveType: 'share', id: 'share-id' },
          guest: true,
          route: { routeName: 'files-guest-link', routeShareId: 'share-id' }
        },
        {
          space: { driveType: 'public' },
          guest: false,
          route: { routeName: 'files-public-link', routeShareId: '' }
        }
      ])(
        'links the upload info to the target folder in a $space.driveType space (guest: $guest)',
        ({ space, guest, route }) => {
          const { instance, mocks } = setup({ space })
          mocks.opts.authStore.guestContextReady = guest
          mocks.opts.authStore.userContextReady = !guest

          const [file] = instance.prepareFiles(
            [targetFile('a.txt')],
            instance.getUploadTarget('upload-1')
          )

          expect(file.meta).toMatchObject({
            ...route,
            routeDriveAliasAndItem: 'project/target/target folder'
          })
        }
      )
      it('creates the folders of a folder upload in the target folder', async () => {
        const { instance, mocks, targetSpace } = setup()
        mocks.opts.clientService.webdav.createFolder.mockResolvedValue(mock<Resource>())

        await instance.handleUpload([targetFile('a.txt', { relativePath: '/dir/a.txt' })])

        expect(mocks.opts.clientService.webdav.createFolder).toHaveBeenCalledWith(targetSpace, {
          path: '/target folder/dir',
          fetchFolder: true
        })
      })
      it('checks for conflicts against the contents of the target folder', async () => {
        const children = [mock<Resource>({ name: 'a.txt' })]
        const { instance, mocks, targetSpace } = setup({ children })

        await instance.handleUpload([targetFile('a.txt')])

        expect(mocks.opts.clientService.webdav.listFiles).toHaveBeenCalledWith(targetSpace, {
          path: '/target folder'
        })
        expect(UploadResourceConflict).toHaveBeenCalledWith(
          { resources: children },
          expect.anything()
        )
        expect(getConflictsMock).toHaveBeenCalled()
      })
      it('checks for conflicts against the loaded resources if the target is the current folder', async () => {
        const { instance, mocks } = getWrapper({
          uploadTargets: { 'upload-1': { folder: mock<Resource>({ path: '/' }) } }
        })

        await instance.handleUpload([targetFile('a.txt')])

        expect(mocks.opts.clientService.webdav.listFiles).not.toHaveBeenCalled()
        expect(UploadResourceConflict).toHaveBeenCalledWith(
          mocks.opts.resourcesStore,
          expect.anything()
        )
      })
      it('loads the target folder if it has the current path in another space', async () => {
        const { instance, mocks, targetSpace } = setup({
          folder: mock<Resource>({ id: 'root', path: '/' })
        })

        await instance.handleUpload([targetFile('a.txt')])

        expect(mocks.opts.clientService.webdav.listFiles).toHaveBeenCalledWith(targetSpace, {
          path: '/'
        })
        const [file] = uploadedFiles(mocks)
        expect(file.meta).toMatchObject({
          routeName: 'files-spaces-generic',
          routeDriveAliasAndItem: 'project/target/'
        })
      })
      it('does not upload if the target folder cannot be loaded', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const { instance, mocks, showErrorMessageSpy } = setup()
        mocks.opts.clientService.webdav.listFiles.mockRejectedValue(new Error('not found'))

        await instance.handleUpload([targetFile('a.txt')])

        expect(showErrorMessageSpy).toHaveBeenCalled()
        expect(mocks.opts.uppyService.uploadFiles).not.toHaveBeenCalled()
        expect(mocks.opts.uppyService.removeUploadTarget).toHaveBeenCalledWith('upload-1')
      })
      it('does not continue if all uploads were cancelled while loading the target folder', async () => {
        const { instance, mocks } = setup()
        mocks.opts.clientService.webdav.listFiles.mockImplementation(() => {
          const [, onCancel] = mocks.uppy.on.mock.calls.find(([event]) => event === 'cancel-all')
          ;(onCancel as () => void)()
          return Promise.resolve(mock<ListFilesResult>({ children: [] }))
        })

        await instance.handleUpload([targetFile('a.txt')])

        expect(getConflictsMock).not.toHaveBeenCalled()
        expect(mocks.opts.uppyService.uploadFiles).not.toHaveBeenCalled()
      })
      it('checks the quota of the target space outside of a folder view', async () => {
        const { instance, mocks, showErrorMessageSpy } = setup()

        await instance.handleUpload([targetFile('big.txt', { size: 150 })])

        expect(showErrorMessageSpy).toHaveBeenCalled()
        expect(mocks.opts.uppyService.uploadFiles).not.toHaveBeenCalled()
      })
      it('subtracts the size of a replaced file in the target folder from the upload size', async () => {
        const { instance, mocks, showErrorMessageSpy } = setup({
          children: [mock<Resource>({ name: 'big.txt', size: 100 })]
        })
        getConflictsMock.mockReturnValue([{}])
        displayOverwriteDialogMock.mockImplementation((files: OcUppyFile[]) =>
          Promise.resolve({ files, mergedFolders: [] })
        )

        await instance.handleUpload([targetFile('big.txt', { size: 150 })])

        expect(showErrorMessageSpy).not.toHaveBeenCalled()
        expect(mocks.opts.uppyService.uploadFiles).toHaveBeenCalled()
      })
      it('resolves the vault engine for the target folder', async () => {
        const { instance, mocks, targetSpace } = setup()

        await instance.handleUpload([targetFile('a.txt')])

        expect(resolveVaultEngine).toHaveBeenCalledWith(
          mocks.opts.extensionRegistry,
          targetSpace,
          '/target folder'
        )
      })
      it('only reports the locked vault if names are too long for it', async () => {
        const { instance, mocks, showErrorMessageSpy } = setup()
        vi.mocked(getVaultClaim).mockReturnValueOnce(mock<VaultClaim>())
        vi.mocked(getVaultNameMaxBytes).mockReturnValueOnce(10)

        await instance.handleUpload([targetFile('x'.repeat(11)), targetFile('ok.txt')])

        expect(showErrorMessageSpy).toHaveBeenCalledOnce()
        expect(mocks.opts.clientService.webdav.listFiles).not.toHaveBeenCalled()
        expect(mocks.opts.uppyService.uploadFiles).not.toHaveBeenCalled()
      })
      it('does not upload into a locked vault', async () => {
        const { instance, mocks, showErrorMessageSpy } = setup()
        vi.mocked(getVaultClaim).mockReturnValueOnce(mock<VaultClaim>())

        await instance.handleUpload([targetFile('a.txt')])

        expect(showErrorMessageSpy).toHaveBeenCalled()
        expect(mocks.opts.clientService.webdav.listFiles).not.toHaveBeenCalled()
        expect(mocks.opts.uppyService.uploadFiles).not.toHaveBeenCalled()
      })
    })
    describe('create directory tree', () => {
      it('creates the directly tree if enabled', async () => {
        const { instance } = getWrapper()
        const createDirectoryTreeSpy = vi.spyOn(instance, 'createDirectoryTree')
        await instance.handleUpload([mock<OcUppyFile>({ name: 'name' })])
        expect(createDirectoryTreeSpy).toHaveBeenCalled()
      })
      it('does not create the directly tree if disabled', async () => {
        const { instance } = getWrapper({ directoryTreeCreateEnabled: false })
        const createDirectoryTreeSpy = vi.spyOn(instance, 'createDirectoryTree')
        await instance.handleUpload([mock<OcUppyFile>({ name: 'name' })])
        expect(createDirectoryTreeSpy).not.toHaveBeenCalled()
      })
      it('does not upload directory dummy files when directory tree creation is disabled', async () => {
        const { instance, mocks } = getWrapper({ directoryTreeCreateEnabled: false })
        const directoryFile = mock<OcUppyFile>({ id: 'dir-1', name: 'emptyDir', type: 'directory' })
        const regularFile = mock<OcUppyFile>({ id: 'file-1', name: 'file.txt' })
        const uppyFileIds = useUppyFileState(mocks, [directoryFile, regularFile])
        await instance.handleUpload([directoryFile, regularFile])
        expect(uppyFileIds()).toEqual(['file-1'])
        expect(mocks.opts.uppyService.uploadFiles).toHaveBeenCalled()
      })
    })
  })
})

function useUppyFileState(
  { uppy, opts }: ReturnType<typeof getWrapper>['mocks'],
  files: OcUppyFile[]
) {
  let state = { files: Object.fromEntries(files.map((file) => [file.id, file])) }
  uppy.getState.mockImplementation(() => state as State<OcUppyMeta, OcUppyBody>)
  uppy.setState.mockImplementation((patch) => {
    state = { ...state, ...patch }
  })
  vi.mocked(opts.uppyService.holdBackFiles).mockImplementation((heldBackFiles) => {
    state = {
      ...state,
      files: omit(
        state.files,
        heldBackFiles.map(({ id }) => id)
      )
    }
  })
  return () => Object.keys(state.files)
}

const getWrapper = ({
  conflictHandlingEnabled = true,
  directoryTreeCreateEnabled = true,
  quotaCheckEnabled = true,
  conflicts = [],
  conflictHandlerResult = [],
  mergedFolders = [] as string[],
  spaces = [],
  resources = [mock<Resource>()],
  uploadTargets = {} as Record<string, Partial<UploadTarget>>
} = {}) => {
  getConflictsMock = vi.fn(() => conflicts)
  displayOverwriteDialogMock = vi
    .fn()
    .mockResolvedValue({ files: conflictHandlerResult, mergedFolders })

  const route = mock<RouteLocationNormalizedLoaded>()
  route.params.driveAliasAndItem = '1'
  route.query.shareId = '1'

  const uppy = mockDeep<Uppy<OcUppyMeta, OcUppyBody>>()
  uppy.getState.mockReturnValue(mock<State<OcUppyMeta, OcUppyBody>>({ files: {} }))

  createTestingPinia({
    initialState: {
      spaces: { spaces },
      resources: { currentFolder: mock<Resource>({ path: '/' }), resources }
    }
  })

  const uppyService = mock<UppyService>()
  uppyService.getUploadTarget.mockImplementation((uploadId) => uploadTargets[uploadId])

  const clientService = mockDeep<ClientService>()
  // the fresh quota equals the cached one by default
  clientService.graphAuthenticated.drives.getDrive.mockImplementation((id) =>
    Promise.resolve(spaces.find((space: SpaceResource) => space.id === id))
  )

  const opts = {
    clientService,
    language: mock<Language>({ current: 'en' }),
    route: computed(() => route),
    authStore: useAuthStore(),
    userStore: useUserStore(),
    messageStore: useMessages(),
    spacesStore: useSpacesStore(),
    resourcesStore: useResourcesStore(),
    extensionRegistry: useExtensionRegistry(),
    space: ref(mock<SpaceResource>()),
    uppyService,
    conflictHandlingEnabled,
    directoryTreeCreateEnabled,
    quotaCheckEnabled
  }

  const mocks = { uppy, opts }
  const instance = new HandleUpload(uppy, opts)
  return { instance, mocks }
}

function uploadTarget(mocks: ReturnType<typeof getWrapper>['mocks'], folder: Resource) {
  return { space: unref(mocks.opts.space), folder }
}
