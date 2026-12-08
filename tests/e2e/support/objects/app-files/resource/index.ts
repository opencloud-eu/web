import { Download, Locator, Page } from '@playwright/test'
import * as po from './actions'
import { Space } from '../../../types'
import { showShareIndicator, showExpirationDateIndicator } from './utils'
import type { PanelType } from './actions'

export class Resource {
  #page: Page

  constructor({ page }: { page: Page }) {
    this.#page = page
  }

  async create(args: Omit<po.createResourceArgs, 'page'>): Promise<void> {
    const startUrl = this.#page.url()
    await po.createResources({ ...args, page: this.#page })
    await po.returnToStartUrl({ page: this.#page, startUrl, password: args.password })
  }

  isFolderEncryptionOffered(): Promise<boolean> {
    return po.isFolderEncryptionOffered({ page: this.#page })
  }

  async upload(args: Omit<po.uploadResourceArgs, 'page'>): Promise<void> {
    const startUrl = this.#page.url()
    await po.uploadResource({ ...args, page: this.#page })
    await po.returnToStartUrl({ page: this.#page, startUrl, password: args.password })
  }

  async tryToUpload(args: Omit<po.uploadResourceArgs, 'page'>): Promise<void> {
    const startUrl = this.#page.url()
    await po.tryToUploadResource({ ...args, page: this.#page })
    await this.#page.goto(startUrl)
  }

  async uploadLargeNumberOfResources(args: Omit<po.uploadResourceArgs, 'page'>): Promise<void> {
    const startUrl = this.#page.url()
    await po.uploadLargeNumberOfResources({ ...args, page: this.#page })
    await this.#page.goto(startUrl)
  }

  async dropUpload(args: Omit<po.uploadResourceArgs, 'page'>): Promise<void> {
    const startUrl = this.#page.url()
    await po.dropUploadFiles({ ...args, page: this.#page })
    await this.#page.goto(startUrl)
  }

  // uploads the file but does check if the upload was successful
  // and does not navigate back to the startUrl
  startUpload(args: Omit<po.uploadResourceArgs, 'page'>): Promise<void> {
    return po.startResourceUpload({ ...args, page: this.#page })
  }

  pauseUpload(): Promise<void> {
    return po.pauseResourceUpload(this.#page)
  }

  async resumeUpload(): Promise<void> {
    const startUrl = this.#page.url()
    await po.resumeResourceUpload(this.#page)
    await this.#page.goto(startUrl)
  }

  cancelUpload(): Promise<void> {
    return po.cancelResourceUpload(this.#page)
  }

  async download(args: Omit<po.downloadResourcesArgs, 'page'>): Promise<Download[]> {
    const startUrl = this.#page.url()
    const downloads = await po.downloadResources({ ...args, page: this.#page })
    await this.#page.goto(startUrl)
    return downloads
  }

  async rename(args: Omit<po.renameResourceArgs, 'page'>): Promise<void> {
    const startUrl = this.#page.url()
    await po.renameResource({ ...args, page: this.#page })
    await this.#page.goto(startUrl)
  }

  async copy(args: Omit<po.moveOrCopyResourceArgs, 'page' | 'action'>): Promise<void> {
    const startUrl = this.#page.url()
    await po.moveOrCopyResource({ ...args, page: this.#page, action: 'copy' })
    await this.#page.goto(startUrl)
  }

  async move(args: Omit<po.moveOrCopyResourceArgs, 'page' | 'action'>): Promise<void> {
    const startUrl = this.#page.url()
    await po.moveOrCopyResource({ ...args, page: this.#page, action: 'move' })
    await this.#page.goto(startUrl)
  }

  async copyMultipleResources(args: Omit<po.moveOrCopyMultipleResourceArgs, 'page' | 'action'>) {
    const startUrl = this.#page.url()
    await po.moveOrCopyMultipleResources({ ...args, page: this.#page, action: 'copy' })
    await this.#page.goto(startUrl)
  }

  async copyResourcesWithCreateDestination({
    resources,
    newLocation,
    copyInstead
  }: {
    resources: string[]
    newLocation: string
    copyInstead: boolean
  }) {
    const startUrl = this.#page.url()
    await po.copyMoveResourcesWithCreateDestination({
      page: this.#page,
      action: 'copy',
      resources,
      newLocation,
      copyInstead
    })
    await this.#page.goto(startUrl)
  }

  async moveResourcesWithCreateDestination({
    resources,
    newLocation,
    copyInstead
  }: {
    resources: string[]
    newLocation: string
    copyInstead: boolean
  }) {
    const startUrl = this.#page.url()
    await po.copyMoveResourcesWithCreateDestination({
      page: this.#page,
      action: 'move',
      resources,
      newLocation,
      copyInstead
    })
    await this.#page.goto(startUrl)
  }

  async moveMultipleResources(args: Omit<po.moveOrCopyMultipleResourceArgs, 'page' | 'action'>) {
    const startUrl = this.#page.url()
    await po.moveOrCopyMultipleResources({ ...args, page: this.#page, action: 'move' })
    await this.#page.goto(startUrl)
  }

  async delete(args: Omit<po.deleteResourceArgs, 'page'>): Promise<void> {
    const startUrl = this.#page.url()
    await po.deleteResource({ ...args, page: this.#page })
    await this.#page.goto(startUrl)
  }

  async restoreVersion(args: Omit<po.resourceVersionArgs, 'page'>): Promise<void> {
    const startUrl = this.#page.url()
    await po.restoreResourceVersion({ ...args, page: this.#page })
    await this.#page.goto(startUrl)
  }

  async downloadVersion(args: Omit<po.downloadResourceVersionArgs, 'page'>) {
    const startUrl = this.#page.url()
    await po.downloadResourceVersion({ ...args, page: this.#page })
    await this.#page.goto(startUrl)
  }

  async deleteTrashBin(args: Omit<po.deleteResourceTrashbinArgs, 'page'>): Promise<string> {
    const startUrl = this.#page.url()
    const message = await po.deleteResourceTrashbin({ ...args, page: this.#page })
    await this.#page.goto(startUrl)
    return message
  }

  async deleteTrashbinMultipleResources(
    args: Omit<po.deleteTrashbinMultipleResourcesArgs, 'page'>
  ): Promise<void> {
    const startUrl = this.#page.url()
    await po.deleteTrashbinMultipleResources({ ...args, page: this.#page })
    await this.#page.goto(startUrl)
  }

  async emptyTrashbin({ page }: { page: Page }): Promise<void> {
    const startUrl = this.#page.url()
    await po.emptyTrashbin({ page })
    await this.#page.goto(startUrl)
  }

  async expectNotShareable({ resource }: { resource: string }): Promise<void> {
    return await po.expectResourceNotShareable({ page: this.#page, resource })
  }

  async expectThatDeleteTrashBinButtonIsNotVisible(
    args: Omit<po.deleteResourceTrashbinArgs, 'page'>
  ): Promise<void> {
    return await po.expectThatDeleteButtonIsNotVisible({ ...args, page: this.#page })
  }

  async restoreTrashBin(args: Omit<po.restoreResourceTrashbinArgs, 'page'>): Promise<string> {
    const startUrl = this.#page.url()
    const message = await po.restoreTrashBinResource({ ...args, page: this.#page })
    await this.#page.goto(startUrl)
    return message
  }

  async batchRestoreTrashBin(
    args: Omit<po.batchRestoreTrashbinResourcesArgs, 'page'>
  ): Promise<string> {
    const startUrl = this.#page.url()
    const message = await po.batchRestoreTrashBinResources({ ...args, page: this.#page })
    await this.#page.goto(startUrl)
    return message
  }

  async expectThatRestoreTrashBinButtonIsNotVisible(
    args: Omit<po.restoreResourceTrashbinArgs, 'page'>
  ): Promise<void> {
    return await po.expectThatRestoreResourceButtonVisibility({ ...args, page: this.#page })
  }

  async areTagsVisibleForResourceInFilesTable(
    args: Omit<po.resourceTagsArgs, 'page'>
  ): Promise<boolean> {
    return await po.getTagsForResourceVisibilityInFilesTable({ ...args, page: this.#page })
  }

  async areTagsVisibleForResourceInDetailsPanel(
    args: Omit<po.resourceTagsArgs, 'page'>
  ): Promise<boolean> {
    return await po.getTagsForResourceVisibilityInDetailsPanel({
      ...args,
      page: this.#page
    })
  }

  async searchResource(args: Omit<po.searchResourceGlobalSearchArgs, 'page'>): Promise<void> {
    await po.searchResourceGlobalSearch({ ...args, page: this.#page })
  }

  clearSearchUsingKeyboardShortcut(): Promise<void> {
    return po.clearSearchUsingKeyboardShortcut(this.#page)
  }

  getResourceLocator(resource: string) {
    return po.getResourceLocator({ page: this.#page, resource })
  }

  getResourceSearchItemLocator(resource: string) {
    return po.getResourceSearchItemLocator({ page: this.#page, resource })
  }

  async openFolder(resource: string): Promise<void> {
    await po.clickResource({ page: this.#page, path: resource })
  }

  async openFolderViaBreadcrumb(resource: string): Promise<void> {
    await po.clickResourceFromBreadcrumb({ page: this.#page, resource })
  }

  async switchViewMode(viewMode: 'table' | 'tiles'): Promise<void> {
    await po.clickViewModeToggle({ page: this.#page, target: viewMode })
  }

  async expectThatResourcesAreDisplayedAs(viewMode: string): Promise<void> {
    await po.expectThatResourcesAreDisplayedAs({ page: this.#page, viewMode })
  }

  async showHiddenFiles(): Promise<void> {
    await po.showHiddenResources(this.#page)
  }

  async toggleFoldersFirst(): Promise<void> {
    await po.toggleFoldersFirst(this.#page)
  }

  async sortResources(args: Omit<po.sortResourcesArgs, 'page'>): Promise<void> {
    await po.sortResources({ ...args, page: this.#page })
  }

  async expectResourcesOrder(resources: string[]): Promise<void> {
    await po.expectResourcesOrder({ page: this.#page, resources })
  }

  async editResource(args: Omit<po.editResourcesArgs, 'page'>): Promise<void> {
    await po.editResources({ ...args, page: this.#page })
  }

  async openFileInViewer(args: Omit<po.openFileInViewerArgs, 'page'>): Promise<void> {
    await po.openFileInViewer({ ...args, page: this.#page })
  }

  async openUndisplayableFileInViewer({ name }: { name: string }): Promise<void> {
    await po.openUndisplayableFileInViewer({ page: this.#page, name })
  }

  async checkMediaViewerCount({
    currentIndex,
    totalCount
  }: {
    currentIndex: number
    totalCount: number
  }): Promise<void> {
    await po.checkMediaViewerCount({ page: this.#page, currentIndex, totalCount })
  }

  async addTags(args: Omit<po.resourceTagsArgs, 'page'>): Promise<void> {
    const startUrl = this.#page.url()
    await po.addTagsToResource({ ...args, page: this.#page })
    await this.#page.goto(startUrl)
  }

  async removeTags(args: Omit<po.resourceTagsArgs, 'page'>): Promise<void> {
    const startUrl = this.#page.url()
    await po.removeTagsFromResource({ ...args, page: this.#page })
    await this.#page.goto(startUrl)
  }

  async clickTag(args: Omit<po.clickTagArgs, 'page'>): Promise<void> {
    return await po.clickResourceTag({ ...args, page: this.#page })
  }

  createSpaceFromFolder(args: Omit<po.createSpaceFromFolderArgs, 'page'>): Promise<Space> {
    return po.createSpaceFromFolder({ ...args, page: this.#page })
  }

  createSpaceFromSelection(args: Omit<po.createSpaceFromSelectionArgs, 'page'>): Promise<Space> {
    return po.createSpaceFromSelection({ ...args, page: this.#page })
  }

  createSpaceFromAll({ spaceName }: { spaceName: string }): Promise<Space> {
    return po.createSpaceFromAll({ page: this.#page, spaceName })
  }

  async checkThatFileVersionPanelIsNotAvailable(
    args: Omit<po.resourceVersionArgs, 'page'>
  ): Promise<void> {
    const startUrl = this.#page.url()
    await po.checkThatFileVersionPanelIsNotAvailable({ ...args, page: this.#page })
    await this.#page.goto(startUrl)
  }

  async changePage(args: Omit<po.changePageArgs, 'page'>): Promise<void> {
    await po.changePage({ ...args, page: this.#page })
  }

  async changeItemsPerPage(args: Omit<po.changeItemsPerPageArgs, 'page'>): Promise<void> {
    await po.changeItemsPerPage({ ...args, page: this.#page })
  }

  getFileListFooterText(): Promise<string> {
    return po.getFileListFooterText({ page: this.#page })
  }

  countNumberOfResourcesInThePage(): Promise<number> {
    return po.countNumberOfResourcesInThePage({ page: this.#page })
  }

  async expectPageNumberNotToBeVisible(): Promise<void> {
    await po.expectPageNumberNotToBeVisible({ page: this.#page })
  }

  async expectPageNumberToBeVisible(): Promise<void> {
    await po.expectPageNumberToBeVisible({ page: this.#page })
  }

  async expectNoPageParam(): Promise<void> {
    await po.expectNoPageParam({ page: this.#page })
  }

  async expectPageParamToBe(args: { value: string }): Promise<void> {
    await po.expectPageParamToBe({ page: this.#page, value: args.value })
  }

  async scrollDownListToEnd(): Promise<void> {
    await po.scrollDownListToEnd({ page: this.#page })
  }

  async scrollDownListUntilAllItemsAreLoaded(): Promise<void> {
    await po.scrollDownListUntilAllItemsAreLoaded({ page: this.#page })
  }

  async createShotcut(args: Omit<po.shortcutArgs, 'page'>): Promise<void> {
    const startUrl = this.#page.url()
    await po.createShotcut({ ...args, page: this.#page })
    await this.#page.goto(startUrl)
  }

  async openShotcut({ name, url }: { name: string; url?: string }): Promise<void> {
    await po.openShotcut({ page: this.#page, name: name, url: url })
  }

  getLockLocator(args: Omit<po.expectFileToBeLockedArgs, 'page'>): Locator {
    return po.getLockLocator({ ...args, page: this.#page })
  }

  navigateMediaFile(navigationType: string): Promise<void> {
    return po.navigateMediaFile({ page: this.#page, navigationType })
  }

  async previewMediaFromContextMenu(resource: string): Promise<void> {
    await po.previewMediaFromContextMenu({ page: this.#page, resource })
  }

  showShareIndicatorSelector({
    buttonLabel,
    resource
  }: {
    buttonLabel: string
    resource: string
  }): Locator {
    return showShareIndicator({ page: this.#page, buttonLabel, resource })
  }

  async canManageResource(args: Omit<po.canManageResourceArgs, 'page'>): Promise<boolean> {
    return await po.canManageResource({ ...args, page: this.#page })
  }

  async canEditContent({ type }: { type: string }): Promise<boolean> {
    return await po.canEditContent({ page: this.#page, type })
  }

  async getAllAvailableActions({ resource }: { resource: string }): Promise<string[]> {
    return await po.getAllAvailableActions({ page: this.#page, resource })
  }

  getFileThumbnailLocator(resource: string): Locator {
    return po.getFileThumbnailLocator({ page: this.#page, resource })
  }

  getMotionPhotoBadgeLocator(resource: string): Locator {
    return po.getMotionPhotoBadgeLocator({ page: this.#page, resource })
  }

  getPreviewMotionPhotoBadgeLocator(resource: string): Locator {
    return po.getPreviewMotionPhotoBadgeLocator({ page: this.#page, resource })
  }

  getMotionPhotoViewerControlLocator(): Locator {
    return po.getMotionPhotoViewerControlLocator({ page: this.#page })
  }

  async playMotionPhotoInSidebar(): Promise<void> {
    await po.playMotionPhotoInSidebar({ page: this.#page })
  }

  getSidebarMotionPhotoVideoSource(): Promise<string> {
    return po.getSidebarMotionPhotoVideoSource({ page: this.#page })
  }

  async shouldSeeFilePreview({ resource }: { resource: string }): Promise<void> {
    await po.shouldSeeFilePreview({ page: this.#page, resource })
  }

  async shouldNotSeeFilePreview({ resource }: { resource: string }): Promise<void> {
    await po.shouldNotSeeFilePreview({ page: this.#page, resource })
  }

  async checkActivity({
    resource,
    activity
  }: {
    resource: string
    activity: string
  }): Promise<void> {
    await po.checkActivity({ page: this.#page, resource, activity })
  }

  async checkEmptyActivity({ resource }: { resource: string }): Promise<void> {
    await po.checkEmptyActivity({ page: this.#page, resource })
  }

  async openTemplateFile(resource: string, actionName: string): Promise<void> {
    await po.openTemplateFile({ page: this.#page, resource, webOffice: actionName })
  }

  async createFileFromTemplate(resource: string, webOffice: string): Promise<void> {
    await po.createFileFromTemplate({ page: this.#page, resource, webOffice })
  }

  async selectAllFiles(): Promise<void> {
    await po.selectAll({ page: this.#page })
  }

  async deleteAllFiles(): Promise<void> {
    await po.deleteAllResources({ page: this.#page })
  }

  async getDownloadButtonTooltip(): Promise<string> {
    return await po.getDownloadButtonTooltip({ page: this.#page })
  }

  async deleteResourceViaAppTopbar(): Promise<void> {
    await po.deleteResourceViaAppTopbar({ page: this.#page })
  }

  getAvatarLocator(args: { resource: string; avatarType: 'sharer' | 'recipient' }): Locator {
    return po.getAvatarLocator({ page: this.#page, ...args })
  }

  async getAvatarLocatorFromActivityPanel(args: {
    resource: string
    avatarUser: string
  }): Promise<Locator> {
    return await po.getAvatarLocatorFromActivityPanel({ page: this.#page, ...args })
  }

  async openFileViaContextMenu(resource: string, fileViewer: string): Promise<void> {
    await po.openFileViaContextMenu({ page: this.#page, resource, fileViewer })
  }

  async uploadImageFromClipboard(): Promise<void> {
    await po.uploadImageFromClipboard({ page: this.#page })
  }

  async reduceTileSize(): Promise<void> {
    await po.reduceTileSize({ page: this.#page })
  }

  async openRightSidebar(resource: string): Promise<void> {
    await po.openRightSidebar({ page: this.#page, resource })
  }

  async checkFileDetailsSidebar(): Promise<void> {
    await po.checkFileDetailsSidebar({ page: this.#page })
  }

  async openResourcePanel(panel: PanelType, resource: string): Promise<void> {
    await po.openResourcePanel({ page: this.#page, resource, panel })
  }

  async deleteAndUndoResource(args: {
    method: 'keyboard' | 'undo button'
    resourcesWithInfo: po.resourceArgs[]
    via: po.ActionViaType
    folder?: string
  }): Promise<void> {
    await po.deleteAndUndo({
      page: this.#page,
      method: args.method,
      resourcesWithInfo: args.resourcesWithInfo,
      via: args.via,
      folder: args.folder
    })
  }

  async markAsFavorite(args: {
    method: 'context menu' | 'batch action' | 'preview' | 'space header'
    resources: string[]
  }): Promise<void> {
    await po.markAsFavorite({
      page: this.#page,
      method: args.method,
      resources: args.resources
    })
  }

  async unmarkAsFavorite(args: {
    method: 'context menu' | 'batch action' | 'space header'
    resources: string[]
  }): Promise<void> {
    await po.unmarkAsFavorite({
      page: this.#page,
      method: args.method,
      resources: args.resources
    })
  }

  getFavoriteIndicator(resource: string): Locator {
    return po.getFavoriteIndicator({ page: this.#page, resource })
  }

  async showExpirationDateIndicator(
    resource: string,
    context: 'publiclink' | 'share'
  ): Promise<Locator> {
    return await showExpirationDateIndicator(this.#page, resource, context)
  }

  async enterVault({ vault, passphrase }: { vault: string; passphrase: string }): Promise<void> {
    await po.enterVault({ page: this.#page, vault, passphrase })
  }

  async setupVaultPassword(password: string): Promise<void> {
    await po.setupVaultPassword({ page: this.#page, password })
  }

  async lockVault(vault: string): Promise<void> {
    await po.lockVault({ page: this.#page, vault })
  }

  async copyAllTo(source: string, destination: string): Promise<void> {
    await po.copyAllTo({ page: this.#page, source, destination })
  }

  saveAs(newPath: string): Promise<Page> {
    return po.saveAs({ page: this.#page, newPath })
  }

  getTopBarFilename(): Promise<string> {
    return po.getTopBarFilename(this.#page)
  }

  async mentionUserInOpenDocument({ page, user }: { page: Page; user: string }): Promise<void> {
    return await po.mentionUserInDocument({ page, user })
  }
}
