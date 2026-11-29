import { useFileActionsRename } from '../../../../../src/composables/actions/files'
import {
  eventBus,
  resourcesChangedEventTopic,
  useMessages,
  useModals,
  useResourcesStore,
  useVaultStore
} from '@opencloud-eu/web-pkg'
import { mock, mockDeep } from 'vitest-mock-extended'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { unref } from 'vue'
import type { Mock } from 'vitest'

const currentFolder = {
  id: '1',
  name: 'folder',
  path: '/folder'
}

describe('rename', () => {
  describe('computed property "actions"', () => {
    describe('isVisible property of returned element', () => {
      it.each([
        { resources: [{ canRename: () => true }] as Resource[], expectedStatus: true },
        { resources: [{ canRename: () => false }] as Resource[], expectedStatus: false },
        {
          resources: [{ canRename: () => true }, { canRename: () => true }] as Resource[],
          expectedStatus: false
        },
        {
          resources: [{ canRename: () => true, locked: true }] as Resource[],
          expectedStatus: false
        }
      ])('should be set correctly', (inputData) => {
        getWrapper({
          setup: ({ actions }, { space }) => {
            const resources = inputData.resources
            expect(unref(actions)[0].isVisible({ space, resources })).toBe(inputData.expectedStatus)
          }
        })
      })
    })
  })

  describe('rename action handler', () => {
    it.each([
      {
        name: 'folder',
        extension: '',
        isFolder: true,
        inputValue: 'folder',
        input: 'folder2',
        expected: '/folder2'
      },
      {
        name: 'dotted.folder',
        extension: 'folder',
        isFolder: true,
        inputValue: 'dotted.folder',
        input: 'dotted2.folder',
        expected: '/dotted2.folder'
      },
      {
        name: 'README',
        extension: '',
        isFolder: false,
        inputValue: 'README',
        input: 'README2',
        expected: '/README2'
      },
      {
        name: 'file.txt',
        extension: 'txt',
        isFolder: false,
        inputValue: 'file',
        input: 'file2',
        expected: '/file2.txt'
      },
      {
        name: '.profile',
        extension: 'profile',
        isFolder: false,
        inputValue: '.profile',
        input: 'profile2',
        expected: '/profile2'
      },
      {
        name: '.config.json',
        extension: 'json',
        isFolder: false,
        inputValue: '.config.json',
        input: '.config2.json',
        expected: '/.config2.json'
      }
    ])(
      'renames "$name" to "$expected" with hidden file extensions',
      async ({ name, extension, isFolder, inputValue, input, expected }) => {
        let instance: ReturnType<typeof useFileActionsRename>
        const { mocks } = getWrapper({ setup: (i) => (instance = i) })
        const { space, $clientService: clientService } = mocks
        useResourcesStore().areFileExtensionsShown = false
        const resource = mock<Resource>({ name, extension, isFolder, path: `/${name}` })
        await unref(instance.actions)[0].handler({ space, resources: [resource] })

        const { dispatchModal } = useModals()
        const modal = vi.mocked(dispatchModal).mock.calls[0][0]
        const type = isFolder ? 'folder' : 'file'
        expect(modal.title).toBe(`Rename ${type} »${inputValue}«`)
        expect(modal.inputValue).toBe(inputValue)
        await modal.onConfirm(input)

        expect(clientService.webdav.moveFiles).toHaveBeenCalledWith(space, resource, space, {
          path: expected
        })
      }
    )

    it.each([
      { name: 'a.txt', extension: 'txt', shown: true, inputValue: 'a.txt', expected: [0, 1] },
      { name: 'file.txt', extension: 'txt', shown: true, inputValue: 'file.txt', expected: [0, 4] },
      { name: 'README', extension: '', shown: true, inputValue: 'README', expected: [0, 6] },
      {
        name: '.config.json',
        extension: 'json',
        shown: true,
        inputValue: '.config.json',
        expected: [0, 7]
      },
      {
        name: '.profile',
        extension: 'profile',
        shown: true,
        inputValue: '.profile',
        expected: [0, 8]
      },
      { name: 'a.txt', extension: 'txt', shown: false, inputValue: 'a', expected: null },
      { name: 'README', extension: '', shown: false, inputValue: 'README', expected: [0, 6] },
      {
        name: '.config.json',
        extension: 'json',
        shown: false,
        inputValue: '.config.json',
        expected: [0, 7]
      },
      {
        name: '.bashrc',
        extension: 'bashrc',
        shown: false,
        inputValue: '.bashrc',
        expected: [0, 7]
      }
    ])(
      'selects $expected of "$name" with file extensions shown: $shown',
      async ({ name, extension, shown, inputValue, expected }) => {
        let instance: ReturnType<typeof useFileActionsRename>
        const { mocks } = getWrapper({ setup: (i) => (instance = i) })
        useResourcesStore().areFileExtensionsShown = shown
        const resource = mock<Resource>({ name, extension, isFolder: false, path: `/${name}` })
        await unref(instance.actions)[0].handler({ space: mocks.space, resources: [resource] })

        const { dispatchModal } = useModals()
        const modal = vi.mocked(dispatchModal).mock.calls[0][0]
        expect(modal.inputValue).toBe(inputValue)
        expect(modal.inputSelectionRange).toEqual(expected)
      }
    )

    it.each([true, false])(
      'does not select anything in folder names with file extensions shown: %s',
      async (shown) => {
        let instance: ReturnType<typeof useFileActionsRename>
        const { mocks } = getWrapper({ setup: (i) => (instance = i) })
        useResourcesStore().areFileExtensionsShown = shown
        const resource = mock<Resource>({
          name: 'dotted.folder',
          extension: 'folder',
          isFolder: true,
          path: '/dotted.folder'
        })
        await unref(instance.actions)[0].handler({ space: mocks.space, resources: [resource] })

        const { dispatchModal } = useModals()
        const { inputSelectionRange } = vi.mocked(dispatchModal).mock.calls[0][0]
        expect(inputSelectionRange).toBeNull()
      }
    )

    it.each([
      { name: 'folder', extension: '', isFolder: true, areFileExtensionsShown: false },
      { name: 'file.txt', extension: 'txt', isFolder: false, areFileExtensionsShown: false },
      { name: 'file.txt', extension: 'txt', isFolder: false, areFileExtensionsShown: true }
    ])(
      'does not send a request when "$name" is confirmed unchanged (extensions shown: $areFileExtensionsShown)',
      async ({ name, extension, isFolder, areFileExtensionsShown }) => {
        let instance: ReturnType<typeof useFileActionsRename>
        const { mocks } = getWrapper({ setup: (i) => (instance = i) })
        const { space, $clientService: clientService } = mocks
        useResourcesStore().areFileExtensionsShown = areFileExtensionsShown
        const resource = mock<Resource>({ name, extension, isFolder, path: `/${name}` })
        await unref(instance.actions)[0].handler({ space, resources: [resource] })

        const { dispatchModal } = useModals()
        const { inputValue, onConfirm } = vi.mocked(dispatchModal).mock.calls[0][0]
        await onConfirm(inputValue)

        expect(clientService.webdav.moveFiles).not.toHaveBeenCalled()
        const { showErrorMessage } = useMessages()
        expect(showErrorMessage).not.toHaveBeenCalled()
      }
    )
  })

  describe('method "renameResource"', () => {
    it('should call the rename action on a resource in the file list', async () => {
      const { instance, mocks } = getWrapper()
      const { space } = mocks
      const resource = { id: '2', path: '/folder', webDavPath: '/files/admin/folder' }
      await instance.renameResource(space, resource, 'new name')

      const { upsertResource } = useResourcesStore()
      expect(upsertResource).toHaveBeenCalledTimes(1)
    })

    it('should call the rename action on the current folder', async () => {
      const { instance, mocks } = getWrapper()
      const { space } = mocks
      await instance.renameResource(space, currentFolder, 'new name')

      const { upsertResource } = useResourcesStore()
      expect(upsertResource).toHaveBeenCalledTimes(1)
    })

    it('hands clear-text source and target path to moveFiles inside a vault', async () => {
      const { instance, mocks } = getWrapper()
      const { space, $clientService: clientService } = mocks
      const resource = {
        id: '2',
        path: '/my.vault/report.txt',
        webDavPath: '/files/admin/my.vault/report.txt',
        storageId: 'space-1'
      }
      await instance.renameResource(space, resource, 'renamed.txt')

      expect(clientService.webdav.moveFiles).toHaveBeenCalledWith(
        space,
        expect.objectContaining({ path: '/my.vault/report.txt' }),
        space,
        { path: '/my.vault/renamed.txt' }
      )
    })

    it('moves unlocked vault engines from the old path to the new one', async () => {
      const { instance, mocks } = getWrapper()
      const { space } = mocks
      // a plain folder may hold vaults too, so not only vault roots qualify
      await instance.renameResource(space, currentFolder, 'new name')

      const { moveEngine } = useVaultStore()
      expect(moveEngine).toHaveBeenCalledWith(space.id, '/folder', '/new name')
    })

    describe('reports own renames, e.g. for the sidebar folder trees', () => {
      let listener: Mock<(event: unknown) => void>
      let token: string
      beforeEach(() => {
        listener = vi.fn()
        token = eventBus.subscribe(resourcesChangedEventTopic, listener)
      })
      afterEach(() => {
        eventBus.unsubscribe(resourcesChangedEventTopic, token)
      })

      it('of a resource outside the current folder, e.g. out of search results', async () => {
        const { instance, mocks } = getWrapper()
        const resource = { id: '2', path: '/a/folder', isFolder: true } as Resource
        await instance.renameResource(mocks.space, resource, 'renamed')

        expect(listener).toHaveBeenCalledWith({
          kind: 'renamed',
          space: mocks.space,
          resource: expect.objectContaining({ id: '2', name: 'renamed', path: '/a/renamed' }),
          oldPath: '/a/folder'
        })
      })
      it('with the old path, also when the list updates the resource object in place', async () => {
        const { instance, mocks } = getWrapper()
        const resource = { id: '2', path: '/a/folder', isFolder: true } as Resource
        // like the resources store, which assigns the update to the resource it lists
        vi.mocked(useResourcesStore().upsertResource).mockImplementation((updated) => {
          Object.assign(resource, updated)
        })
        await instance.renameResource(mocks.space, resource, 'renamed')

        expect(resource.path).toBe('/a/renamed')
        expect(listener).toHaveBeenCalledWith(expect.objectContaining({ oldPath: '/a/folder' }))
      })
      it('of the current folder, e.g. via the breadcrumb', async () => {
        const { instance, mocks } = getWrapper()
        const folder = { ...currentFolder, isFolder: true } as Resource
        useResourcesStore().currentFolder = folder
        await instance.renameResource(mocks.space, folder, 'renamed')

        expect(listener).toHaveBeenCalledWith({
          kind: 'renamed',
          space: mocks.space,
          resource: expect.objectContaining({ id: '1', name: 'renamed', path: '/renamed' }),
          oldPath: '/folder'
        })
      })
      it('reports a rename once it is done, with the redirect started', async () => {
        const { instance, mocks } = getWrapper()
        const folder = { ...currentFolder, isFolder: true } as Resource
        useResourcesStore().currentFolder = folder
        listener.mockImplementation(() => expect(mocks.$router.push).toHaveBeenCalled())

        await expect(instance.renameResource(mocks.space, folder, 'renamed')).resolves.not.toThrow()

        const { showErrorMessage } = useMessages()
        expect(showErrorMessage).not.toHaveBeenCalled()
        expect(listener).toHaveBeenCalledOnce()
      })
      it('not of a failed rename', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const { instance, mocks } = getWrapper()
        mocks.$clientService.webdav.moveFiles.mockRejectedValueOnce(new Error())
        await instance.renameResource(mocks.space, currentFolder, 'renamed')
        expect(listener).not.toHaveBeenCalled()
      })
    })

    it('should handle errors properly', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      const { instance, mocks } = getWrapper()
      const { space, $clientService: clientService } = mocks
      clientService.webdav.moveFiles.mockRejectedValueOnce(new Error())

      await instance.renameResource(space, currentFolder, 'new name')
      const { showErrorMessage } = useMessages()
      expect(showErrorMessage).toHaveBeenCalledTimes(1)
    })
  })
})

function getWrapper({
  setup
}: {
  setup?: (
    instance: ReturnType<typeof useFileActionsRename>,
    { space }: { space: SpaceResource }
  ) => void
} = {}) {
  const mocks = {
    ...defaultComponentMocks(),
    space: mockDeep<SpaceResource>({
      webDavPath: 'irrelevant'
    })
  }

  let instance: ReturnType<typeof useFileActionsRename>
  const wrapper = getComposableWrapper(
    () => {
      instance = useFileActionsRename()
      setup?.(instance, { space: mocks.space })
    },
    {
      mocks,
      provide: mocks
    }
  )
  return { wrapper, instance, mocks }
}
