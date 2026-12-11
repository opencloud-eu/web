import Uppy, { BasePlugin } from '@uppy/core'
import { Language } from 'vue3-gettext'
import { Ref, unref } from 'vue'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import { Resource, SpaceResource, basename, dirname, urlJoin } from '@opencloud-eu/web-client'
import { getResourcesByName, UploadResourceConflict } from './helpers/resource'
import {
  AuthStore,
  ExtensionRegistry,
  VaultEngine,
  MessageStore,
  ResourcesStore,
  SpacesStore,
  UserStore,
  createFileRouteOptions,
  formatFileSize,
  OcUppyFile,
  OcUppyMeta,
  OcUppyBody,
  resolveVaultEngine,
  encryptVaultPath,
  getVaultClaim,
  getVaultNameMaxBytes,
  getTextByteSize,
  getUploadMtime,
  getSpaceDisplayName,
  locationGuestLink,
  locationPublicLink,
  streamToBlob,
  TUS_ALLOWED_META_FIELDS,
  UploadTarget
} from '@opencloud-eu/web-pkg'
import { locationSpacesGeneric, UppyService } from '@opencloud-eu/web-pkg'
import {
  isPersonalSpaceResource,
  isPublicSpaceResource,
  isShareSpaceResource
} from '@opencloud-eu/web-client'
import { ClientService, queryItemAsString } from '@opencloud-eu/web-pkg'
import { PluginOpts } from '@uppy/core'
import { keyBy } from 'lodash-es'
import PQueue from 'p-queue'

// same as the uppy upload limit in uppyService
const FOLDER_CREATION_CONCURRENCY = 5

const TUS_META_FIELDS_WITHOUT_MTIME = TUS_ALLOWED_META_FIELDS.filter((field) => field !== 'mtime')

function isQuotaExceeded(spaceQuota: SpaceResource['spaceQuota'], uploadSize: number) {
  return typeof spaceQuota?.remaining === 'number' && spaceQuota.remaining < uploadSize
}

export interface HandleUploadOptions {
  clientService: ClientService
  language: Language
  route: Ref<RouteLocationNormalizedLoaded>
  authStore: AuthStore
  userStore: UserStore
  messageStore: MessageStore
  spacesStore: SpacesStore
  resourcesStore: ResourcesStore
  extensionRegistry: ExtensionRegistry
  uppyService: UppyService
  id?: string
  space?: Ref<SpaceResource>
  quotaCheckEnabled?: boolean
  directoryTreeCreateEnabled?: boolean
  conflictHandlingEnabled?: boolean
}

/**
 * Plugin to handle the file upload with uppy. The process goes through the following steps:
 *
 * 1. convert input files to uppy resources
 * 2. handle potential naming conflicts
 * 3. check quota if spaces are enabled
 * 4. create directory tree if needed
 * 5. start upload
 *
 * Files go into the target set via `uppyService.setUploadTarget`, or into the current folder.
 */
export class HandleUpload extends BasePlugin<PluginOpts, OcUppyMeta, OcUppyBody> {
  clientService: ClientService
  language: Language
  route: Ref<RouteLocationNormalizedLoaded>
  space: Ref<SpaceResource>
  authStore: AuthStore
  userStore: UserStore
  messageStore: MessageStore
  spacesStore: SpacesStore
  resourcesStore: ResourcesStore
  extensionRegistry: ExtensionRegistry
  uppyService: UppyService
  quotaCheckEnabled: boolean
  directoryTreeCreateEnabled: boolean
  conflictHandlingEnabled: boolean

  constructor(uppy: Uppy<OcUppyMeta, OcUppyBody>, opts: HandleUploadOptions) {
    super(uppy, opts)
    this.id = opts.id || 'HandleUpload'
    this.type = 'modifier'
    this.uppy = uppy

    this.clientService = opts.clientService
    this.language = opts.language
    this.route = opts.route
    this.space = opts.space
    this.authStore = opts.authStore
    this.userStore = opts.userStore
    this.messageStore = opts.messageStore
    this.spacesStore = opts.spacesStore
    this.resourcesStore = opts.resourcesStore
    this.extensionRegistry = opts.extensionRegistry
    this.uppyService = opts.uppyService

    this.quotaCheckEnabled = opts.quotaCheckEnabled ?? true
    this.directoryTreeCreateEnabled = opts.directoryTreeCreateEnabled ?? true
    this.conflictHandlingEnabled = opts.conflictHandlingEnabled ?? true

    this.handleUpload = this.handleUpload.bind(this)
  }

  getUploadPluginName() {
    return this.uppy.getPlugin('Tus') ? 'tus' : 'xhrUpload'
  }

  getUploadTarget(uploadId: string): UploadTarget {
    const target = uploadId ? this.uppyService.getUploadTarget(uploadId) : undefined
    return {
      space: target?.space || unref(this.space),
      folder: target?.folder || this.resourcesStore.currentFolder
    }
  }

  /**
   * Sets the upload endpoint of the given file. Must be called after its meta has been set.
   */
  private setUploadEndpoint(file: OcUppyFile, endpoint: string) {
    file[this.getUploadPluginName()] = {
      endpoint,
      // tus sends all allowed meta fields, absent ones as "undefined"
      ...(file.meta.mtime === undefined && {
        allowedMetaFields: TUS_META_FIELDS_WITHOUT_MTIME
      })
    }
  }

  /**
   * Existing resources in the target folder, to check for conflicts and replaced files.
   * The current folder's are loaded already.
   */
  async loadTargetFolderContents(target: UploadTarget): Promise<Pick<ResourcesStore, 'resources'>> {
    if (this.isCurrentFolder(target)) {
      return this.resourcesStore
    }
    const { space, folder } = target
    const { children } = await this.clientService.webdav.listFiles(space, { path: folder.path })
    return { resources: children }
  }

  isCurrentFolder({ space, folder }: UploadTarget): boolean {
    const currentFolder = this.resourcesStore.currentFolder
    if (!folder || !currentFolder) {
      return false
    }
    // resources of shares from the same space share a storage id, so the space has to match
    return space?.id === unref(this.space)?.id && folder.path === currentFolder.path
  }

  /**
   * Route data for the links to the target folder in the upload info. Uploads into the
   * current folder take it from the current route.
   */
  getTargetRouteMeta(
    target: UploadTarget
  ): Pick<OcUppyMeta, 'routeName' | 'routeDriveAliasAndItem' | 'routeShareId'> {
    if (this.isCurrentFolder(target)) {
      const { name, params, query } = unref(this.route)
      return {
        routeName: name as string,
        routeDriveAliasAndItem: queryItemAsString(params?.driveAliasAndItem) || '',
        routeShareId: queryItemAsString(query?.shareId) || ''
      }
    }

    const { space, folder } = target
    let routeName = locationSpacesGeneric.name as string
    if (isPublicSpaceResource(space)) {
      routeName = locationPublicLink.name as string
    } else if (this.authStore.isGuestContext) {
      routeName = locationGuestLink.name as string
    }
    const { params, query } = createFileRouteOptions(space, { path: folder.path })
    return {
      routeName,
      routeDriveAliasAndItem: queryItemAsString(params.driveAliasAndItem),
      routeShareId: queryItemAsString(query.shareId) || ''
    }
  }

  /**
   * Converts the input files to UppyResources
   */
  prepareFiles(files: OcUppyFile[], target: UploadTarget): OcUppyFile[] {
    const filesToUpload: Record<string, OcUppyFile> = {}

    if (!this.resourcesStore.currentFolder && unref(this.route)?.params?.token) {
      // public file drop
      const publicLinkToken = queryItemAsString(unref(this.route).params.token)
      const baseEndpoint = urlJoin(
        this.clientService.webdav.getPublicFileUrl(unref(this.space), publicLinkToken),
        { trailingSlash: true }
      )

      for (const file of files) {
        let endpoint = baseEndpoint
        if (!this.uppy.getPlugin('Tus')) {
          endpoint = urlJoin(baseEndpoint, encodeURIComponent(file.name))
        }

        const mtime = getUploadMtime(file.data)
        file.meta = {
          ...file.meta,
          name: file.name,
          // without mtime, the server uses the upload time
          ...(mtime !== undefined && { mtime }),
          tusEndpoint: endpoint,
          uploadId: crypto.randomUUID(),
          isFolder: file.type === 'directory'
        }
        this.setUploadEndpoint(file, endpoint)

        filesToUpload[file.id] = file
      }
      return Object.values(filesToUpload)
    }
    const { space, folder } = target
    const { id: currentFolderId, path: currentFolderPath } = folder
    const routeMeta = this.getTargetRouteMeta(target)
    const topLevelFolderIds: Record<string, string> = {}

    for (const file of files) {
      const relativeFilePath = file.meta.relativePath
      // Directory without filename
      const directory =
        !relativeFilePath || dirname(relativeFilePath) === '.' ? '' : dirname(relativeFilePath)

      let topLevelFolderId: string
      if (relativeFilePath) {
        const topLevelDirectory = relativeFilePath.split('/').filter(Boolean)[0]
        if (!topLevelFolderIds[topLevelDirectory]) {
          topLevelFolderIds[topLevelDirectory] = crypto.randomUUID()
        }
        topLevelFolderId = topLevelFolderIds[topLevelDirectory]
      }

      const webDavUrl = space.getWebDavUrl({
        path: currentFolderPath.split('/').map(encodeURIComponent).join('/')
      })

      let endpoint = urlJoin(webDavUrl, directory.split('/').map(encodeURIComponent).join('/'))
      if (!this.uppy.getPlugin('Tus')) {
        endpoint = urlJoin(endpoint, encodeURIComponent(file.name))
      }

      const mtime = getUploadMtime(file.data)
      file.meta = {
        ...file.meta,
        // file data
        name: file.name,
        // without mtime, the server uses the upload time
        ...(mtime !== undefined && { mtime }),
        isFolder: file.type === 'directory',
        // current path & space
        spaceId: space.id,
        spaceName: space.name,
        driveAlias: space.driveAlias,
        driveType: space.driveType,
        currentFolder: currentFolderPath,
        currentFolderId,
        // upload data
        uppyId: this.uppyService.generateUploadId(file),
        relativeFolder: directory,
        tusEndpoint: endpoint,
        uploadId: crypto.randomUUID(),
        topLevelFolderId,
        ...routeMeta
      }

      this.setUploadEndpoint(file, endpoint)

      if (file.type === 'directory') {
        // folder files need their name appended to the relative folder
        // so they can be created correctly. otherwise, only the parent directories
        // would be created (because that's the behavior with files).
        file.meta.relativeFolder = urlJoin(file.meta.relativeFolder, file.name)
      }

      filesToUpload[file.id] = file
    }

    return Object.values(filesToUpload)
  }

  async checkQuotaExceeded(
    filesToUpload: OcUppyFile[],
    mergedFolders: string[] = [],
    existingResources: Resource[] = this.resourcesStore.resources
  ): Promise<boolean> {
    const resourcesByName = getResourcesByName(existingResources)

    const uploadSizeSpaceMapping = filesToUpload.reduce((acc, uppyFile) => {
      // folder dummies have no size and would turn the summed upload size into NaN
      if (uppyFile.type === 'directory') {
        return acc
      }

      // existing file sizes in merged folders are unknown, the server enforces the quota there
      if (mergedFolders.some((folder) => uppyFile.meta.relativeFolder.split('/')[1] === folder)) {
        return acc
      }

      const targetUploadSpace = this.spacesStore.spaces.find(
        ({ id }) => id === uppyFile.meta.spaceId
      )
      if (
        !targetUploadSpace ||
        isPublicSpaceResource(targetUploadSpace) ||
        isShareSpaceResource(targetUploadSpace) ||
        (isPersonalSpaceResource(targetUploadSpace) &&
          !targetUploadSpace.isOwner(this.userStore.user))
      ) {
        return acc
      }

      const existingFile = uppyFile.meta.relativeFolder
        ? undefined
        : resourcesByName.get(uppyFile.name)
      const existingFileSize = existingFile ? Number(existingFile.size) : 0
      // remote files may have an unknown size, which would turn the sum into NaN
      const uploadSize = (uppyFile.data.size || 0) - existingFileSize

      const matchingMappingRecord = acc.find(
        (mappingRecord) => mappingRecord.space.id === targetUploadSpace.id
      )

      if (!matchingMappingRecord) {
        acc.push({
          space: targetUploadSpace,
          uploadSize
        })
        return acc
      }

      matchingMappingRecord.uploadSize += uploadSize

      return acc
    }, [])

    const exceededRecords = uploadSizeSpaceMapping.filter(({ space, uploadSize }) =>
      isQuotaExceeded(space.spaceQuota, uploadSize)
    )
    if (!exceededRecords.length) {
      return false
    }

    // the cached quota is outdated if it has been raised or space has been freed elsewhere
    const refreshedRecords = await Promise.all(
      exceededRecords.map(async (record) => ({
        ...record,
        spaceQuota: await this.loadSpaceQuota(record.space)
      }))
    )
    const stillExceededRecords = refreshedRecords.filter(({ spaceQuota, uploadSize }) =>
      isQuotaExceeded(spaceQuota, uploadSize)
    )

    const { $gettext } = this.language
    stillExceededRecords.forEach(({ space, spaceQuota, uploadSize }) => {
      const params = {
        spaceName: getSpaceDisplayName(space, $gettext),
        uploadSize: formatFileSize(uploadSize, this.language.current),
        remaining: formatFileSize(Math.max(spaceQuota.remaining, 0), this.language.current),
        total: formatFileSize(spaceQuota.total, this.language.current)
      }

      this.messageStore.showErrorMessage({
        title: $gettext('Not enough space'),
        // a total of 0 means no quota limit, the remaining space is the free disk space then
        desc: spaceQuota.total
          ? $gettext(
              'The upload needs %{uploadSize}, but only %{remaining} of %{total} are left in »%{spaceName}«. Free up space or upload fewer files.',
              params
            )
          : $gettext(
              'The upload needs %{uploadSize}, but only %{remaining} are left in »%{spaceName}«. Free up space or upload fewer files.',
              params
            )
      })
    })

    return stillExceededRecords.length > 0
  }

  /**
   * Fetches the current quota of the given space and updates it in the store.
   * Falls back to the cached quota if the request fails.
   */
  async loadSpaceQuota(space: SpaceResource): Promise<SpaceResource['spaceQuota']> {
    try {
      const { spaceQuota } = await this.clientService.graphAuthenticated.drives.getDrive(space.id)
      this.spacesStore.updateSpaceField({ id: space.id, field: 'spaceQuota', value: spaceQuota })
      return spaceQuota
    } catch (e) {
      console.error(e)
      return space.spaceQuota
    }
  }

  /**
   * Filters out files whose name or folder names are too long
   * for the vault they get uploaded into, since their encrypted names would be
   * rejected by the server.
   */
  removeVaultNamesTooLong(
    filesToUpload: OcUppyFile[],
    { space, folder }: UploadTarget
  ): OcUppyFile[] {
    const maxNameBytes = getVaultNameMaxBytes(this.extensionRegistry, space, folder?.path)
    if (!maxNameBytes) {
      return filesToUpload
    }

    const namesTooLong = new Set<string>()
    const filesTooLong = new Set<OcUppyFile>()
    for (const file of filesToUpload) {
      const segments = urlJoin(file.meta.relativeFolder || '', file.name)
        .split('/')
        .filter(Boolean)
      const tooLong = segments.filter((segment) => getTextByteSize(segment) > maxNameBytes)
      if (tooLong.length) {
        tooLong.forEach((segment) => namesTooLong.add(segment))
        filesTooLong.add(file)
      }
    }
    if (!filesTooLong.size) {
      return filesToUpload
    }

    const { $gettext, $ngettext } = this.language
    const [shownName] = namesTooLong
    const hiddenCount = namesTooLong.size - 1
    this.messageStore.showErrorMessage({
      title: $ngettext(
        'Name too long for an encrypted folder',
        'Names too long for an encrypted folder',
        namesTooLong.size
      ),
      desc: hiddenCount
        ? $ngettext(
            '»%{name}« and %{count} more could not be uploaded.',
            '»%{name}« and %{count} more could not be uploaded.',
            hiddenCount,
            { name: shownName, count: hiddenCount.toString() }
          )
        : $gettext('»%{name}« could not be uploaded.', { name: shownName })
    })
    return filesToUpload.filter((file) => !filesTooLong.has(file))
  }

  /**
   * Creates the directory tree and filters out files of failed directories and folder files.
   */
  async createDirectoryTree(
    filesToUpload: OcUppyFile[],
    { space, folder }: UploadTarget,
    mergedFolders: string[] = [],
    cancelSignal?: AbortSignal
  ): Promise<{ filesToUpload: OcUppyFile[]; folderFiles: OcUppyFile[] }> {
    const { webdav } = this.clientService
    const { id: currentFolderId, path: currentFolderPath } = folder

    const routeName = filesToUpload[0].meta.routeName
    const routeDriveAliasAndItem = filesToUpload[0].meta.routeDriveAliasAndItem
    const routeShareId = filesToUpload[0].meta.routeShareId

    const failedFolders: string[] = []
    const directoryTree: Record<string, any> = {}
    const topLevelIds: Record<string, string> = {}

    // folder files are manually constructed folders.
    // they should not be part of the Uppy upload queue (which only knows files)
    // and will be created separately. they need to be filtered out later.
    const folderFiles: OcUppyFile[] = []

    for (const file of filesToUpload.filter(({ meta }) => !!meta.relativeFolder)) {
      if (file.type === 'directory') {
        folderFiles.push(file)
      }

      const folders = file.meta.relativeFolder.split('/').filter(Boolean)
      let current = directoryTree
      // first folder is always top level
      topLevelIds[urlJoin(folders[0])] = file.meta.topLevelFolderId
      for (const folder of folders) {
        current[folder] = current[folder] || {}
        current = current[folder]
      }
    }

    const buildFolderFile = (path: string) => {
      const relativeFolder = dirname(path) === '/' ? '' : dirname(path)
      const uploadId = relativeFolder ? crypto.randomUUID() : topLevelIds[path]
      return {
        id: crypto.randomUUID(),
        name: basename(path),
        type: 'folder',
        meta: {
          spaceId: space.id,
          spaceName: space.name,
          driveAlias: space.driveAlias,
          driveType: space.driveType,
          currentFolder: currentFolderPath,
          currentFolderId,
          relativeFolder,
          uploadId,
          routeName,
          routeDriveAliasAndItem,
          routeShareId,
          isFolder: true
        }
      } as OcUppyFile
    }

    // all top-level folders are announced upfront, otherwise the upload info could
    // consider the upload done while queued folders have not been announced yet
    const rootFolderFiles: Record<string, OcUppyFile> = {}
    for (const folder of Object.keys(directoryTree)) {
      const path = urlJoin(folder, { leadingSlash: true })
      rootFolderFiles[path] = buildFolderFile(path)
    }
    if (Object.keys(rootFolderFiles).length) {
      this.uppyService.publish('addedForUpload', Object.values(rootFolderFiles))
    }

    const createFolder = async (path: string): Promise<boolean> => {
      const isRoot = !!rootFolderFiles[path]
      const uppyFile = rootFolderFiles[path] || buildFolderFile(path)
      if (!isRoot) {
        this.uppyService.publish('addedForUpload', [uppyFile])
      }

      try {
        const folder = await webdav.createFolder(space, {
          path: urlJoin(currentFolderPath, path),
          fetchFolder: isRoot // FIXME: remove once we get the fileId from the server here
        })
        this.uppyService.publish('uploadSuccess', {
          ...uppyFile,
          meta: { ...uppyFile.meta, fileId: folder?.fileId }
        })
      } catch (error) {
        if (error.statusCode !== 405) {
          console.error(error)
          failedFolders.push(path)
          this.uppyService.publish('uploadError', { file: uppyFile, error })
          return false
        }
        if (isRoot && mergedFolders.includes(basename(path))) {
          // top-level folder already exists because the user chose to merge - count it as uploaded
          this.uppyService.publish('uploadSuccess', { ...uppyFile })
        }
      }
      return true
    }

    // bounded, since every created folder also causes a server side event for all space members
    const queue = new PQueue({ concurrency: FOLDER_CREATION_CONCURRENCY })
    const enqueueChildren = (current: Record<string, any>, parentPath = '') => {
      for (const folder of Object.keys(current)) {
        const path = urlJoin(parentPath, folder, { leadingSlash: true })
        queue.add(async () => {
          if (cancelSignal?.aborted) {
            return
          }
          if (await createFolder(path)) {
            enqueueChildren(current[folder], path)
          }
        })
      }
    }

    enqueueChildren(directoryTree)
    await queue.onIdle()

    const folderFileSet = new Set(folderFiles)
    return {
      filesToUpload: filesToUpload.filter(
        (f) =>
          !folderFileSet.has(f) && !failedFolders.some((r) => f.meta.relativeFolder.startsWith(r))
      ),
      folderFiles
    }
  }

  /**
   * Holds the added files back from Uppy while uploadBatch prepares them, since another
   * batch's upload() would upload them early.
   */
  async handleUpload(files: OcUppyFile[]) {
    if (!files.length) {
      return
    }

    const uploadId = files[0].meta?.uploadId
    const target = this.getUploadTarget(uploadId)
    const preparedFiles = this.prepareFiles(files, target)

    const cancelController = new AbortController()
    // released on cancel right away so the files can be dropped again while preparation winds down
    const onCancel = () => {
      cancelController.abort()
      this.uppyService.releaseHeldBackFiles(preparedFiles)
    }
    this.uppyService.holdBackFiles(preparedFiles)
    this.uppy.on('cancel-all', onCancel)
    try {
      await this.uploadBatch(preparedFiles, target, cancelController.signal)
    } finally {
      this.uppyService.removeUploadTarget(uploadId)
      this.uppy.off('cancel-all', onCancel)
      // after a cancel, a new batch may already hold the same files
      if (!cancelController.signal.aborted) {
        this.uppyService.releaseHeldBackFiles(preparedFiles)
      }
    }
  }

  /**
   * Prepares all files to be uploaded and goes through all necessary steps.
   * Puts the files to upload back into Uppy and eventually triggers the upload.
   */
  private async uploadBatch(
    preparedFiles: OcUppyFile[],
    target: UploadTarget,
    cancelSignal: AbortSignal
  ) {
    let filesToUpload = preparedFiles

    if (!this.directoryTreeCreateEnabled) {
      filesToUpload = filesToUpload.filter((file) => file.type !== 'directory')
      if (!filesToUpload.length) {
        // if there are no files left to upload, we can clear the inputs and do nothing
        this.uppyService.clearInputs()
        return
      }
    }

    const vaultEngine = await resolveVaultEngine(
      this.extensionRegistry,
      target.space,
      target.folder?.path
    )
    if (!vaultEngine && getVaultClaim(this.extensionRegistry, target.space, target.folder?.path)) {
      // without the engine of a locked vault, the files would end up there unencrypted
      const { $gettext } = this.language
      this.messageStore.showErrorMessage({
        title: $gettext('Encrypted folder is locked'),
        desc: $gettext('Open and unlock the folder to upload files into it.')
      })
      return this.uppyService.clearInputs()
    }

    filesToUpload = this.removeVaultNamesTooLong(filesToUpload, target)
    if (!filesToUpload.length) {
      return this.uppyService.clearInputs()
    }

    let targetFolderContents: Pick<ResourcesStore, 'resources'>
    if (this.conflictHandlingEnabled || this.quotaCheckEnabled) {
      try {
        targetFolderContents = await this.loadTargetFolderContents(target)
      } catch (error) {
        console.error(error)
        this.messageStore.showErrorMessage({
          title: this.language.$gettext('Upload failed'),
          errors: [error]
        })
        return this.uppyService.clearInputs()
      }
      if (cancelSignal.aborted) {
        return this.uppyService.clearInputs()
      }
    }

    let mergedFolders: string[] = []
    if (this.conflictHandlingEnabled) {
      const conflictHandler = new UploadResourceConflict(targetFolderContents, this.language)
      const conflicts = conflictHandler.getConflicts(filesToUpload)
      if (conflicts.length) {
        const dashboard = document.getElementsByClassName('uppy-Dashboard')
        if (dashboard.length) {
          ;(dashboard[0] as HTMLElement).style.display = 'none'
        }

        const result = await conflictHandler.displayOverwriteDialog(filesToUpload, conflicts)
        if (result.dismissed) {
          const { $gettext } = this.language
          this.messageStore.showMessage({
            title: $gettext('Upload cancelled'),
            desc: $gettext('The conflict dialog was closed, no files were uploaded.'),
            status: 'warning'
          })
        }
        if (result.files.length === 0) {
          return this.uppyService.clearInputs()
        }

        filesToUpload = result.files
        mergedFolders = result.mergedFolders

        // "keep both" appends a suffix, which can push a name past the vault limit
        filesToUpload = this.removeVaultNamesTooLong(filesToUpload, target)
        if (!filesToUpload.length) {
          return this.uppyService.clearInputs()
        }
      }
    }

    // quota check after the conflict handling, so that only files that will actually be uploaded count
    if (this.quotaCheckEnabled) {
      const quotaExceeded = await this.checkQuotaExceeded(
        filesToUpload,
        mergedFolders,
        targetFolderContents.resources
      )
      if (quotaExceeded) {
        return this.uppyService.clearInputs()
      }
    }

    // Vault-aware upload: when the target folder lives inside a vault, swap
    // every file's content for its ciphertext and rewrite the upload endpoint
    // to the encrypted server path before Uppy starts pushing bytes. Folder
    // creation (MKCOL) inside createDirectoryTree is vault-aware too - it
    // pulls the engine out of the same registry.
    //
    // This MUST run *after* conflict handling: getConflicts compares file
    // names against the (cleartext) resource store, so encrypting names any
    // earlier would hide every real name collision and silently overwrite.
    // It also encrypts the cleartext names produced by a "keep both" choice.
    if (vaultEngine) {
      filesToUpload = await this.applyVaultEncryption(filesToUpload, target, vaultEngine)
    }

    if (cancelSignal.aborted) {
      return this.uppyService.clearInputs()
    }

    this.uppyService.publish('uploadStarted')
    let folderFiles: OcUppyFile[] = []
    if (this.directoryTreeCreateEnabled) {
      const result = await this.createDirectoryTree(
        filesToUpload,
        target,
        mergedFolders,
        cancelSignal
      )
      filesToUpload = result.filesToUpload
      folderFiles = result.folderFiles
    }

    if (cancelSignal.aborted) {
      return this.uppyService.clearInputs()
    }

    if (!filesToUpload.length) {
      const successful: OcUppyFile[] = []
      if (folderFiles.length) {
        // case where only empty folders have been uploaded
        successful.push(...folderFiles)
      }
      this.uppyService.publish('uploadCompleted', { successful })
      return this.uppyService.clearInputs()
    }

    this.uppyService.publish('addedForUpload', filesToUpload)
    this.uppy.setState({
      files: { ...this.uppy.getState().files, ...keyBy(filesToUpload, 'id') }
    })
    this.uppyService.uploadFiles()
  }

  /**
   * Replace each file's content + name with their encrypted forms and rewrite
   * the upload endpoint so Uppy/Tus pushes ciphertext to the encrypted
   * server path. Sub-paths inside a drag-drop are walked segment-by-segment
   * - every segment of `relativeFolder` ends up as ciphertext on the wire,
   * even though we keep the original cleartext tree on `file.meta` for
   * progress UI / directory creation tracking.
   */
  private async applyVaultEncryption(
    filesToUpload: OcUppyFile[],
    { space, folder }: UploadTarget,
    vaultEngine: VaultEngine
  ): Promise<OcUppyFile[]> {
    const encryptedFolderPath = await encryptVaultPath(vaultEngine, folder.path)

    for (const file of filesToUpload) {
      if (file.type === 'directory') {
        // Folder entries don't get an HTTP payload of their own - the MKCOLs
        // happen in createDirectoryTree (which is also vault-aware). Skip
        // here so we don't try to encrypt a non-existent content stream.
        continue
      }

      // relativeFolder is already relative to the upload target, so encrypt it
      // as one vault-relative path (the engine handles its own segments). The
      // filename is just a one-segment path.
      const clearRelative = file.meta.relativeFolder || ''
      const encryptedRelativeFolder = clearRelative
        ? await vaultEngine.encryptPath(clearRelative)
        : ''
      const encryptedName = await vaultEngine.encryptPath(file.name)

      // TODO(vault): the engine streams block by block, but the output is still
      // collected into a Blob because Uppy + tus-js-client require `file.data`
      // to be `Blob`-shaped with a working `.slice()` for chunked uploads.
      // End-to-end streaming needs a custom tus fileReader that encrypts
      // each requested slice on demand.
      const cipherBlob = await streamToBlob(
        vaultEngine.encryptContent((file.data as Blob).stream()),
        'application/octet-stream'
      )

      const endpointFolder = urlJoin(encryptedFolderPath, encryptedRelativeFolder)
      const endpointFolderUrl = space.getWebDavUrl({
        path: endpointFolder.split('/').map(encodeURIComponent).join('/')
      })
      let endpoint = endpointFolderUrl
      if (!this.uppy.getPlugin('Tus')) {
        endpoint = urlJoin(endpoint, encodeURIComponent(encryptedName))
      }

      // Mutate in-place so existing meta (uploadId, spaceId, …) is preserved.
      // We keep meta.relativeFolder in cleartext on purpose - directoryTree
      // creation reads it to decide which folders to MKCOL and translates
      // the path itself at the very last step.
      file.data = cipherBlob
      file.size = cipherBlob.size
      file.name = encryptedName
      file.meta = {
        ...file.meta,
        name: encryptedName,
        tusEndpoint: endpoint
      }
      this.setUploadEndpoint(file, endpoint)
    }
    return filesToUpload
  }

  install() {
    this.uppy.on('files-added', this.handleUpload)
  }

  uninstall() {
    this.uppy.off('files-added', this.handleUpload)
  }
}
