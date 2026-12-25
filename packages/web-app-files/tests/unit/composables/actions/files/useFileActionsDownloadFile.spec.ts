import { mock } from 'vitest-mock-extended'
import { unref } from 'vue'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { useDownloadFile } from '@opencloud-eu/web-pkg'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { useFileActionsDownloadFile } from '../../../../../src/composables/actions'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  useDownloadFile: vi.fn()
}))

function file(overrides: Partial<Resource> = {}) {
  return {
    id: 'file-1',
    name: 'file.txt',
    isFolder: false,
    processing: false,
    canDownload: () => true,
    ...overrides
  } as Resource
}

describe('useFileActionsDownloadFile', () => {
  describe('isVisible property', () => {
    it.each([
      { name: 'a file', resources: [file()], expected: true },
      { name: 'multiple files', resources: [file(), file({ id: 'file-2' })], expected: false },
      { name: 'a folder', resources: [file({ isFolder: true })], expected: false },
      {
        name: 'a file that can not be downloaded',
        resources: [file({ canDownload: () => false })],
        expected: false
      },
      {
        name: 'a file that is being processed',
        resources: [file({ processing: true })],
        expected: false
      }
    ])('is $expected for $name', ({ resources, expected }) => {
      getWrapper({
        setup: ({ actions }) => {
          expect(unref(actions)[0].isVisible({ space: mock<SpaceResource>(), resources })).toBe(
            expected
          )
        }
      })
    })
  })

  describe('handler', () => {
    it('downloads the file', () => {
      const downloadFile = vi.fn()
      getWrapper({
        downloadFile,
        setup: ({ actions }) => {
          const space = mock<SpaceResource>()
          const resource = file()

          unref(actions)[0].handler({ space, resources: [resource] })

          expect(downloadFile).toHaveBeenCalledWith(space, resource)
        }
      })
    })
  })
})

function getWrapper({
  setup,
  downloadFile = vi.fn()
}: {
  setup: (instance: ReturnType<typeof useFileActionsDownloadFile>) => void
  downloadFile?: (...args: unknown[]) => unknown
}) {
  vi.mocked(useDownloadFile).mockReturnValue({
    downloadFile
  } as ReturnType<typeof useDownloadFile>)

  const mocks = defaultComponentMocks()

  return getComposableWrapper(
    () => {
      setup(useFileActionsDownloadFile())
    },
    { mocks, provide: mocks }
  )
}
