import { mock } from 'vitest-mock-extended'
import { unref } from 'vue'
import { buildPublicSpaceResource, Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  defaultComponentMocks,
  getComposableWrapper,
  useGetMatchingSpaceMock
} from '@opencloud-eu/web-test-helpers'
import {
  ClipboardActions,
  Message,
  ResourceTransfer,
  TransferType,
  useGetMatchingSpace,
  usePasteWorker,
  useResourcesStore
} from '@opencloud-eu/web-pkg'
import { useFileActionsPaste } from '../../../../../src/composables/actions/files'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  usePasteWorker: vi.fn(),
  useGetMatchingSpace: vi.fn(),
  ResourceTransfer: vi.fn()
}))

describe('paste', () => {
  it('reports a move for cut & paste although the clipboard is cleared before the worker finishes', async () => {
    const { workerCallback, showResultMessage } = await paste({ transferType: TransferType.MOVE })
    await workerCallback({ successful: [], failed: [] })
    expect(showResultMessage).toHaveBeenCalledWith([], [], TransferType.MOVE)
  })
  it('reports a copy when a cut resource is copied into another space', async () => {
    const { workerCallback, showResultMessage } = await paste({ transferType: TransferType.COPY })
    await workerCallback({ successful: [], failed: [] })
    expect(showResultMessage).toHaveBeenCalledWith([], [], TransferType.COPY)
  })

  it('wires the undo for cut & paste', async () => {
    const moved = { ...getClipboardResource(), path: '/b/file.txt' }
    const { mocks, space, workerCallback } = await paste({ transferType: TransferType.MOVE })
    await workerCallback({ successful: [moved], failed: [] })

    mocks.$clientService.webdav.getFileInfo.mockResolvedValue(moved)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))

    await vi.waitFor(() =>
      expect(mocks.$clientService.webdav.moveFiles).toHaveBeenCalledWith(
        space,
        { path: '/b/file.txt' },
        space,
        { path: '/a/file.txt' }
      )
    )
  })
  it('offers no undo for copy & paste', async () => {
    const { workerCallback, showResultMessage } = await paste({
      clipboardAction: ClipboardActions.Copy,
      transferType: TransferType.COPY
    })
    const copied = { ...getClipboardResource(), path: '/b/file.txt' }
    await workerCallback({ successful: [copied], failed: [] })

    expect(showResultMessage).toHaveBeenCalledWith([], [copied], TransferType.COPY)
  })
  it('marks resources as loading until the pasted resources are in the store', async () => {
    const pasted = mock<Resource>({ id: 'pasted', path: '/b/file.txt' })
    let loadingDuringFetch: boolean
    const { mocks, workerCallback } = await paste({ transferType: TransferType.COPY })
    mocks.$clientService.webdav.getFileInfo.mockImplementation(() => {
      loadingDuringFetch = useResourcesStore().resourcesLoading
      return Promise.resolve(pasted)
    })
    await workerCallback({ successful: [pasted], failed: [] })

    const resourcesStore = useResourcesStore()
    expect(loadingDuringFetch).toBe(true)
    expect(resourcesStore.resourcesLoading).toBe(false)
    expect(resourcesStore.resources).toEqual([pasted])
  })
})

describe('isDisabled', () => {
  describe('public link', () => {
    const space = buildPublicSpaceResource({
      id: 'link-token',
      name: 'link',
      serverUrl: 'https://example.com',
      publicLinkType: 'public'
    })

    it('is enabled when the current folder allows creating', () => {
      const { actions } = getWrapper({ currentFolder: getCurrentFolder(true) }).instance
      expect(unref(actions)[0].isDisabled({ space })).toBe(false)
      expect(unref(actions)[0].disabledTooltip({ space })).toBe('')
    })

    it('is disabled when the current folder does not allow creating', () => {
      const { actions } = getWrapper({ currentFolder: getCurrentFolder(false) }).instance
      expect(unref(actions)[0].isDisabled({ space })).toBe(true)
      expect(unref(actions)[0].disabledTooltip({ space })).toBe(
        'You have no permission to paste files here.'
      )
    })
  })
})

function getCurrentFolder(canCreate: boolean) {
  return mock<Resource>({ id: 'cf-1', path: '/b', isInVault: false, canCreate: () => canCreate })
}

function getClipboardResource() {
  return mock<Resource>({
    id: 'r1',
    fileId: 'r1',
    name: 'file.txt',
    storageId: 'space-1',
    path: '/a/file.txt',
    parentFolderId: 'a',
    isInVault: false,
    canBeDeleted: () => true,
    isReceivedShare: () => false,
    isMounted: () => false
  })
}

async function paste({
  clipboardAction = ClipboardActions.Cut,
  transferType
}: {
  clipboardAction?: ClipboardActions
  transferType: TransferType
}) {
  const space = mock<SpaceResource>({ id: 'space-1' })
  const showResultMessage = vi.fn().mockReturnValue(mock<Message>())
  let workerCallback: (result: { successful: Resource[]; failed: [] }) => Promise<void>
  vi.mocked(usePasteWorker).mockReturnValue({
    startWorker: vi.fn((_, callback) => {
      workerCallback = callback
    })
  } as unknown as ReturnType<typeof usePasteWorker>)
  vi.mocked(useGetMatchingSpace).mockImplementation(() =>
    useGetMatchingSpaceMock({ getMatchingSpace: () => space })
  )
  vi.mocked(ResourceTransfer).mockImplementation(
    class {
      getTransferData = vi.fn().mockResolvedValue([{ transferType }])
      showResultMessage = showResultMessage
    } as unknown as typeof ResourceTransfer
  )

  const resource = mock<Resource>({ id: 'r1', storageId: 'space-1', path: '/a/file.txt' })
  const { mocks, instance } = getWrapper({ clipboardAction })
  mocks.$clientService.webdav.getFileInfo.mockResolvedValue(mock<Resource>({ id: 'r1' }))
  await unref(instance.actions)[0].handler({ space, resources: [resource] })

  return { mocks, space, workerCallback, showResultMessage }
}

function getWrapper({
  currentFolder = mock<Resource>({ id: 'cf-1', path: '/b' }),
  clipboardAction = ClipboardActions.Cut
}: { currentFolder?: Resource; clipboardAction?: ClipboardActions } = {}) {
  const mocks = defaultComponentMocks()
  let instance: ReturnType<typeof useFileActionsPaste>
  getComposableWrapper(
    () => {
      instance = useFileActionsPaste()
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: {
        piniaOptions: {
          stubActions: false,
          clipboardState: {
            action: clipboardAction,
            resources: [getClipboardResource()]
          },
          resourcesStore: { currentFolder }
        }
      }
    }
  )
  return { mocks, instance }
}
