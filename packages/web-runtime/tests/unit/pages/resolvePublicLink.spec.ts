import ResolvePublicLink from '../../../src/pages/resolvePublicLink.vue'
import { defaultPlugins, defaultComponentMocks, shallowMount } from '@opencloud-eu/web-test-helpers'
import { mock, mockDeep } from 'vitest-mock-extended'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import { CapabilityStore, ClientService, useRouteParam, useRouteQuery } from '@opencloud-eu/web-pkg'
import {
  DavHttpError,
  PublicSpaceResource,
  Resource,
  SharePermissionBit,
  urlJoin
} from '@opencloud-eu/web-client'
import { authService } from '../../../src/services/auth'
import { defineComponent, ref, unref, useTemplateRef } from 'vue'
import { DavErrorCode } from '@opencloud-eu/web-client/webdav'
import { flushPromises } from '@vue/test-utils'

vi.mock('../../../src/services/auth')

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  useRouteParam: vi.fn(),
  useRouteQuery: vi.fn()
}))

// the auto generated stub would drop the focus() the page calls on mount
const OcTextInputStub = defineComponent({
  name: 'OcTextInput',
  setup(_, { expose }) {
    const input = useTemplateRef<HTMLInputElement>('input')
    expose({ focus: () => unref(input).focus() })
    return {}
  },
  template: '<input ref="input" />'
})

const selectors = {
  ocSpinnerStub: 'oc-spinner-stub',
  submitButton: '.oc-login-authorize-button',
  errorMessage: '[data-testid="error-message"]'
}

describe('resolvePublicLink', () => {
  it('should display the loading spinner', () => {
    const { wrapper } = getWrapper({ passwordRequired: true })
    const loading = wrapper.find(selectors.ocSpinnerStub)
    expect(loading.exists()).toBeTruthy()
  })
  describe('password required form', () => {
    it('should display if password is required', async () => {
      const { wrapper } = getWrapper({ passwordRequired: true })
      await flushPromises()

      expect(wrapper.find('form').html()).toMatchSnapshot()
    })
    describe('submit button', () => {
      it('should be set as disabled if "password" is empty', async () => {
        const { wrapper } = getWrapper({ passwordRequired: true })
        await flushPromises()

        expect(wrapper.find(selectors.submitButton).attributes().disabled).toBe('true')
      })
      it('should be set as enabled if "password" is not empty', async () => {
        const { wrapper } = getWrapper({ passwordRequired: true })
        await flushPromises()
        ;(wrapper.vm as any).password = 'password'
        await wrapper.vm.$nextTick()

        expect(wrapper.find(selectors.submitButton).attributes().disabled).toBe('false')
      })
      it('should be disabled and show a spinner while the password is checked', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const { wrapper, mocks } = getWrapper({ passwordRequired: true })
        await flushPromises()
        let rejectCheck: (e: Error) => void
        mocks.$clientService.webdav.getFileInfo.mockReset()
        mocks.$clientService.webdav.getFileInfo.mockReturnValueOnce(
          new Promise((_, reject) => {
            rejectCheck = reject
          })
        )
        ;(wrapper.vm as any).password = 'password'
        await wrapper.vm.$nextTick()

        await wrapper.find(selectors.submitButton).trigger('submit')
        await flushPromises()

        const submitButton = wrapper.find(selectors.submitButton)
        expect(submitButton.attributes().disabled).toBe('true')
        expect(submitButton.attributes().showspinner).toBe('true')

        rejectCheck(new DavHttpError('', 'ERR_MISSING_BASIC_AUTH', undefined, 401))
        await flushPromises()

        expect(submitButton.attributes().disabled).toBe('false')
        expect(submitButton.attributes().showspinner).toBe('false')
      })
      it('should resolve the public link on click', async () => {
        const resolvePublicLinkSpy = vi.spyOn(authService, 'resolvePublicLink')
        const { wrapper } = getWrapper({ passwordRequired: true })
        await flushPromises()
        ;(wrapper.vm as any).password = 'password'
        await wrapper.vm.$nextTick()
        await wrapper.find(selectors.submitButton).trigger('submit')
        await flushPromises()

        expect(resolvePublicLinkSpy).toHaveBeenCalled()
      })
      it('should handle a wrong password without an unhandled rejection', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const { wrapper, mocks } = getWrapper({ passwordRequired: true })
        await flushPromises()
        mocks.$clientService.webdav.getFileInfo.mockReset()
        mocks.$clientService.webdav.getFileInfo.mockRejectedValue(
          new DavHttpError('', 'ERR_MISSING_BASIC_AUTH', undefined, 401)
        )
        ;(wrapper.vm as any).password = 'wrong'
        await wrapper.vm.$nextTick()

        await expect((wrapper.vm as any).submitPassword()).resolves.toBeUndefined()
        expect(mocks.$router.push).not.toHaveBeenCalled()
        expect(mocks.$router.replace).not.toHaveBeenCalled()
        await flushPromises()
        expect(wrapper.find('input').attributes('error-message')).toBe('Incorrect password')
      })
      it.each([
        {
          name: 'a server error',
          error: new DavHttpError('', 'ERR_UNKNOWN' as DavErrorCode, undefined, 500)
        },
        { name: 'a network error', error: new TypeError('Failed to fetch') }
      ])('keeps the form and shows an inline error on $name', async ({ error }) => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const { wrapper, mocks } = getWrapper({ passwordRequired: true })
        await flushPromises()
        mocks.$clientService.webdav.getFileInfo.mockReset()
        mocks.$clientService.webdav.getFileInfo.mockRejectedValueOnce(error)
        ;(wrapper.vm as any).password = 'password'
        await wrapper.vm.$nextTick()

        await wrapper.find(selectors.submitButton).trigger('submit')
        await flushPromises()

        expect(wrapper.find(selectors.errorMessage).exists()).toBeFalsy()
        expect(wrapper.find('form').exists()).toBeTruthy()
        expect(wrapper.find('input').attributes('error-message')).toBe(
          'The password could not be verified. Please try again.'
        )
        expect(mocks.$router.replace).not.toHaveBeenCalled()
      })
      it('resolves the link when trying again after a temporary error', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const { wrapper, mocks, spaceResource } = getWrapper({ passwordRequired: true })
        await flushPromises()
        mocks.$clientService.webdav.getFileInfo.mockReset()
        mocks.$clientService.webdav.getFileInfo
          .mockRejectedValueOnce(
            new DavHttpError('', 'ERR_UNKNOWN' as DavErrorCode, undefined, 503)
          )
          .mockResolvedValueOnce(spaceResource)
        ;(wrapper.vm as any).password = 'password'
        await wrapper.vm.$nextTick()

        await wrapper.find(selectors.submitButton).trigger('submit')
        await flushPromises()
        expect(wrapper.find('input').attributes('error-message')).toBe(
          'The password could not be verified. Please try again.'
        )

        await wrapper.find(selectors.submitButton).trigger('submit')
        await flushPromises()

        expect(wrapper.find('input').attributes('error-message')).toBeUndefined()
        expect(mocks.$router.replace).toHaveBeenCalled()
      })
    })
  })
  describe('link target', () => {
    it('resolves to the file list for a link pointing to a folder', async () => {
      const { mocks } = getWrapper({ redirectUrl: '' })
      await flushPromises()

      expect(mocks.$router.replace).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'files-public-link',
          params: expect.objectContaining({ driveAliasAndItem: 'public/token' })
        })
      )
    })
    it('resolves the file resource for a link pointing to a single file', async () => {
      const file = {
        id: 'file-id',
        fileId: 'file-id',
        parentFolderId: 'parent-id',
        isFolder: false,
        type: 'file',
        path: '/file.txt',
        canDownload: () => false,
        canBeDeleted: () => false,
        canRestore: () => false
      } as Resource
      // a link to a single file has no file id of its own
      const { mocks } = getWrapper({
        redirectUrl: '',
        spaceFileId: 'token',
        children: [file]
      })
      await flushPromises()

      expect(mocks.$clientService.webdav.listFiles).toHaveBeenCalled()
      expect(mocks.$router.replace).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'files-public-link',
          query: expect.objectContaining({ scrollTo: 'file-id' })
        })
      )
    })
    describe('with a path after the token', () => {
      it('resolves to the folder at that path', async () => {
        const folder = {
          id: 'sub-id',
          fileId: 'sub-id',
          isFolder: true,
          type: 'folder',
          path: '/sub'
        } as Resource
        const { mocks } = getWrapper({ redirectUrl: '', item: 'sub', itemResource: folder })
        await flushPromises()

        expect(mocks.$clientService.webdav.getFileInfo).toHaveBeenLastCalledWith(
          expect.anything(),
          { path: 'sub' },
          expect.anything()
        )
        expect(mocks.$router.replace).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'files-public-link',
            params: expect.objectContaining({ driveAliasAndItem: 'public/token/sub' }),
            query: expect.objectContaining({ fileId: 'sub-id' })
          })
        )
      })
      it('resolves a file at that path as a file', async () => {
        const file = {
          id: 'file-id',
          fileId: 'file-id',
          isFolder: false,
          type: 'file',
          path: '/sub/file.txt',
          canDownload: () => false,
          canBeDeleted: () => false,
          canRestore: () => false
        } as Resource
        const { mocks } = getWrapper({ redirectUrl: '', item: 'sub/file.txt', itemResource: file })
        await flushPromises()

        expect(mocks.$router.replace).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'files-public-link',
            params: expect.objectContaining({ driveAliasAndItem: 'public/token/sub' }),
            query: expect.objectContaining({ scrollTo: 'file-id' })
          })
        )
      })
      it('keeps the path if the server cannot find it', async () => {
        // e.g. a path inside an encrypted vault, which the vault unlock guard handles on the file list
        const { mocks } = getWrapper({ redirectUrl: '', item: 'missing', itemResource: 404 })
        await flushPromises()

        expect(mocks.$router.replace).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'files-public-link',
            params: expect.objectContaining({ driveAliasAndItem: 'public/token/missing' }),
            query: expect.objectContaining({ fileId: 'folder-id' })
          })
        )
      })
    })
  })
  describe('leaving the resolver', () => {
    it('replaces the history entry with the redirect url', async () => {
      const { mocks } = getWrapper({ redirectUrl: '/files/link/public/token?fileId=folder-id' })
      await flushPromises()

      expect(mocks.$router.replace).toHaveBeenCalledWith({
        path: '/files/link/public/token',
        query: { fileId: 'folder-id' }
      })
      expect(mocks.$router.push).not.toHaveBeenCalled()
    })
    it('replaces the history entry with the upload page for a file drop link', async () => {
      const { mocks } = getWrapper({
        redirectUrl: '',
        publicLinkPermission: SharePermissionBit.Create
      })
      await flushPromises()

      expect(mocks.$router.replace).toHaveBeenCalledWith({
        name: 'files-public-upload',
        params: { token: 'token' },
        query: { fileId: 'token' }
      })
      expect(mocks.$router.push).not.toHaveBeenCalled()
    })
    it('replaces the history entry with the link target after entering the password', async () => {
      const { wrapper, mocks } = getWrapper({ passwordRequired: true, redirectUrl: '' })
      await flushPromises()
      ;(wrapper.vm as any).password = 'password'
      await (wrapper.vm as any).submitPassword()
      await flushPromises()

      expect(mocks.$router.replace).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'files-public-link' })
      )
      expect(mocks.$router.push).not.toHaveBeenCalled()
    })
  })
  describe('error message', () => {
    it('should display an error message if the space cannot be resolved', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { wrapper } = getWrapper({ getFileInfoErrorStatusCode: 404 })
      await flushPromises()

      expect(wrapper.find(selectors.errorMessage).text()).toContain(
        'The resource could not be located, it may not exist anymore.'
      )
    })
    it('should display an error message if the space cannot be resolved after entering password', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { wrapper } = getWrapper({
        passwordRequired: true,
        getFileInfoErrorStatusCode: 404
      })
      await flushPromises()
      await expect((wrapper.vm as any).resolvePublicLinkTask.perform(true)).rejects.toThrow()

      expect(wrapper.find(selectors.errorMessage).text()).toContain(
        'The resource could not be located, it may not exist anymore.'
      )
    })
    describe('blocked link', () => {
      it('should display the blocked message when opening a blocked link', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const { wrapper, mocks } = getWrapper({ getFileInfoErrorStatusCode: 429 })
        await flushPromises()

        expect(wrapper.find(selectors.errorMessage).text()).toContain('temporarily blocked')
        expect(wrapper.find('form').exists()).toBeFalsy()
        expect(mocks.$router.replace).not.toHaveBeenCalled()
      })
      it('should display the blocked message instead of the form after entering a password', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const { wrapper, mocks } = getWrapper({
          passwordRequired: true,
          getFileInfoErrorStatusCode: 429
        })
        await flushPromises()
        ;(wrapper.vm as any).password = 'password'
        await wrapper.vm.$nextTick()

        await wrapper.find(selectors.submitButton).trigger('submit')
        await flushPromises()

        expect(wrapper.find(selectors.errorMessage).text()).toContain('temporarily blocked')
        expect(wrapper.find('form').exists()).toBeFalsy()
        expect(mocks.$router.replace).not.toHaveBeenCalled()
      })
    })
  })
})

function getWrapper({
  passwordRequired = false,
  getFileInfoErrorStatusCode = null,
  redirectUrl = 'redirectUrl',
  spaceFileId = 'folder-id',
  children = [],
  item = undefined,
  itemResource = undefined,
  publicLinkPermission = undefined
}: {
  passwordRequired?: boolean
  getFileInfoErrorStatusCode?: number
  redirectUrl?: string
  spaceFileId?: string
  children?: Resource[]
  item?: string
  // the resource at `item`, or the status code fetching it fails with
  itemResource?: Resource | number
  publicLinkPermission?: number
} = {}) {
  const $clientService = mockDeep<ClientService>()
  const spaceResource = mockDeep<PublicSpaceResource>({
    id: 'token',
    fileId: spaceFileId,
    driveType: 'public',
    driveAlias: 'public/token',
    isFolder: true,
    publicLinkPermission,
    getDriveAliasAndItem: ({ path }: Resource) =>
      urlJoin('public/token', path, { leadingSlash: false })
  })

  // loadPublicSpaceTask response
  if (passwordRequired) {
    $clientService.webdav.getFileInfo.mockRejectedValueOnce(
      new DavHttpError('', 'ERR_MISSING_BASIC_AUTH', undefined, 401)
    )
  }

  if (getFileInfoErrorStatusCode) {
    $clientService.webdav.getFileInfo.mockRejectedValueOnce(
      new DavHttpError('', 'ERR_UNKNOWN' as DavErrorCode, undefined, getFileInfoErrorStatusCode)
    )
  } else {
    $clientService.webdav.getFileInfo.mockResolvedValueOnce(spaceResource)
  }

  if (typeof itemResource === 'number') {
    $clientService.webdav.getFileInfo.mockRejectedValueOnce(
      new DavHttpError('', 'ERR_UNKNOWN' as DavErrorCode, undefined, itemResource)
    )
  } else if (itemResource) {
    $clientService.webdav.getFileInfo.mockResolvedValueOnce(itemResource)
  }

  $clientService.webdav.listFiles.mockResolvedValue({ resource: spaceResource, children })

  const mocks = {
    ...defaultComponentMocks({
      ...(item && {
        currentRoute: mock<RouteLocationNormalizedLoaded>({
          name: 'resolvePublicLink',
          path: `/s/token/${item}`,
          params: { token: 'token', driveAliasAndItem: item }
        })
      })
    }),
    $clientService
  }

  const capabilities = {
    files_sharing: { federation: { incoming: true, outgoing: true } }
  } satisfies Partial<CapabilityStore['capabilities']>

  vi.mocked(useRouteParam).mockReturnValue(ref('token'))
  vi.mocked(useRouteQuery).mockImplementation((name) =>
    ref(name === 'redirectUrl' ? redirectUrl : undefined)
  )

  return {
    mocks,
    spaceResource,
    wrapper: shallowMount(ResolvePublicLink, {
      global: {
        plugins: [...defaultPlugins({ piniaOptions: { capabilityState: { capabilities } } })],
        mocks,
        provide: mocks,
        stubs: {
          OcCard: false,
          PlainCard: false,
          OcTextInput: OcTextInputStub
        }
      }
    })
  }
}
