import type { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { ResolveStrategy, TransferType, type TransferData } from './types'
import { ConflictDialog } from './conflictDialog'
import {
  getDuplicateExtension,
  resolveFileNameDuplicate,
  isResourceBeeingMovedToSameLocation
} from './conflictUtils'
import type { ClientService } from '../../../services'
import { useMessages } from '../../../composables'
import { Ref, unref } from 'vue'
import type { Language } from 'vue3-gettext'
import { HttpError, basename, isPersonalSpaceResource, urlJoin } from '@opencloud-eu/web-client'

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
        this.targetFolder.path.startsWith(`${resource.path}/`)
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

  // the name the UI shows for the target: the folder name, or the space for a space root, where the
  // personal space is called "Personal" like in the navigation and the breadcrumb
  private getTargetName() {
    const path = this.targetFolder.path
    if (path && path !== '/') {
      return this.targetFolder.name || basename(path)
    }
    if (isPersonalSpaceResource(this.targetSpace)) {
      return this.$gettext('Personal')
    }
    return this.targetSpace.name
  }

  showResultMessage(
    errors: { resourceName: string; error: Error }[],
    movedResources: Array<Resource>,
    transferType: TransferType
  ) {
    if (errors.length === 0) {
      const count = movedResources.length
      if (count === 0) {
        return
      }
      const params = { count: count.toString(), target: this.getTargetName() }
      const title =
        transferType === TransferType.COPY
          ? this.$ngettext(
              '%{count} item was copied to »%{target}«',
              '%{count} items were copied to »%{target}«',
              count,
              params
            )
          : this.$ngettext(
              '%{count} item was moved to »%{target}«',
              '%{count} items were moved to »%{target}«',
              count,
              params
            )
      const messageStore = useMessages()
      messageStore.showMessage({ title, status: 'success' })
      return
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
      description = this.$gettext('Insufficient quota')
    }
    const messageStore = useMessages()
    messageStore.showErrorMessage({
      title,
      ...(description && { desc: description }),
      errors: errors.map(({ error }) => error)
    })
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
    if (this.sourceSpace.id !== this.targetSpace.id && transferType === TransferType.MOVE) {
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

    const currentFolderPath = unref(this.currentFolder)?.path
    if (!currentFolderPath || targetFolder.path === currentFolderPath) {
      return false
    }

    const folderName = basename(resource.path)
    const newPath = urlJoin(targetFolder.path, folderName)

    // compare with a trailing slash, so that "/a" is no ancestor of "/ab"
    const withTrailingSlash = (path: string) => (path.endsWith('/') ? path : `${path}/`)
    const isCurrentFolderOrAncestor = withTrailingSlash(currentFolderPath).startsWith(
      withTrailingSlash(newPath)
    )
    if (!isCurrentFolderOrAncestor) {
      return false
    }

    return targetFolderResources.some((resource) => resource.path === newPath)
  }
}
