import { ref } from 'vue'
import { mock } from 'vitest-mock-extended'
import { flushPromises } from '@vue/test-utils'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { Resource } from '@opencloud-eu/web-client'
import { useFolderLink, useMessages, useModals, useRequest } from '@opencloud-eu/web-pkg'
import { Mock } from 'vitest'
import { useCollaboraRemoteLinks } from '../../../src/composables/useCollaboraRemoteLinks'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  useFolderLink: vi.fn(),
  useRequest: vi.fn()
}))

const collaboraOrigin = 'https://collabora.opencloud.test'
const endpoint = `${collaboraOrigin}/cool/links?WOPISrc=https%3A%2F%2Fcloud.opencloud.test%2Fwopi%2Ffiles%2Fopen`

// the picker posts plain resource objects
const pickedFile = {
  fileId: 'storage$space!shared',
  name: 'source.odp',
  mdate: 'Thu, 26 Nov 2026 08:39:00 GMT'
} as Resource

describe('useCollaboraRemoteLinks', () => {
  let makeRequest: Mock
  let fetchMock: Mock

  beforeEach(() => {
    vi.mocked(useFolderLink).mockReturnValue(
      mock<ReturnType<typeof useFolderLink>>({ getParentFolderLink: vi.fn().mockReturnValue({}) })
    )
    makeRequest = vi.fn().mockResolvedValue({
      data: {
        app_url: `${collaboraOrigin}/browser/x/cool.html?WOPISrc=https%3A%2F%2Fcloud.opencloud.test%2Fwopi%2Ffiles%2Fshared`,
        form_parameters: { access_token: 'token-for-shared' }
      }
    })
    vi.mocked(useRequest).mockReturnValue({ makeRequest })
    fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 })
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** Simulates UI_GetPermanentLink and the user picking `picked`. */
  async function pickFile(values: Record<string, unknown>, picked = pickedFile) {
    const { instance } = getWrapper()
    instance.handleUiGetPermanentLink(
      { Nonce: 'nonce-1', Endpoint: endpoint, ...values } as never,
      collaboraOrigin
    )
    const { dispatchModal } = useModals()
    const attrs = (dispatchModal as Mock).mock.calls[0][0].customComponentAttrs()
    await attrs.callbackFn({ resource: picked })
    await flushPromises()
    return attrs
  }

  it('opens the file picker filtered by MimeTypeFilter', async () => {
    const attrs = await pickFile({
      MimeTypeFilter: ['application/vnd.oasis.opendocument.presentation']
    })
    expect(attrs.allowedFileTypes).toEqual(['application/vnd.oasis.opendocument.presentation'])
  })

  it('asks openCloud for a read-only session of the picked file', async () => {
    await pickFile({})
    const [method, url] = makeRequest.mock.calls[0]
    expect(method).toBe('POST')
    expect(url).toContain('/app/open?')
    expect(url).toContain('file_id=storage%24space%21shared')
    expect(url).toContain('app_name=Collabora')
    expect(url).toContain('view_mode=read')
  })

  it('POSTs nonce and link to the Endpoint, without credentials', async () => {
    await pickFile({})
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(endpoint)
    expect(init).toMatchObject({
      method: 'POST',
      credentials: 'omit',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' }
    })
    expect(JSON.parse(init.body)).toEqual({
      Nonce: 'nonce-1',
      Links: [
        {
          WOPISrc: 'https://cloud.opencloud.test/wopi/files/shared',
          AccessToken: 'token-for-shared',
          BaseFileName: 'source.odp',
          LastModifiedTime: '2026-11-26T08:39:00.0000000Z',
          PersistentLink: 'storage$space!shared'
        }
      ]
    })
  })

  it('uses the file id, not the id of a shared parent folder, as PersistentLink', async () => {
    await pickFile({}, {
      ...pickedFile,
      fileId: 'storage$space!in-shared-folder',
      remoteItemId: 'storage$space!shared-folder'
    } as Resource)
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body.Links[0].PersistentLink).toBe('storage$space!in-shared-folder')
  })

  it('reuses the given PersistentLink when locating a missing source', async () => {
    await pickFile({ PersistentLink: 'storage$space!old-id' })
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body.Links[0].PersistentLink).toBe('storage$space!old-id')
  })

  it('never sends a token to an Endpoint outside the Collabora origin', () => {
    const { instance } = getWrapper()
    instance.handleUiGetPermanentLink(
      { Nonce: 'n', Endpoint: 'https://other.opencloud.test/cool/links' },
      collaboraOrigin
    )
    expect(useModals().dispatchModal).not.toHaveBeenCalled()
  })

  it('ignores a request without a Nonce', () => {
    const { instance } = getWrapper()
    instance.handleUiGetPermanentLink({ Nonce: '', Endpoint: endpoint }, collaboraOrigin)
    expect(useModals().dispatchModal).not.toHaveBeenCalled()
  })

  it('shows an error when Collabora refuses the link', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 401 })
    await pickFile({})
    const { showErrorMessage } = useMessages()
    expect(showErrorMessage).toHaveBeenCalled()
  })

  it('refuses to link the open presentation to itself', async () => {
    await pickFile({}, { fileId: 'storage$space!open', name: 'presentation.odp' } as Resource)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(useMessages().showErrorMessage).toHaveBeenCalled()
  })
})

function getWrapper() {
  let instance!: ReturnType<typeof useCollaboraRemoteLinks>
  const mocks = defaultComponentMocks()
  getComposableWrapper(
    () => {
      instance = useCollaboraRemoteLinks({
        resource: ref(mock<Resource>({ fileId: 'storage$space!open', name: 'presentation.odp' })),
        appName: ref('Collabora')
      })
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: {
        piniaOptions: {
          configState: { server: 'https://cloud.opencloud.test/' },
          capabilityState: {
            capabilities: { files: { app_providers: [{ enabled: true, open_url: '/app/open' }] } }
          }
        }
      }
    }
  )
  return { instance }
}
