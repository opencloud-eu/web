import type { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { ResolveStrategy, TransferType, type TransferData } from './types'
import { ConflictDialog } from './conflictDialog'
import {
  getDuplicateExtension,
  resolveFileNameDuplicate,
  isResourceBeeingMovedToSameLocation
} from './conflictUtils'
import type { ClientService } from '../../../services'
import { useMessages, type Message } from '../../../composables'
import { canMoveBetweenSpaces, getSpaceDisplayName } from '../../spaces'
import { Ref, unref } from 'vue'
import type { Language } from 'vue3-gettext'
import {
  HttpError,
  basename,
  isPersonalSpaceResource,
  isProjectSpaceResource,
  isPublicSpaceResource,
  urlJoin
} from '@opencloud-eu/web-client'

// compare with a trailing slash, so that "/a" is no ancestor of "/ab" and "/" is the ancestor of all
function withTrailingSlash(path: string) {
  return path.endsWith('/') ? path : `${path}/`
}

export class ResourceTransfer extends ConflictDialog {
  constructor(
    private sourceSpace: SpaceResource,
    private resourcesToMove: Resource[],
    private targetSpace: SpaceResource,
    private targetFolder: Resource,
    private currentFolder: Ref<Resource>,
    private clientService: ClientService,
    $gettext: Language['$gettext'],
    $ngettext: Language['$ngettext']
  ) {
    super($gettext, $ngettext)
  }

  hasRecursion(): boolean {
    if (this.sourceSpace.id !== this.targetSpace.id) {
      return false
    }
    return this.resourcesToMove.some(
      (resource: Resource) =>
        this.targetFolder.path === resource.path ||
        this.targetFolder.path.startsWith(withTrailingSlash(resource.path))
    )
  }

  showRecursionErrorMessage() {
    const count = this.resourcesToMove.length
    const title = this.$ngettext(
      "You can't paste the selected file at this location because you can't paste an item into itself.",
      "You can't paste the selected files at this location because you can't paste an item into itself.",
      count
    )
    const messageStore = useMessages()
    messageStore.showErrorMessage({ title })
  }

  /**
   * Shows the result of a transfer. `successMessageOptions` are added to the message of a fully successful transfer,
   * e.g. to offer an undo action. Returns the message that has been shown, if any.
   */
  showResultMessage(
    errors: { resourceName: string; error: Error }[],
    movedResources: Array<Resource>,
    transferType: TransferType,
    successMessageOptions: Pick<Message, 'timeout' | 'actions' | 'actionOptions'> = {}
  ) {
    if (errors.length === 0) {
      const count = movedResources.length
      if (count === 0) {
        return
      }
      const title = this.getSuccessMessageTitle(movedResources, transferType)
      const messageStore = useMessages()
      return messageStore.showMessage({ title, status: 'success', ...successMessageOptions })
    }
    let title =
      transferType === TransferType.COPY
        ? this.$gettext('Failed to copy %{count} resources', { count: errors.length.toString() })
        : this.$gettext('Failed to move %{count} resources', { count: errors.length.toString() })
    if (errors.length === 1) {
      title =
        transferType === TransferType.COPY
          ? this.$gettext('Failed to copy »%{name}«', { name: errors[0]?.resourceName })
          : this.$gettext('Failed to move »%{name}«', { name: errors[0]?.resourceName })
    }
    let description = ''
    if (errors.some(({ error }) => error instanceof HttpError && error.statusCode === 507)) {
      description = this.getInsufficientQuotaDescription()
    }
    const messageStore = useMessages()
    return messageStore.showErrorMessage({
      title,
      ...(description && { desc: description }),
      errors: errors.map(({ error }) => error)
    })
  }

  private getSuccessMessageTitle(movedResources: Resource[], transferType: TransferType) {
    const folder = this.getTargetFolderName()
    const count = movedResources.length

    if (count === 1) {
      const name = movedResources[0].name
      return transferType === TransferType.COPY
        ? this.$gettext('»%{name}« was copied to »%{folder}«', { name, folder })
        : this.$gettext('»%{name}« was moved to »%{folder}«', { name, folder })
    }

    return transferType === TransferType.COPY
      ? this.$ngettext(
          '%{count} item was copied to »%{folder}«',
          '%{count} items were copied to »%{folder}«',
          count,
          { count: count.toString(), folder }
        )
      : this.$ngettext(
          '%{count} item was moved to »%{folder}«',
          '%{count} items were moved to »%{folder}«',
          count,
          { count: count.toString(), folder }
        )
  }

  // the root folder of a space has no name of its own, so it's named like the space in the breadcrumb
  private getTargetFolderName() {
    if (this.targetFolder.path && this.targetFolder.path !== '/') {
      return this.targetFolder.name
    }
    if (isPublicSpaceResource(this.targetSpace)) {
      return this.$gettext('Public link')
    }
    return this.targetSpace.name
  }

  private getInsufficientQuotaDescription() {
    const spaceName = getSpaceDisplayName(this.targetSpace, this.$gettext)
    return this.$gettext('There is not enough space left in »%{spaceName}«.', { spaceName })
  }

  /**
   * Gathers transfer data after resolving all potential conflicts.
   * This data can then be used to feed the web worker for pasting resources.
   */
  async getTransferData(transferType: TransferType) {
    if (this.hasRecursion()) {
      this.showRecursionErrorMessage()
      return []
    }
    if (
      transferType === TransferType.MOVE &&
      !canMoveBetweenSpaces(this.sourceSpace.id, this.targetSpace.id)
    ) {
      const doCopyInsteadOfMove = await this.resolveDoCopyInsteadOfMoveForSpaces()
      if (!doCopyInsteadOfMove) {
        return []
      }
      transferType = TransferType.COPY
    }

    const targetFolderResources = (
      await this.clientService.webdav.listFiles(this.targetSpace, this.targetFolder)
    ).children

    const resolvedConflicts = await this.resolveAllConflicts(
      this.resourcesToMove,
      this.targetFolder,
      targetFolderResources
    )
    if (resolvedConflicts.some(({ strategy }) => strategy === ResolveStrategy.CANCEL)) {
      return []
    }

    const result: TransferData[] = []
    // new names must not collide with existing items nor with other items of this batch
    const occupiedResources = [...targetFolderResources, ...this.resourcesToMove]

    for (const resourceToMove of this.resourcesToMove) {
      // shallow copy of resources to prevent modifying existing rows
      const resource = { ...resourceToMove }
      const { id, name } = resource

      const hasConflict = resolvedConflicts.some((e) => e.resource.id === id)
      let targetName = name
      let overwriteTarget = false

      if (hasConflict) {
        const resolveStrategy = resolvedConflicts.find((e) => e.resource.id === id)?.strategy
        if (resolveStrategy === ResolveStrategy.SKIP) {
          continue
        }
        if (resolveStrategy === ResolveStrategy.REPLACE) {
          if (this.isOverwritingParentFolder(resource, this.targetFolder, targetFolderResources)) {
            const error = new Error()
            this.showResultMessage([{ error, resourceName: name }], [], transferType)
            continue
          }
          overwriteTarget = true
        }
        if (resolveStrategy === ResolveStrategy.KEEP_BOTH) {
          targetName = resolveFileNameDuplicate(
            name,
            getDuplicateExtension(resource),
            occupiedResources
          )
          resource.name = targetName
          occupiedResources.push(resource)
        }
      }

      if (
        isResourceBeeingMovedToSameLocation(
          this.sourceSpace,
          resource,
          this.targetSpace,
          this.targetFolder
        ) &&
        overwriteTarget
      ) {
        continue
      }

      result.push({
        resource,
        sourceSpace: this.sourceSpace,
        targetSpace: this.targetSpace,
        targetFolder: this.targetFolder,
        path: urlJoin(this.targetFolder.path, targetName),
        overwrite: overwriteTarget,
        transferType
      })
    }

    if (transferType === TransferType.MOVE && this.sourceSpace.id !== this.targetSpace.id) {
      const sharedResources = result
        .map(({ resource }) => resource)
        .filter(({ shareTypes }) => shareTypes?.length)
      if (sharedResources.length && !(await this.resolveMoveRemovingShares(sharedResources))) {
        return []
      }
    }

    return result
  }

  // Replacing the current folder or one of its ancestors would delete the moved folder itself,
  // which the backend refuses. This can only happen when moving a folder upwards in its space.
  public isOverwritingParentFolder(
    resource: Resource,
    targetFolder: Resource,
    targetFolderResources: Resource[]
  ) {
    if (resource.type !== 'folder' || this.sourceSpace.id !== this.targetSpace.id) {
      return false
    }
    if (!this.isCurrentFolderInTargetSpace()) {
      return false
    }

    const currentFolderPath = unref(this.currentFolder)?.path
    if (!currentFolderPath || targetFolder.path === currentFolderPath) {
      return false
    }

    const folderName = basename(resource.path)
    const newPath = urlJoin(targetFolder.path, folderName)

    const isCurrentFolderOrAncestor = withTrailingSlash(currentFolderPath).startsWith(
      withTrailingSlash(newPath)
    )
    if (!isCurrentFolderOrAncestor) {
      return false
    }

    return targetFolderResources.some((resource) => resource.path === newPath)
  }

  // only personal and project spaces use the storage id of their resources as id,
  // so for other spaces the current folder is assumed to be in the target space
  private isCurrentFolderInTargetSpace() {
    const storageId = unref(this.currentFolder)?.storageId
    if (
      !storageId ||
      !(isPersonalSpaceResource(this.targetSpace) || isProjectSpaceResource(this.targetSpace))
    ) {
      return true
    }
    return storageId === this.targetSpace.id
  }
}
