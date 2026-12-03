import { computed } from 'vue'
import { useGettext } from 'vue3-gettext'
import {
  extractNameWithoutExtension,
  isIncomingShareResource,
  isProjectSpaceResource,
  isShareSpaceResource,
  isTrashResource,
  Resource,
  SpaceResource,
  dirname,
  urlJoin
} from '@opencloud-eu/web-client'
import { WebDAV } from '@opencloud-eu/web-client/webdav'
import {
  FileAction,
  FileActionOptions,
  createFileRouteOptions,
  isSameResource,
  renameResource as renameResourceHelper,
  useAbility,
  useCapabilityStore,
  useClientService,
  useVaultStore,
  useIsResourceNameValid,
  useMessages,
  useModals,
  useResourcesStore,
  useRouter,
  useUserStore,
  publishResourcesChanged
} from '@opencloud-eu/web-pkg'

export const useFileActionsRename = () => {
  const { showErrorMessage } = useMessages()
  const capabilityStore = useCapabilityStore()
  const router = useRouter()
  const { $gettext } = useGettext()
  const clientService = useClientService()
  const { dispatchModal } = useModals()
  const userStore = useUserStore()
  const ability = useAbility()

  const resourcesStore = useResourcesStore()
  const { setCurrentFolder, upsertResource } = resourcesStore
  const { isFileNameValid } = useIsResourceNameValid()
  const vaultStore = useVaultStore()

  const renameResource = async (space: SpaceResource, resource: Resource, newName: string) => {
    if (newName === resource.name) {
      return
    }

    let currentFolder = resourcesStore.currentFolder
    // the list updates the resource in place
    const oldPath = resource.path

    try {
      const newPath = urlJoin(dirname(oldPath), newName)

      await (clientService.webdav as WebDAV).moveFiles(space, resource, space, {
        path: newPath
      })

      // Unlocked engines of a renamed vault root - or of vaults inside a renamed
      // folder - are filed under and rooted at the old path. Move them so those
      // vaults stay unlocked under the new path (no-op when none is unlocked).
      vaultStore.moveEngine(space.id, oldPath, newPath)

      const isCurrentFolder = isSameResource(resource, currentFolder)

      if (isShareSpaceResource(space) && resource.isReceivedShare()) {
        space.rename(newName)

        if (isCurrentFolder) {
          currentFolder = { ...currentFolder } as Resource
          currentFolder.name = newName
          setCurrentFolder(currentFolder)
          return router.push(
            createFileRouteOptions(space, {
              path: '',
              fileId: resource.fileId
            })
          )
        }

        const sharedResource = { ...resource }
        sharedResource.name = newName
        upsertResource(sharedResource)
        return
      }

      if (isCurrentFolder) {
        currentFolder = { ...currentFolder } as Resource
        renameResourceHelper(space, currentFolder, newPath)
        setCurrentFolder(currentFolder)
        publishResourcesChanged({ kind: 'renamed', space, resource: currentFolder, oldPath })
        return router.push(
          createFileRouteOptions(space, {
            path: newPath,
            fileId: resource.fileId
          })
        )
      }
      const fileResource = { ...resource } as Resource
      renameResourceHelper(space, fileResource, newPath)
      upsertResource(fileResource)
      publishResourcesChanged({ kind: 'renamed', space, resource: fileResource, oldPath })
    } catch (error) {
      console.error(error)
      let title = $gettext('Failed to rename "%{file}" to »%{newName}«', {
        file: resource.name,
        newName
      })
      if (error.statusCode === 423) {
        title = $gettext('Failed to rename »%{file}« to »%{newName}« - the file is locked', {
          file: resource.name,
          newName
        })
      }
      showErrorMessage({ title, errors: [error] })
    }
  }

  const handler = async ({ space, resources }: FileActionOptions) => {
    const currentFolder = resourcesStore.currentFolder
    let parentResources: Resource[]
    if (isSameResource(resources[0], currentFolder)) {
      const parentPath = dirname(currentFolder.path)
      parentResources = (await clientService.webdav.listFiles(space, { path: parentPath })).children
    }

    const areFileExtensionsShown = resourcesStore.areFileExtensionsShown
    // dot-files are always shown with their full name, the file list never splits off an extension
    const isDotFile = resources[0].name.startsWith('.')
    const isExtensionHidden =
      !areFileExtensionsShown && !resources[0].isFolder && !!resources[0].extension && !isDotFile
    function withExtension(name: string) {
      return isExtensionHidden ? `${name}.${resources[0].extension}` : name
    }
    const onConfirm = async (newName: string) => {
      await renameResource(space, resources[0], withExtension(newName))
    }
    const checkName = (newName: string, setError: (error: string) => void) => {
      newName = withExtension(newName)
      const { isValid, error } = isFileNameValid(resources[0], newName, parentResources, space)
      setError(isValid ? null : error)
    }
    const nameWithoutExtension = extractNameWithoutExtension(resources[0])
    const displayedName = isExtensionHidden ? nameWithoutExtension : resources[0].name

    const title = resources[0].isFolder
      ? $gettext('Rename folder »%{name}«', { name: displayedName })
      : $gettext('Rename file »%{name}«', { name: displayedName })

    const inputSelectionRange =
      resources[0].isFolder || isExtensionHidden
        ? null
        : ([0, (nameWithoutExtension || resources[0].name).length] as [number, number])

    dispatchModal({
      title,
      confirmText: $gettext('Rename'),
      hasInput: true,
      inputValue: displayedName,
      inputSelectionRange,
      inputLabel: resources[0].isFolder ? $gettext('Folder name') : $gettext('File name'),
      inputRequiredMark: true,
      onConfirm,
      onInput: checkName
    })
  }

  const actions = computed((): FileAction[] => [
    {
      name: 'rename',
      icon: 'pencil',
      label: () => {
        return $gettext('Rename')
      },
      handler,
      isVisible: ({ resources }) => {
        if (resources.length !== 1) {
          return false
        }
        if (isTrashResource(resources[0])) {
          return false
        }
        if (!capabilityStore.sharingCanRename && isIncomingShareResource(resources[0])) {
          return false
        }

        if (isProjectSpaceResource(resources[0])) {
          return false
        }

        // FIXME: Remove this check as soon as renaming shares works as expected.
        // Might be the case? Needs to be retested.
        const rootShareIncluded = resources.some((r) => r.remoteItemId && r.path === '/')
        if (rootShareIncluded) {
          return false
        }

        if (resources.length === 1 && resources[0].locked) {
          return false
        }

        const renameDisabled = resources.some((resource) => {
          return !resource.canRename({ user: userStore.user, ability }) || resource.processing
        })
        return !renameDisabled
      },
      class: 'oc-files-actions-rename-trigger'
    }
  ])

  return {
    actions,
    renameResource
  }
}
