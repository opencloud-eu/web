import { mock } from 'vitest-mock-extended'
import { unref } from 'vue'
import {
  AbilityRule,
  HttpError,
  Resource,
  ShareSpaceResource,
  SpaceResource
} from '@opencloud-eu/web-client'
import {
  defaultComponentMocks,
  getComposableWrapper,
  RouteLocation
} from '@opencloud-eu/web-test-helpers'
import { useFileActionsDuplicate } from '../../../../../src/composables/actions/files'
import { getVaultClaim, useMessages, useResourcesStore, VaultClaim } from '@opencloud-eu/web-pkg'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  getVaultClaim: vi.fn()
}))

function getSourceResource(name = 'Report.txt', parentPath = '/folder') {
  return mock<Resource>({
    id: `source-${name}`,
    name,
    extension: name.split('.').pop(),
    path: `${parentPath === '/' ? '' : parentPath}/${name}`,
    canDownload: () => true
  })
}

describe('duplicate', () => {
  describe('computed property "actions"', () => {
    describe('isVisible', () => {
      it('returns true for downloadable resources in writable folders', () => {
        getWrapper({
          setup: ({ actions }, { space }) => {
            expect(
              unref(actions)[0].isVisible({ space, resources: [getSourceResource()] })
            ).toBeTruthy()
          }
        })
      })

      it('returns false without resources', () => {
        getWrapper({
          setup: ({ actions }, { space }) => {
            expect(unref(actions)[0].isVisible({ space, resources: [] })).toBeFalsy()
          }
        })
      })

      it('returns false if one resource is not downloadable', () => {
        getWrapper({
          setup: ({ actions }, { space }) => {
            const resource = mock<Resource>({
              path: '/folder/Report.txt',
              canDownload: () => false
            })
            expect(unref(actions)[0].isVisible({ space, resources: [resource] })).toBeFalsy()
          }
        })
      })

      it('returns false if folder is not writable', () => {
        getWrapper({
          canCreate: false,
          setup: ({ actions }, { space }) => {
            expect(
              unref(actions)[0].isVisible({ space, resources: [getSourceResource()] })
            ).toBeFalsy()
          }
        })
      })

      it('returns false for project spaces', () => {
        getWrapper({
          setup: ({ actions }, { space }) => {
            const resource = mock<SpaceResource>({
              path: '/folder/Project',
              driveType: 'project',
              canDownload: () => true
            })
            expect(unref(actions)[0].isVisible({ space, resources: [resource] })).toBeFalsy()
          }
        })
      })

      it('returns false for root resources', () => {
        getWrapper({
          currentFolderPath: '/',
          setup: ({ actions }, { space }) => {
            const resource = mock<Resource>({ path: '/', canDownload: () => true })
            expect(unref(actions)[0].isVisible({ space, resources: [resource] })).toBeFalsy()
          }
        })
      })

      describe('vaults', () => {
        const vault = () => getSourceResource('x.vault')
        const claimVault = () =>
          vi
            .mocked(getVaultClaim)
            .mockImplementation((_registry, _space, path) =>
              path === '/folder/x.vault' ? ({ vaultRoot: path } as VaultClaim) : null
            )

        afterEach(() => {
          vi.mocked(getVaultClaim).mockReset()
        })

        it('returns false for a vault without the permission to create one, the duplicate is a new vault', () => {
          claimVault()
          getWrapper({
            abilities: [],
            setup: ({ actions }, { space }) => {
              expect(unref(actions)[0].isVisible({ space, resources: [vault()] })).toBeFalsy()
              // also when the vault is only one of the selected resources
              expect(
                unref(actions)[0].isVisible({ space, resources: [getSourceResource(), vault()] })
              ).toBeFalsy()
            }
          })
        })

        it('returns true for a vault with the permission to create one', () => {
          claimVault()
          getWrapper({
            abilities: [{ action: 'create-all', subject: 'Vault' }],
            setup: ({ actions }, { space }) => {
              expect(unref(actions)[0].isVisible({ space, resources: [vault()] })).toBeTruthy()
            }
          })
        })

        it('returns true for a resource inside of a vault without the permission, that creates no vault', () => {
          vi.mocked(getVaultClaim).mockReturnValue({ vaultRoot: '/folder' } as VaultClaim)
          getWrapper({
            abilities: [],
            setup: ({ actions }, { space }) => {
              expect(
                unref(actions)[0].isVisible({ space, resources: [getSourceResource()] })
              ).toBeTruthy()
            }
          })
        })
      })

      it('returns false for resources outside of the current folder', () => {
        getWrapper({
          setup: ({ actions }, { space }) => {
            expect(
              unref(actions)[0].isVisible({
                space,
                resources: [getSourceResource('Report.txt', '/')]
              })
            ).toBeFalsy()
          }
        })
      })
    })
  })

  describe('method "duplicateFiles"', () => {
    it('duplicates with incremented file names', async () => {
      const { instance, mocks } = getWrapper()
      const { space, $clientService: clientService } = mocks
      clientService.webdav.listFiles.mockResolvedValue({
        resource: mock<Resource>({ id: 'folder-1', path: '/folder' }),
        children: [
          mock<Resource>({ name: 'Report.txt', extension: 'txt' }),
          mock<Resource>({ name: 'Report (1).txt', extension: 'txt' })
        ]
      })
      clientService.webdav.getFileInfo.mockResolvedValue(
        mock<Resource>({ id: 'copy-1', path: '/folder/Report (2).txt' })
      )

      await instance.duplicateFiles({ space, resources: [getSourceResource()] })

      expect(clientService.webdav.copyFiles).toHaveBeenCalledWith(
        space,
        expect.objectContaining({ name: 'Report.txt' }),
        space,
        { path: '/folder/Report (2).txt' }
      )
      expect(clientService.webdav.listFiles).toHaveBeenCalledWith(space, { path: '/folder' })

      const { upsertResource } = useResourcesStore()
      expect(upsertResource).toHaveBeenCalledWith(
        expect.objectContaining({ path: '/folder/Report (2).txt' })
      )

      const { showMessage } = useMessages()
      expect(showMessage).toHaveBeenCalledWith({
        title: '»Report.txt« was duplicated successfully'
      })
    })

    it.each([
      { name: 'Photos 2026.01', type: 'folder', expected: '/folder/Photos 2026.01 (1)' },
      { name: 'notes.txt', type: 'file', expected: '/folder/notes (1).txt' },
      {
        name: 'x.vault',
        type: 'folder',
        vaultRoot: '/folder/x.vault',
        expected: '/folder/x (1).vault'
      }
    ])(
      'puts the counter of a copy of "$name" before the extension only if it has one',
      async ({ name, type, vaultRoot, expected }) => {
        if (vaultRoot) {
          vi.mocked(getVaultClaim).mockReturnValueOnce({ vaultRoot } as VaultClaim)
        }
        const { instance, mocks } = getWrapper()
        const { space, $clientService: clientService } = mocks
        clientService.webdav.listFiles.mockResolvedValue({
          resource: mock<Resource>({ id: 'folder-1', path: '/folder' }),
          children: [mock<Resource>({ name })]
        })
        clientService.webdav.getFileInfo.mockResolvedValue(mock<Resource>({ path: expected }))
        const resource = { ...getSourceResource(name), type, isFolder: type === 'folder' }

        await instance.duplicateFiles({ space, resources: [resource] })

        expect(clientService.webdav.copyFiles).toHaveBeenCalledWith(space, resource, space, {
          path: expected
        })
      }
    )

    it('shows count message for multiple duplicated resources', async () => {
      const { instance, mocks } = getWrapper()
      const { space, $clientService: clientService } = mocks
      clientService.webdav.listFiles.mockResolvedValue({
        resource: mock<Resource>({ id: 'folder-1', path: '/folder' }),
        children: [
          mock<Resource>({ name: 'Report.txt', extension: 'txt' }),
          mock<Resource>({ name: 'Image.png', extension: 'png' })
        ]
      })
      clientService.webdav.getFileInfo.mockResolvedValue(
        mock<Resource>({ id: 'copy-1', path: '/folder/ignored' })
      )

      await instance.duplicateFiles({
        space,
        resources: [getSourceResource('Report.txt'), getSourceResource('Image.png')]
      })

      const { showMessage } = useMessages()
      expect(showMessage).toHaveBeenCalledWith({
        title: '2 items were duplicated successfully'
      })
    })

    it('shows an error message if duplication fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      const { instance, mocks } = getWrapper()
      const { space, $clientService: clientService } = mocks
      clientService.webdav.copyFiles.mockRejectedValue(new Error('failed'))
      clientService.webdav.listFiles.mockResolvedValue({
        resource: mock<Resource>({ id: 'folder-1', path: '/folder' }),
        children: [mock<Resource>({ name: 'Report.txt', extension: 'txt' })]
      })

      await instance.duplicateFiles({ space, resources: [getSourceResource()] })

      const { showErrorMessage, showMessage } = useMessages()
      expect(showErrorMessage).toHaveBeenCalledTimes(1)
      expect(vi.mocked(showErrorMessage).mock.calls[0][0]).not.toHaveProperty('desc')
      expect(showMessage).not.toHaveBeenCalled()
      const { startResourcesLoading, finishResourcesLoading } = useResourcesStore()
      expect(startResourcesLoading).not.toHaveBeenCalled()
      expect(finishResourcesLoading).not.toHaveBeenCalled()
    })

    it('adds each duplicate while others are still being copied', async () => {
      const { instance, mocks } = getWrapper()
      const { space, $clientService: clientService } = mocks
      clientService.webdav.listFiles.mockResolvedValue({
        resource: mock<Resource>({ id: 'folder-1', path: '/folder' }),
        children: [
          mock<Resource>({ name: 'Report.txt', extension: 'txt' }),
          mock<Resource>({ name: 'Notes.txt', extension: 'txt' })
        ]
      })
      let finishSlowCopy: () => void
      clientService.webdav.copyFiles.mockImplementation((_s, _source, _t, { path }) =>
        path === '/folder/Notes (1).txt'
          ? new Promise((resolve) => (finishSlowCopy = () => resolve(undefined)))
          : Promise.resolve(undefined)
      )
      clientService.webdav.getFileInfo.mockImplementation((_, { path }) =>
        Promise.resolve(mock<Resource>({ path }))
      )
      const { startResourcesLoading, finishResourcesLoading, upsertResource } = useResourcesStore()

      const duplication = instance.duplicateFiles({
        space,
        resources: [getSourceResource(), getSourceResource('Notes.txt')]
      })
      await vi.waitFor(() => expect(finishResourcesLoading).toHaveBeenCalledOnce())

      expect(upsertResource).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ path: '/folder/Report (1).txt' })
      )
      const [start] = vi.mocked(startResourcesLoading).mock.invocationCallOrder
      const [load] = clientService.webdav.getFileInfo.mock.invocationCallOrder
      const [upsert] = vi.mocked(upsertResource).mock.invocationCallOrder
      const [finish] = vi.mocked(finishResourcesLoading).mock.invocationCallOrder
      expect(start).toBeLessThan(load)
      expect(upsert).toBeLessThan(finish)

      finishSlowCopy()
      await duplication
      expect(upsertResource).toHaveBeenCalledTimes(2)
      expect(finishResourcesLoading).toHaveBeenCalledTimes(2)
    })

    it('names the space if duplication fails because the quota is exceeded', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      const { instance, mocks } = getWrapper()
      const { space, $clientService: clientService } = mocks
      space.name = 'Marketing'
      clientService.webdav.copyFiles.mockRejectedValue(new HttpError('', undefined, 507))
      clientService.webdav.listFiles.mockResolvedValue({
        resource: mock<Resource>({ id: 'folder-1', path: '/folder' }),
        children: []
      })

      await instance.duplicateFiles({ space, resources: [getSourceResource()] })

      const { showErrorMessage } = useMessages()
      expect(showErrorMessage).toHaveBeenCalledWith(
        expect.objectContaining({ desc: 'There is not enough space left in »Marketing«.' })
      )
    })

    it('shows an error message if listing the parent folder fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      const { instance, mocks } = getWrapper()
      const { space, $clientService: clientService } = mocks
      clientService.webdav.listFiles.mockRejectedValue(new Error('failed'))

      await instance.duplicateFiles({ space, resources: [getSourceResource()] })

      expect(clientService.webdav.copyFiles).not.toHaveBeenCalled()
      const { showErrorMessage } = useMessages()
      expect(showErrorMessage).toHaveBeenCalledTimes(1)
    })

    it('upserts successful duplicates and shows an error on partial failure', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      const { instance, mocks } = getWrapper()
      const { space, $clientService: clientService } = mocks
      clientService.webdav.listFiles.mockResolvedValue({
        resource: mock<Resource>({ id: 'folder-1', path: '/folder' }),
        children: [
          mock<Resource>({ name: 'Report.txt', extension: 'txt' }),
          mock<Resource>({ name: 'Image.png', extension: 'png' })
        ]
      })
      clientService.webdav.copyFiles.mockImplementation((_s, _source, _t, { path }) =>
        path === '/folder/Image (1).png'
          ? Promise.reject(new Error('failed'))
          : Promise.resolve(undefined)
      )
      clientService.webdav.getFileInfo.mockResolvedValue(
        mock<Resource>({ id: 'copy-1', path: '/folder/Report (1).txt' })
      )

      await instance.duplicateFiles({
        space,
        resources: [getSourceResource('Report.txt'), getSourceResource('Image.png')]
      })

      const { upsertResource, resetSelection } = useResourcesStore()
      expect(upsertResource).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ path: '/folder/Report (1).txt' })
      )
      expect(resetSelection).not.toHaveBeenCalled()

      const { showErrorMessage } = useMessages()
      expect(showErrorMessage).toHaveBeenCalledTimes(1)
    })

    it('reports success if fetching the duplicate fails after copying', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      const { instance, mocks } = getWrapper()
      const { space, $clientService: clientService } = mocks
      clientService.webdav.listFiles.mockResolvedValue({
        resource: mock<Resource>({ id: 'folder-1', path: '/folder' }),
        children: [mock<Resource>({ name: 'Report.txt', extension: 'txt' })]
      })
      clientService.webdav.getFileInfo.mockRejectedValue(new Error('failed'))

      await instance.duplicateFiles({ space, resources: [getSourceResource()] })

      const { upsertResource, finishResourcesLoading } = useResourcesStore()
      expect(upsertResource).not.toHaveBeenCalled()
      expect(finishResourcesLoading).toHaveBeenCalledOnce()

      const { showMessage, showErrorMessage } = useMessages()
      expect(showErrorMessage).not.toHaveBeenCalled()
      expect(showMessage).toHaveBeenCalledWith({
        title: '»Report.txt« was duplicated successfully'
      })
    })

    it('does not upsert if the current folder changed while duplicating', async () => {
      const { instance, mocks } = getWrapper()
      const { space, $clientService: clientService } = mocks
      const resourcesStore = useResourcesStore()
      clientService.webdav.listFiles.mockResolvedValue({
        resource: mock<Resource>({ id: 'folder-1', path: '/folder' }),
        children: [mock<Resource>({ name: 'Report.txt', extension: 'txt' })]
      })
      clientService.webdav.copyFiles.mockImplementation(() => {
        resourcesStore.currentFolder = mock<Resource>({ id: 'folder-2', path: '/other' })
        return Promise.resolve(undefined)
      })
      clientService.webdav.getFileInfo.mockResolvedValue(
        mock<Resource>({ id: 'copy-1', path: '/folder/Report (1).txt' })
      )

      await instance.duplicateFiles({ space, resources: [getSourceResource()] })

      expect(resourcesStore.upsertResource).not.toHaveBeenCalled()
    })

    it('sets the remote item id on duplicates in share spaces', async () => {
      const { instance, mocks } = getWrapper()
      const { $clientService: clientService } = mocks
      const shareSpace = mock<ShareSpaceResource>({ id: 'share-1', driveType: 'share' })
      clientService.webdav.listFiles.mockResolvedValue({
        resource: mock<Resource>({ id: 'folder-1', path: '/folder' }),
        children: [mock<Resource>({ name: 'Report.txt', extension: 'txt' })]
      })
      clientService.webdav.getFileInfo.mockResolvedValue(
        mock<Resource>({
          id: 'copy-1',
          path: '/folder/Report (1).txt',
          remoteItemId: undefined
        })
      )

      await instance.duplicateFiles({ space: shareSpace, resources: [getSourceResource()] })

      const { upsertResource } = useResourcesStore()
      expect(upsertResource).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'copy-1', remoteItemId: 'share-1' })
      )
    })

    it('only upserts duplicates located in the current folder', async () => {
      const { instance, mocks } = getWrapper()
      const { space, $clientService: clientService } = mocks
      clientService.webdav.listFiles.mockResolvedValue({
        resource: mock<Resource>({ id: 'folder-1', path: '/folder' }),
        children: [mock<Resource>({ name: 'Report.txt', extension: 'txt' })]
      })
      clientService.webdav.getFileInfo.mockResolvedValue(
        mock<Resource>({ id: 'copy-1', path: '/elsewhere/Report (1).txt' })
      )

      await instance.duplicateFiles({ space, resources: [getSourceResource()] })

      const { upsertResource } = useResourcesStore()
      expect(upsertResource).not.toHaveBeenCalled()
    })
  })
})

function getWrapper({
  canCreate = true,
  currentFolderPath = '/folder',
  abilities = [],
  setup
}: {
  canCreate?: boolean
  currentFolderPath?: string
  abilities?: AbilityRule[]
  setup?: (
    instance: ReturnType<typeof useFileActionsDuplicate>,
    { space }: { space: SpaceResource }
  ) => void
} = {}) {
  const currentFolder = mock<Resource>({
    id: 'folder-1',
    path: currentFolderPath,
    canCreate: () => canCreate
  })
  const space = mock<SpaceResource>({ id: 'space-1' })
  const mocks = {
    ...defaultComponentMocks({
      currentRoute: mock<RouteLocation>({ name: 'files-spaces-generic' })
    }),
    space
  }

  let instance: ReturnType<typeof useFileActionsDuplicate>
  const wrapper = getComposableWrapper(
    () => {
      instance = useFileActionsDuplicate()
      setup?.(instance, { space })
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: { abilities, piniaOptions: { resourcesStore: { currentFolder } } }
    }
  )
  return { wrapper, instance, mocks }
}
