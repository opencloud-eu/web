import PQueue from 'p-queue'
import {
  HttpError,
  Resource,
  SpaceResource,
  dirname,
  isProjectSpaceResource,
  isShareSpaceResource,
  urlJoin
} from '@opencloud-eu/web-client'
import { storeToRefs } from 'pinia'
import { computed, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import {
  FileAction,
  FileActionOptions,
  getDuplicateExtension,
  getSpaceDisplayName,
  getVaultClaim,
  resolveFileNameDuplicate,
  useCanCreateVault,
  useClientService,
  useConfigStore,
  useExtensionRegistry,
  useLoadingService,
  useMessages,
  useResourcesStore
} from '@opencloud-eu/web-pkg'

export function useFileActionsDuplicate() {
  const clientService = useClientService()
  const configStore = useConfigStore()
  const extensionRegistry = useExtensionRegistry()
  const loadingService = useLoadingService()
  const resourcesStore = useResourcesStore()
  const { currentFolder } = storeToRefs(resourcesStore)
  const { showMessage, showErrorMessage } = useMessages()
  const { $gettext, $ngettext } = useGettext()
  const { canCreateVaultFolder } = useCanCreateVault()

  const isVaultRoot = (space: SpaceResource, resource: Resource) =>
    getVaultClaim(extensionRegistry, space, resource.path)?.vaultRoot === resource.path

  async function addDuplicateToFolder(
    space: SpaceResource,
    path: string,
    originalCurrentFolderId: string
  ) {
    // SSE file events wait for running loads, the response may predate them
    resourcesStore.startResourcesLoading()
    try {
      const duplicate = await clientService.webdav.getFileInfo(space, { path })
      if (isShareSpaceResource(space)) {
        duplicate.remoteItemId = space.id
      }

      const folder = unref(currentFolder)
      if (
        folder &&
        folder.id === originalCurrentFolderId &&
        dirname(duplicate.path) === folder.path
      ) {
        resourcesStore.upsertResource(duplicate)
      }
    } catch (error) {
      // copy succeeded, only the file list update is skipped
      console.error(error)
    } finally {
      resourcesStore.finishResourcesLoading()
    }
  }

  async function duplicateFiles({ space, resources = [] }: FileActionOptions) {
    if (!resources.length) {
      return
    }

    const duplicateQueue = new PQueue({
      concurrency: configStore.options.concurrentRequests.resourceBatchActions
    })
    const errors: Error[] = []
    const existingResourcesByPath = new Map<string, Resource[]>()
    const originalCurrentFolderId = unref(currentFolder)?.id

    const duplicationTargets: Array<{ source: Resource; path: string }> = []
    for (const resource of resources) {
      const parentPath = dirname(resource.path)
      let existingResources = existingResourcesByPath.get(parentPath)

      try {
        if (!existingResources) {
          existingResources = (await clientService.webdav.listFiles(space, { path: parentPath }))
            .children
          existingResourcesByPath.set(parentPath, existingResources)
        }

        const duplicatedName = resolveFileNameDuplicate(
          resource.name,
          getDuplicateExtension(resource, isVaultRoot(space, resource)),
          existingResources
        )
        existingResources.push({ name: duplicatedName } as Resource)

        duplicationTargets.push({
          source: resource,
          path: urlJoin(parentPath, duplicatedName)
        })
      } catch (error) {
        console.error(error)
        errors.push(error as Error)
      }
    }

    await Promise.all(
      duplicationTargets.map(({ source, path }) =>
        duplicateQueue.add(async () => {
          try {
            await clientService.webdav.copyFiles(space, source, space, { path })
          } catch (error) {
            console.error(error)
            errors.push(error as Error)
            return
          }

          await addDuplicateToFolder(space, path, originalCurrentFolderId)
        })
      )
    )

    if (errors.length) {
      const quotaExceeded = errors.some(
        (error) => error instanceof HttpError && error.statusCode === 507
      )
      const spaceName = getSpaceDisplayName(space, $gettext)
      showErrorMessage({
        title: $ngettext(
          'Failed to duplicate the selected resource',
          'Failed to duplicate the selected resources',
          resources.length
        ),
        ...(quotaExceeded && {
          desc: $gettext('There is not enough space left in »%{spaceName}«.', { spaceName })
        }),
        errors
      })
      return
    }

    resourcesStore.resetSelection()
    const title =
      resources.length === 1
        ? $gettext('»%{item}« was duplicated successfully', { item: resources[0].name })
        : $ngettext(
            '%{itemCount} item was duplicated successfully',
            '%{itemCount} items were duplicated successfully',
            resources.length,
            { itemCount: resources.length.toString() }
          )
    showMessage({ title })
  }

  const actions = computed((): FileAction[] => [
    {
      name: 'duplicate',
      icon: 'folders',
      handler: (args) => loadingService.addTask(() => duplicateFiles(args)),
      label: () => $gettext('Duplicate'),
      isVisible: ({ space, resources = [] }) => {
        if (!resources.length) {
          return false
        }

        const folder = unref(currentFolder)
        if (!folder?.canCreate()) {
          return false
        }

        // copies land next to the source, so it must live directly in the (writable) current folder
        if (
          resources.some(
            (resource) => resource.path === '/' || dirname(resource.path) !== folder.path
          )
        ) {
          return false
        }

        if (resources.some((resource) => isProjectSpaceResource(resource))) {
          return false
        }

        // the duplicate of a vault is a new vault, so it takes the permission to create one
        if (
          resources.some((resource) => isVaultRoot(space, resource)) &&
          !canCreateVaultFolder(space)
        ) {
          return false
        }

        return resources.every((resource) => resource.canDownload())
      },
      class: 'oc-files-actions-duplicate-trigger'
    }
  ])

  return {
    actions,
    duplicateFiles
  }
}
