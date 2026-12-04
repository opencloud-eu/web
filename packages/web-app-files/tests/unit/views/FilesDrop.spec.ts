import FilesDrop from '../../../src/views/FilesDrop.vue'
import {
  defaultPlugins,
  mount,
  defaultComponentMocks,
  defaultStubs,
  RouteLocation,
  useGetMatchingSpaceMock
} from '@opencloud-eu/web-test-helpers'
import { flushPromises } from '@vue/test-utils'
import { mock, mockDeep } from 'vitest-mock-extended'
import { AppLoadingSpinner, ClientService, useGetMatchingSpace } from '@opencloud-eu/web-pkg'
import { PublicSpaceResource, SharePermissionBit, SpaceResource } from '@opencloud-eu/web-client'
import { ListFilesResult } from '@opencloud-eu/web-client/webdav'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  useGetMatchingSpace: vi.fn()
}))

describe('FilesDrop view', () => {
  describe('different files view states', () => {
    it('shows the loading spinner during loading', () => {
      const { wrapper } = getMountedWrapper()
      expect(wrapper.findComponent(AppLoadingSpinner).exists()).toBeTruthy()
    })
    it('shows the "resource-upload"-component after loading', async () => {
      const { wrapper } = getMountedWrapper()
      ;(wrapper.vm as any).loading = false
      await wrapper.vm.$nextTick()
      expect(wrapper.findComponent(AppLoadingSpinner).exists()).toBeFalsy()
      expect(wrapper.find('resource-upload-stub').exists()).toBeTruthy()
    })
  })

  describe('share owner', () => {
    it('shows the display name of the owner', async () => {
      const { wrapper } = getMountedWrapper({
        share: {
          publicLinkShareOwner: 'einstein',
          publicLinkShareOwnerDisplayName: 'Albert Einstein'
        }
      })
      await flushPromises()
      expect(wrapper.find('h2').text()).toBe('Upload files for Albert Einstein')
    })
    it('falls back to the username without a display name', async () => {
      const { wrapper } = getMountedWrapper({ share: { publicLinkShareOwner: 'einstein' } })
      await flushPromises()
      expect(wrapper.find('h2').text()).toBe('Upload files for einstein')
    })
  })

  describe('logged-in user with internal access', () => {
    it('replaces the history entry with the internal folder', async () => {
      const internalSpace = mock<SpaceResource>({
        driveType: 'personal',
        getDriveAliasAndItem: () => 'personal/admin/folder'
      })
      const { mocks } = getMountedWrapper({ userContextReady: true, internalSpace })
      await flushPromises()

      expect(mocks.$router.replace).toHaveBeenCalledWith({
        name: 'files-spaces-generic',
        params: { driveAliasAndItem: 'personal/admin/folder' },
        query: { fileId: 'storage$space!folder' }
      })
      expect(mocks.$router.push).not.toHaveBeenCalled()
    })
    it('replaces the history entry with the private link resolver for a share', async () => {
      const { mocks } = getMountedWrapper({ userContextReady: true })
      await flushPromises()

      expect(mocks.$router.replace).toHaveBeenCalledWith({
        name: 'resolvePrivateLink',
        params: { fileId: 'storage$space!folder' }
      })
      expect(mocks.$router.push).not.toHaveBeenCalled()
    })
  })

  describe('error handling', () => {
    it('shows the "could not be located" message when the link was deleted (404)', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { wrapper } = getMountedWrapper({ listFilesError: { statusCode: 404 } })
      await flushPromises()
      expect(wrapper.text()).toContain(
        'The resource could not be located, it may not exist anymore.'
      )
    })
    it('shows a generic message for other errors instead of the raw error', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { wrapper } = getMountedWrapper({ listFilesError: new Error('Unknown error') })
      await flushPromises()
      expect(wrapper.text()).toContain('An unknown error occurred while loading the public link.')
      expect(wrapper.text()).not.toContain('Error: Unknown error')
    })
  })
})

function getMountedWrapper({
  listFilesError,
  userContextReady = false,
  internalSpace,
  share
}: {
  listFilesError?: unknown
  userContextReady?: boolean
  internalSpace?: SpaceResource
  share?: Partial<PublicSpaceResource>
} = {}) {
  vi.mocked(useGetMatchingSpace).mockImplementation(() =>
    useGetMatchingSpaceMock({ getInternalSpace: () => internalSpace })
  )
  const $clientService = mockDeep<ClientService>()
  $clientService.webdav.getPathForFileId.mockResolvedValue('/folder')
  if (listFilesError) {
    $clientService.webdav.listFiles.mockRejectedValue(listFilesError)
  } else if (share) {
    const resource = { publicLinkPermission: SharePermissionBit.Create, ...share }
    // plain object: a mock would answer missing props with mock functions
    $clientService.webdav.listFiles.mockResolvedValue({
      resource: resource as PublicSpaceResource,
      children: []
    })
  } else {
    $clientService.webdav.listFiles.mockResolvedValue(mock<ListFilesResult>())
  }
  const currentRoute = mock<RouteLocation>({ name: 'files-public-upload' })
  // a mocked query would return a mock for every missing query item
  currentRoute.query = { fileId: 'storage$space!folder' }
  const defaultMocks = {
    ...defaultComponentMocks({ currentRoute }),
    $clientService: $clientService
  }

  return {
    mocks: defaultMocks,
    wrapper: mount(FilesDrop, {
      global: {
        plugins: [...defaultPlugins({ piniaOptions: { authState: { userContextReady } } })],
        mocks: defaultMocks,
        provide: defaultMocks,
        stubs: defaultStubs
      }
    })
  }
}
