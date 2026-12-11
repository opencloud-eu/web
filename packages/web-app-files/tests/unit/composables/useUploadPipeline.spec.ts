import { mock } from 'vitest-mock-extended'
import { Ref, ref } from 'vue'
import { Language } from 'vue3-gettext'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { ListFilesResult } from '@opencloud-eu/web-client/webdav'
import { Capabilities } from '@opencloud-eu/web-client/ocs'
import { OcUppyFile, UploadResult, UppyService, useSpacesStore } from '@opencloud-eu/web-pkg'
import {
  defaultComponentMocks,
  getComposableWrapper,
  writable
} from '@opencloud-eu/web-test-helpers'
import { useUploadPipeline } from '../../../src/composables'

describe('useUploadPipeline', () => {
  let uppyService: UppyService
  let wrapper: ReturnType<typeof getComposableWrapper>

  beforeEach(() => {
    uppyService = new UppyService({ language: mock<Language>({ $gettext: (s: string) => s }) })
  })

  afterEach(() => {
    wrapper?.unmount()
    uppyService.uppy.destroy()
  })

  it('uploads files with a target outside of a folder view', async () => {
    const { mocks } = setup({ routeName: 'files-common-favorites' })
    mocks.$clientService.webdav.listFiles.mockResolvedValue(mock<ListFilesResult>({ children: [] }))
    const uploadFiles = vi.spyOn(uppyService, 'uploadFiles').mockResolvedValue(undefined)
    const space = mock<SpaceResource>({
      id: 'space-1',
      driveType: 'project',
      getWebDavUrl: ({ path }: { path: string }) => `https://dav/space-1${path}`
    })

    uppyService.setUploadTarget('upload-1', {
      space,
      folder: mock<Resource>({ id: 'folder', path: '/folder' })
    })
    uppyService.addFiles([
      { name: 'a.txt', data: new File(['a'], 'a.txt'), meta: { uploadId: 'upload-1' } }
    ] as OcUppyFile[])

    await vi.waitFor(() => expect(uploadFiles).toHaveBeenCalled())
    expect(uppyService.getPlugin('Tus')).toBeDefined()
    const [file] = uppyService.uppy.getFiles()
    expect(file.tus.endpoint).toBe('https://dav/space-1/folder')
    expect(file.meta.spaceId).toBe('space-1')
  })

  it('leaves the upload handling of the public upload page to the page', async () => {
    const { route } = setup({ routeName: 'files-spaces-generic' })
    expect(uppyService.getPlugin('FilesAppHandleUpload')).toBeDefined()

    route.value = mock<RouteLocationNormalizedLoaded>({ name: 'files-public-upload' })
    await vi.waitFor(() => expect(uppyService.getPlugin('FilesAppHandleUpload')).toBeUndefined())

    route.value = mock<RouteLocationNormalizedLoaded>({ name: 'files-spaces-generic' })
    await vi.waitFor(() => expect(uppyService.getPlugin('FilesAppHandleUpload')).toBeDefined())
  })

  it('removes its upload handling when the files app is left', async () => {
    const { mocks } = setup({ routeName: 'files-spaces-generic' })

    wrapper.unmount()
    wrapper = undefined

    expect(uppyService.getPlugin('FilesAppHandleUpload')).toBeUndefined()
    uppyService.publish('uploadCompleted', {
      successful: [{ name: 'a.txt', meta: { spaceId: 'project', driveType: 'project' } }],
      failed: []
    } as UploadResult)
    await new Promise((resolve) => setTimeout(resolve))
    expect(mocks.$clientService.graphAuthenticated.drives.getDrive).not.toHaveBeenCalled()
  })

  describe('quota refresh', () => {
    const ownSpace = mock<SpaceResource>({ id: 'personal', isOwner: () => true })
    const otherSpace = mock<SpaceResource>({ id: 'other-personal', isOwner: () => false })
    // a public link can be the user's own resource
    const publicSpace = mock<SpaceResource>({ id: 'public', isOwner: () => true })

    function uploaded(spaceId: string, driveType: string) {
      return { name: 'a.txt', meta: { spaceId, driveType } } as OcUppyFile
    }

    it.each(['uploadCompleted', 'uploadCancelled'] as const)(
      'refreshes the quota of each uploaded space once after %s, also outside of a folder view',
      async (topic) => {
        const { mocks, spacesStore } = setup({
          routeName: 'files-common-favorites',
          spaces: [ownSpace]
        })
        const { getDrive } = mocks.$clientService.graphAuthenticated.drives
        getDrive.mockImplementation((id) =>
          Promise.resolve({ id, spaceQuota: { remaining: 1 } } as SpaceResource)
        )

        uppyService.publish(topic, {
          successful: [uploaded('project', 'project'), uploaded('project', 'project')],
          failed: [uploaded('personal', 'personal')]
        } as UploadResult)

        await vi.waitFor(() => expect(spacesStore.updateSpaceField).toHaveBeenCalledTimes(2))
        expect(getDrive.mock.calls.map(([id]) => id)).toEqual(['project', 'personal'])
        expect(spacesStore.updateSpaceField).toHaveBeenCalledWith({
          id: 'project',
          field: 'spaceQuota',
          value: { remaining: 1 }
        })
      }
    )

    it.each([
      { spaceId: 'public', driveType: 'public' },
      { spaceId: otherSpace.id, driveType: 'personal' },
      { spaceId: 'share', driveType: 'share' }
    ])('does not refresh the quota of the $driveType space $spaceId', async (file) => {
      const { mocks } = setup({
        routeName: 'files-spaces-generic',
        spaces: [ownSpace, otherSpace, publicSpace]
      })

      uppyService.publish('uploadCompleted', {
        successful: [uploaded(file.spaceId, file.driveType)],
        failed: []
      } as UploadResult)
      await new Promise((resolve) => setTimeout(resolve))

      expect(mocks.$clientService.graphAuthenticated.drives.getDrive).not.toHaveBeenCalled()
    })
  })

  function setup({ routeName, spaces = [] }: { routeName: string; spaces?: SpaceResource[] }) {
    const mocks = { ...defaultComponentMocks(), $uppyService: uppyService }
    const route = ref(
      mock<RouteLocationNormalizedLoaded>({ name: routeName })
    ) as Ref<RouteLocationNormalizedLoaded>
    writable(mocks.$router).currentRoute = route

    let spacesStore: ReturnType<typeof useSpacesStore>
    wrapper = getComposableWrapper(
      () => {
        spacesStore = useSpacesStore()
        useUploadPipeline()
      },
      {
        mocks,
        provide: mocks,
        pluginOptions: {
          piniaOptions: {
            spacesState: { spaces },
            capabilityState: {
              capabilities: {
                files: { tus_support: { max_chunk_size: 1000, extension: '' } }
              } as Partial<Capabilities['capabilities']>
            }
          }
        }
      }
    )
    return { mocks, route, spacesStore }
  }
})
