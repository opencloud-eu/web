import {
  GraphSharePermission,
  isLinkShare,
  isSpaceResource,
  LinkSharedSpaceResource,
  OutgoingShareResource
} from '@opencloud-eu/web-client'
import { computed } from 'vue'
import { useGettext } from 'vue3-gettext'
import PQueue from 'p-queue'
import {
  FileAction,
  FileActionOptions,
  isLocationSharesActive,
  useAuthStore,
  useClientService,
  useConfigStore,
  useLoadingService,
  useMessages,
  useModals,
  useResourcesStore,
  useRouter
} from '@opencloud-eu/web-pkg'

// "Shared via link" lists files and folders, and spaces with a link on their root
type LinkedResource = OutgoingShareResource | LinkSharedSpaceResource

export const useFileActionsDeleteLinks = () => {
  const { showMessage, showErrorMessage } = useMessages()
  const { $gettext, $ngettext } = useGettext()
  const router = useRouter()
  const clientService = useClientService()
  const loadingService = useLoadingService()
  const configStore = useConfigStore()
  const authStore = useAuthStore()
  const { dispatchModal } = useModals()
  const { removeResources, resetSelection } = useResourcesStore()

  async function deleteLinksOfResource(resource: LinkedResource) {
    // a link on a space root is listed as the space itself
    const driveId = isSpaceResource(resource) ? resource.id : resource.driveId
    const client = clientService.graphAuthenticated.permissions

    const { shares, allowedActions } = await client.listPermissions(driveId, resource.id)
    // the view also lists links of others (e.g. created by a space manager), which might not be deletable
    if (!allowedActions.includes(GraphSharePermission.deletePermissions)) {
      throw new Error(
        $gettext('You are not allowed to delete the links of "%{name}"', { name: resource.name })
      )
    }

    const links = shares.filter((share) => isLinkShare(share) && !share.indirect)
    for (const link of links) {
      await client.deletePermission(driveId, resource.id, link.id)
    }
    return links.length
  }

  async function deleteLinks(resources: LinkedResource[]) {
    const errors: Error[] = []
    const deleted: LinkedResource[] = []
    let deletedLinksCount = 0
    const queue = new PQueue({
      concurrency: configStore.options.concurrentRequests.resourceBatchActions
    })

    await Promise.all(
      resources.map((resource) =>
        queue.add(async () => {
          try {
            deletedLinksCount += await deleteLinksOfResource(resource)
            deleted.push(resource)
          } catch (error) {
            console.error(error)
            errors.push(error)
          }
        })
      )
    )

    if (deleted.length) {
      removeResources(deleted)
      resetSelection()
    }

    if (errors.length === 0) {
      showMessage({
        title: $ngettext(
          'The link was deleted successfully',
          'The links were deleted successfully',
          deletedLinksCount
        )
      })
      return
    }

    showErrorMessage({
      title: $ngettext('Failed to delete the link', 'Failed to delete the links', resources.length),
      errors
    })
  }

  function handler({ resources }: FileActionOptions<LinkedResource>) {
    dispatchModal({
      title: $ngettext(
        'Delete links of "%{name}"',
        'Delete links of %{count} items',
        resources.length,
        {
          name: resources[0].name,
          count: resources.length.toString()
        }
      ),
      message: $ngettext(
        'Are you sure you want to delete all links of this item? Recreating the same link again is not possible.',
        'Are you sure you want to delete all links of the selected items? Recreating the same link again is not possible.',
        resources.length
      ),
      confirmText: $gettext('Delete'),
      showCancelAction: true,
      onConfirm: () => loadingService.addTask(() => deleteLinks(resources))
    })
  }

  const actions = computed((): FileAction<LinkedResource>[] => [
    {
      name: 'delete-links',
      icon: 'link-unlink',
      iconFillType: 'none',
      label: () => $gettext('Delete links'),
      handler,
      isVisible: ({ resources }) => {
        if (!resources.length || authStore.isGuestContext) {
          return false
        }
        return isLocationSharesActive(router, 'files-shares-via-link')
      },
      class: 'oc-files-actions-delete-links-trigger'
    }
  ])

  return {
    actions,
    deleteLinks
  }
}
