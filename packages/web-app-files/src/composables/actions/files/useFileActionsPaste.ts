import { storeToRefs } from 'pinia'
import { computed, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import {
  Resource,
  SpaceResource,
  isPersonalSpaceResource,
  isProjectSpaceResource,
  isPublicSpaceResource,
  isShareSpaceResource,
  dirname
} from '@opencloud-eu/web-client'
import {
  ClipboardActions,
  FileAction,
  FileActionOptions,
  ResourceTransfer,
  TransferType,
  isMacOs,
  useClientService,
  useClipboardStore,
  useMessages,
  usePasteWorker,
  useResourcesStore,
  useUserStore
} from '@opencloud-eu/web-pkg'
import { groupResourcesBySpace } from '../../../helpers/resource'
import { useMoveResultMessage } from '../useMoveResultMessage'
import { useGetTransferSourceSpace } from '../../spaces'

export const useFileActionsPaste = () => {
  const clientService = useClientService()
  const { getTransferSourceSpace } = useGetTransferSourceSpace()
  const { $gettext, $ngettext } = useGettext()
  const { showMessage } = useMessages()
  const clipboardStore = useClipboardStore()
  const { startWorker } = usePasteWorker()
  const userStore = useUserStore()
  const { createUndoOperationId, showMoveResultMessage } = useMoveResultMessage()

  const resourcesStore = useResourcesStore()
  const { currentFolder } = storeToRefs(resourcesStore)

  const pasteShortcutString = computed(() => {
    if (isMacOs()) {
      return $gettext('⌘ + V')
    }
    return $gettext('Ctrl + V')
  })

  const transferType = computed(() => {
    if (clipboardStore.action === ClipboardActions.Cut) {
      return TransferType.MOVE
    }

    return TransferType.COPY
  })

  const pasteSelectedFiles = async ({
    targetSpace,
    sourceSpace,
    resources,
    operationId
  }: {
    targetSpace: SpaceResource
    sourceSpace: SpaceResource
    resources: Resource[]
    operationId: number
  }) => {
    // the clipboard is cleared before the paste has finished, so keep what is needed afterwards
    const requestedTransferType = unref(transferType)
    const targetFolder = unref(currentFolder)
    const resourceTransfer = new ResourceTransfer(
      sourceSpace,
      resources,
      targetSpace,
      targetFolder,
      currentFolder,
      clientService,
      $gettext,
      $ngettext
    )

    const transferData = await resourceTransfer.getTransferData(requestedTransferType)
    if (!transferData.length) {
      return
    }

    const originalCurrentFolderId = unref(currentFolder)?.id

    startWorker(transferData, async ({ successful, failed }) => {
      if (requestedTransferType === TransferType.MOVE) {
        showMoveResultMessage({
          resourceTransfer,
          transferData,
          operationId,
          sourceSpace,
          targetSpace,
          targetFolder,
          originalResources: resources,
          successful,
          failed
        })
      } else {
        resourceTransfer.showResultMessage(failed, successful, transferData[0].transferType)
      }

      if (!successful.length) {
        return
      }

      // user has navigated to another location meanwhile -> no need to update store
      if (unref(currentFolder) && originalCurrentFolderId !== unref(currentFolder).id) {
        return
      }

      // SSE file events wait for running loads, the responses may predate them
      resourcesStore.startResourcesLoading()
      try {
        // handle store update, fetch resources first
        const loadingResources: Promise<void>[] = []
        const fetchedResources: Resource[] = []

        for (const resource of successful) {
          loadingResources.push(
            (async () => {
              const movedResource = await clientService.webdav.getFileInfo(targetSpace, resource)
              fetchedResources.push(movedResource)
            })()
          )
        }

        await Promise.allSettled(loadingResources)

        // FIXME: move to buildResource as soon as it has space context
        if (isShareSpaceResource(targetSpace)) {
          fetchedResources.forEach((r) => {
            r.remoteItemId = targetSpace.id
          })
        }

        resourcesStore.upsertResources(fetchedResources)
      } finally {
        resourcesStore.finishResourcesLoading()
      }
    })
  }

  const handler = async ({ space: targetSpace }: FileActionOptions) => {
    let resourceSpaceMapping = groupResourcesBySpace(
      clipboardStore.resources,
      getTransferSourceSpace
    )

    if (unref(transferType) === TransferType.MOVE && unref(currentFolder)) {
      const targetFolderPath = unref(currentFolder).path
      resourceSpaceMapping = resourceSpaceMapping
        .map((entry) => {
          const resources = entry.resources.filter((resource) => {
            return entry.space.id !== targetSpace.id || dirname(resource.path) !== targetFolderPath
          })
          return { ...entry, resources }
        })
        .filter((entry) => entry.resources.length > 0)

      if (resourceSpaceMapping.length === 0) {
        showMessage({
          title: $gettext('You cannot cut and paste resources into the same folder.')
        })
        return
      }
    }

    const operationId = createUndoOperationId()
    const promises = resourceSpaceMapping.map(
      ({ space: sourceSpace, resources: resourcesToCopy }) => {
        return pasteSelectedFiles({
          targetSpace,
          sourceSpace,
          resources: resourcesToCopy,
          operationId
        })
      }
    )
    await Promise.all(promises)
    clipboardStore.clearClipboard()
  }

  function canPasteInto(space: SpaceResource) {
    // public spaces have no graph permissions, check the current folder instead
    if (isPublicSpaceResource(space)) {
      return !!unref(currentFolder)?.canCreate()
    }
    return space.canUpload({ user: userStore.user })
  }

  const isMovingIntoSameFolder = computed(() => {
    if (clipboardStore.action === ClipboardActions.Copy) {
      return false
    }

    if (!clipboardStore.resources || clipboardStore.resources.length < 1) {
      return false
    }

    return !clipboardStore.resources.some(
      (resource) => resource.parentFolderId !== unref(currentFolder)?.id
    )
  })

  const actions = computed((): FileAction[] => [
    {
      name: 'paste',
      icon: 'clipboard',
      handler,
      label: () => $gettext('Paste'),
      shortcut: unref(pasteShortcutString),
      isVisible: ({ space }) => {
        if (clipboardStore.resources.length === 0) {
          return false
        }

        if (isPublicSpaceResource(space) && unref(currentFolder)) {
          return unref(currentFolder)?.canCreate()
        }

        // copy can't be restricted in authenticated context, because
        // a user always has their home dir with write access
        return (
          isProjectSpaceResource(space) ||
          isPersonalSpaceResource(space) ||
          isShareSpaceResource(space)
        )
      },
      isDisabled: ({ space }) => {
        if (!space) {
          return true
        }
        // Block both directions: pasting *into* a vault (target folder is
        // in vault) or pasting a vault-sourced clipboard *out* would
        // produce ciphertext where the user expects cleartext (or
        // vice-versa).
        if (unref(currentFolder)?.isInVault) {
          return true
        }
        if (clipboardStore.resources.some((r) => r.isInVault)) {
          return true
        }
        return !canPasteInto(space) || unref(isMovingIntoSameFolder)
      },
      disabledTooltip: ({ space }) => {
        if (!space || !canPasteInto(space)) {
          return $gettext('You have no permission to paste files here.')
        }

        if (unref(isMovingIntoSameFolder)) {
          return $gettext('You cannot cut and paste resources into the same folder.')
        }

        return ''
      },
      class: 'oc-files-actions-copy-trigger'
    }
  ])

  return {
    actions,
    isMovingIntoSameFolder
  }
}
