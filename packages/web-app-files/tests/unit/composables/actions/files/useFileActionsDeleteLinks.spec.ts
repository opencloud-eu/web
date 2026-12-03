import { mock } from 'vitest-mock-extended'
import { unref } from 'vue'
import {
  defaultComponentMocks,
  getComposableWrapper,
  RouteLocation
} from '@opencloud-eu/web-test-helpers'
import {
  CollaboratorShare,
  GraphSharePermission,
  LinkShare,
  OutgoingShareResource,
  LinkSharedSpaceResource
} from '@opencloud-eu/web-client'
import { useMessages, useModals, useResourcesStore } from '@opencloud-eu/web-pkg'
import { useFileActionsDeleteLinks } from '../../../../../src/composables/actions/files'

const resource = mock<OutgoingShareResource>({
  id: 'file-1',
  driveId: 'drive-1',
  name: 'file.txt',
  type: 'file'
})
const link = { id: 'link-1', indirect: false, type: 'view' } as LinkShare
const secondLink = { id: 'link-2', indirect: false, type: 'edit' } as LinkShare
const indirectLink = { id: 'link-3', indirect: true, type: 'view' } as LinkShare
const userShare = { id: 'user-1', indirect: false, role: {} } as CollaboratorShare

describe('deleteLinks', () => {
  describe('isVisible property', () => {
    it('is true in the "Shared via link" view', () => {
      getWrapper({
        setup: ({ actions }) => {
          expect(unref(actions)[0].isVisible({ space: null, resources: [resource] })).toBe(true)
        }
      })
    })
    it('is false in other share views', () => {
      getWrapper({
        routeName: 'files-shares-with-others',
        setup: ({ actions }) => {
          expect(unref(actions)[0].isVisible({ space: null, resources: [resource] })).toBe(false)
        }
      })
    })
    it('is false without resources', () => {
      getWrapper({
        setup: ({ actions }) => {
          expect(unref(actions)[0].isVisible({ space: null, resources: [] })).toBe(false)
        }
      })
    })
  })

  describe('handler', () => {
    it('asks for confirmation before deleting anything', () => {
      const { mocks } = getWrapper({
        setup: ({ actions }) => {
          unref(actions)[0].handler({ space: null, resources: [resource] })
        }
      })
      const { dispatchModal } = useModals()
      expect(dispatchModal).toHaveBeenCalledWith(
        expect.objectContaining({ showCancelAction: true })
      )
      expect(
        mocks.$clientService.graphAuthenticated.permissions.deletePermission
      ).not.toHaveBeenCalled()
    })
  })

  describe('method "deleteLinks"', () => {
    it('deletes all direct links, but no user shares or indirect links', async () => {
      const { instance, mocks } = getWrapper({
        shares: [link, userShare, secondLink, indirectLink]
      })
      await instance.deleteLinks([resource])

      const { deletePermission } = mocks.$clientService.graphAuthenticated.permissions
      expect(deletePermission).toHaveBeenCalledTimes(2)
      expect(deletePermission).toHaveBeenCalledWith('drive-1', 'file-1', 'link-1')
      expect(deletePermission).toHaveBeenCalledWith('drive-1', 'file-1', 'link-2')
    })
    it('deletes nothing and shows an error without permission to delete links', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { instance, mocks } = getWrapper({ allowedActions: [] })
      await instance.deleteLinks([resource])

      const { removeResources } = useResourcesStore()
      const { showErrorMessage } = useMessages()
      expect(
        mocks.$clientService.graphAuthenticated.permissions.deletePermission
      ).not.toHaveBeenCalled()
      expect(removeResources).not.toHaveBeenCalled()
      expect(showErrorMessage).toHaveBeenCalledTimes(1)
    })
    it('removes the resource from the list and shows a message', async () => {
      const { instance } = getWrapper()
      await instance.deleteLinks([resource])

      const { removeResources, resetSelection } = useResourcesStore()
      const { showMessage } = useMessages()
      expect(removeResources).toHaveBeenCalledWith([resource])
      expect(resetSelection).toHaveBeenCalled()
      expect(showMessage).toHaveBeenCalledTimes(1)
    })
    it('uses the space id as drive id for a link on a space root', async () => {
      const space = mock<LinkSharedSpaceResource>({ id: 'space-1', type: 'space' })
      const { instance, mocks } = getWrapper()
      await instance.deleteLinks([space])

      const { listPermissions, deletePermission } =
        mocks.$clientService.graphAuthenticated.permissions
      expect(listPermissions).toHaveBeenCalledWith('space-1', 'space-1')
      expect(deletePermission).toHaveBeenCalledWith('space-1', 'space-1', 'link-1')
    })
    it('keeps the resource and shows an error if deleting fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { instance, mocks } = getWrapper()
      mocks.$clientService.graphAuthenticated.permissions.deletePermission.mockRejectedValue(
        new Error('')
      )
      await instance.deleteLinks([resource])

      const { removeResources } = useResourcesStore()
      const { showErrorMessage, showMessage } = useMessages()
      expect(removeResources).not.toHaveBeenCalled()
      expect(showMessage).not.toHaveBeenCalled()
      expect(showErrorMessage).toHaveBeenCalledTimes(1)
    })
  })
})

function getWrapper({
  routeName = 'files-shares-via-link',
  shares = [link],
  allowedActions = [GraphSharePermission.deletePermissions],
  setup
}: {
  routeName?: string
  shares?: (LinkShare | CollaboratorShare)[]
  allowedActions?: string[]
  setup?: (instance: ReturnType<typeof useFileActionsDeleteLinks>) => void
} = {}) {
  const mocks = defaultComponentMocks({
    currentRoute: mock<RouteLocation>({ name: routeName })
  })
  mocks.$clientService.graphAuthenticated.permissions.listPermissions.mockResolvedValue({
    shares,
    allowedActions,
    allowedRoles: []
  })
  mocks.$clientService.graphAuthenticated.permissions.deletePermission.mockResolvedValue(undefined)

  let instance: ReturnType<typeof useFileActionsDeleteLinks>
  const wrapper = getComposableWrapper(
    () => {
      instance = useFileActionsDeleteLinks()
      setup?.(instance)
    },
    { mocks, provide: mocks }
  )
  return { wrapper, instance, mocks }
}
